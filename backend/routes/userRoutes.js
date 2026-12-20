// 用户管理模块路由（前缀 /api/user）
// 查询：登录即可（教师端需读取学生列表）；写操作：仅 admin
const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { success, fail } = require('../utils/result');
const { authenticate, requireRole } = require('../middleware/auth');
const { hashPassword } = require('../utils/password');

router.use(authenticate);

// 数据库行 → 前端驼峰 VO（与 SystemUser.vue 字段对齐）
async function writeOpLog(req, type, content) {
  try {
    await query(
      'INSERT INTO operation_log (user_name, role, type, content, ip) VALUES (?, ?, ?, ?, ?)',
      [req.user.username, req.user.role || '', type, content, req.ip || '']
    );
  } catch (error) {
    console.error('写操作日志失败:', error.message);
  }
}

function toVO(row) {
  return {
    id: row.id,
    username: row.username,
    name: row.real_name,
    realName: row.real_name,
    role: row.role,
    studentNo: row.student_no,
    gender: row.gender,
    department: row.department,
    major: row.major,
    className: row.class_name,
    teacherNo: row.teacher_no,
    title: row.title,
    phone: row.phone,
    email: row.email,
    status: row.status,
    createTime: row.create_time
  };
}

// ==================== 查询用户列表 GET /api/user ====================
// 支持：username / name / dept / role / status / page / size
router.get('/', async (req, res) => {
  try {
    const { username = '', name = '', dept = '', role = '', status = '' } = req.query;
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const size = Math.max(parseInt(req.query.size) || 10, 1);
    const offset = (page - 1) * size;

    const where = [];
    const params = [];
    if (username) { where.push('username LIKE ?'); params.push(`%${username}%`); }
    if (name) { where.push('real_name LIKE ?'); params.push(`%${name}%`); }
    if (dept) { where.push('department LIKE ?'); params.push(`%${dept}%`); }
    if (role) { where.push('role = ?'); params.push(role); }
    if (status) { where.push('status = ?'); params.push(status); }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [countRows] = await query(`SELECT COUNT(*) AS total FROM user ${whereSql}`, params);
    const [rows] = await query(
      `SELECT id, username, real_name, role, student_no, gender, department, major,
              class_name, teacher_no, title, phone, email, status, create_time
       FROM user ${whereSql} ORDER BY id ASC LIMIT ? OFFSET ?`,
      [...params, size, offset]
    );

    return success(res, {
      list: rows.map(toVO),
      total: countRows[0].total,
      page,
      size
    });
  } catch (err) {
    console.error('查询用户列表异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 新增用户 POST /api/user ====================（仅 admin）
router.post('/', requireRole('admin'), async (req, res) => {
  const { username, password, name, realName, role = 'user', studentNo, className,
          department, major, phone, email, status = 'enabled' } = req.body || {};
  if (!username || !password) {
    return fail(res, 'username 和 password 为必填项', 400);
  }
  try {
    const [exist] = await query('SELECT id FROM user WHERE username = ? LIMIT 1', [username]);
    if (exist.length > 0) return fail(res, '用户名已存在', 400);

    const [result] = await query(
      `INSERT INTO user (username, password, real_name, role, student_no, class_name,
                         department, major, phone, email, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [username, hashPassword(password), realName || name || '', role, studentNo || '',
       className || '', department || '', major || '', phone || '', email || '', status]
    );
    await writeOpLog(req, '新增账号', `新增账号【${username} / ${realName || name || ''}】`);
    return success(res, { id: result.insertId, username }, '新增用户成功');
  } catch (err) {
    console.error('新增用户异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 修改用户 PUT /api/user/:id ====================（仅 admin）
router.put('/:id', requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  const body = req.body || {};
  const map = {
    name: 'real_name', realName: 'real_name', role: 'role', studentNo: 'student_no',
    className: 'class_name', department: 'department', major: 'major',
    phone: 'phone', email: 'email', status: 'status', gender: 'gender'
  };
  const fields = [];
  const params = [];
  for (const key of Object.keys(map)) {
    if (body[key] !== undefined) {
      fields.push(`${map[key]} = ?`);
      params.push(body[key]);
    }
  }
  if (fields.length === 0) return fail(res, '没有需要更新的字段', 400);

  try {
    const [exist] = await query('SELECT id FROM user WHERE id = ? LIMIT 1', [id]);
    if (exist.length === 0) return fail(res, '用户不存在', 404);
    await query(`UPDATE user SET ${fields.join(', ')} WHERE id = ?`, [...params, id]);
    const [rows] = await query('SELECT * FROM user WHERE id = ? LIMIT 1', [id]);
    await writeOpLog(req, '编辑账号', `编辑账号【${rows[0].username} / ${rows[0].real_name}】`);
    return success(res, toVO(rows[0]), '修改成功');
  } catch (err) {
    console.error('修改用户异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 重置密码 POST /api/user/:id/reset-password ====================
router.post('/:id/reset-password', requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  const password = req.body?.password || '123456';
  try {
    const [result] = await query('UPDATE user SET password = ? WHERE id = ?', [hashPassword(password), id]);
    if (result.affectedRows === 0) return fail(res, '用户不存在', 404);
    await writeOpLog(req, '重置密码', `重置账号【${id}】密码`);
    return success(res, { id: Number(id) }, '密码已重置');
  } catch (err) {
    console.error('重置密码异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 删除用户 DELETE /api/user/:id ====================（仅 admin）
router.delete('/:id', requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await query('SELECT username FROM user WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) return fail(res, '用户不存在', 404);
    if (rows[0].username === 'admin') return fail(res, '超级管理员不可删除', 403);

    await query('DELETE FROM user WHERE id = ?', [id]);
    await writeOpLog(req, '删除账号', `删除账号【${rows[0].username}】`);
    return success(res, { id: Number(id) }, '删除成功');
  } catch (err) {
    console.error('删除用户异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

module.exports = router;
