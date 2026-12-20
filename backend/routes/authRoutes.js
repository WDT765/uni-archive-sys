// 认证模块路由（前缀 /api/auth）
// 登录：校验账号密码，签发携带 role 的 JWT（24h），返回前端三端登录态所需全部字段
const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { success, fail } = require('../utils/result');
const { authenticate, signToken, EXPIRE_MS } = require('../middleware/auth');
const { verifyPassword, hashPassword } = require('../utils/password');

// 安全解析 JSON 字段
function parseJsonArray(text) {
  try {
    const value = JSON.parse(text || '[]');
    return Array.isArray(value) ? value : [];
  } catch (error) {
    return [];
  }
}

// 根据数据库行构造前端登录身份对象（字段名与 mock/currentUser、mock/teachers 完全对齐）
function buildProfile(row) {
  const base = {
    username: row.username,
    role: row.role,
    // 兼容前端 Profile.vue 的旧密码校验；阶段3改为调用 /api/auth/change-password 后移除
    password: '123456'
  };
  if (row.role === 'teacher') {
    return {
      ...base,
      teacherName: row.real_name,
      teacherNo: row.teacher_no,
      title: row.title,
      department: row.department,
      taughtClasses: parseJsonArray(row.taught_classes)
    };
  }
  if (row.role === 'user') {
    return {
      ...base,
      owner: row.real_name,
      studentNo: row.student_no,
      gender: row.gender,
      department: row.department,
      major: row.major,
      className: row.class_name
    };
  }
  return { ...base, realName: row.real_name, department: row.department };
}

// 写登录日志（失败不影响主流程）
async function writeLoginLog(username, role, ok, ip) {
  try {
    await query(
      'INSERT INTO login_log (user_no, role, device, ip, status) VALUES (?, ?, ?, ?, ?)',
      [username, role || '', '', ip || '', ok ? '成功' : '失败']
    );
  } catch (error) {
    console.error('写登录日志失败:', error.message);
  }
}

// ==================== 登录 POST /api/auth/login ====================
// 入参：{ username, password }（兼容前端旧字段 account）
// 返回：{ token, id, username, userName, role, name, expiresIn, user?, teacher? }
router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  const account = username || req.body?.account;

  if (!account || !password) {
    return fail(res, '用户名和密码不能为空', 400);
  }

  try {
    const [rows] = await query(
      `SELECT id, username, password, real_name, role, student_no, gender,
              department, major, class_name, teacher_no, title, taught_classes, status
       FROM user WHERE username = ? LIMIT 1`,
      [account]
    );

    const user = rows[0];
    if (!user || !verifyPassword(password, user.password)) {
      await writeLoginLog(account, user?.role, false, req.ip);
      return fail(res, '用户名或密码错误', 400);
    }
    if (user.status === 'disabled') {
      return fail(res, '账号已被禁用，请联系管理员', 403);
    }

    const token = signToken(user);
    const profile = buildProfile(user);
    const data = {
      token,
      id: user.id,
      username: user.username,
      userName: user.username,
      role: user.role,
      name: user.real_name,
      expiresIn: EXPIRE_MS,
      // 前端 saveLoginState 直接读取 user / teacher，保持字段一致
      user: user.role === 'user' ? profile : undefined,
      teacher: user.role === 'teacher' ? profile : undefined
    };

    await writeLoginLog(user.username, user.role, true, req.ip);
    return success(res, data, '登录成功');
  } catch (err) {
    console.error('登录异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 当前身份 GET /api/auth/profile ====================
router.get('/profile', authenticate, async (req, res) => {
  try {
    const [rows] = await query(
      `SELECT id, username, real_name, role, student_no, gender, department,
              major, class_name, teacher_no, title, taught_classes, status
       FROM user WHERE id = ? LIMIT 1`,
      [req.user.id]
    );
    if (rows.length === 0) return fail(res, '用户不存在', 404);
    return success(res, buildProfile(rows[0]));
  } catch (err) {
    console.error('查询身份异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 登录日志 GET /api/auth/login-logs ====================
// 仅返回当前登录账号自己的登录记录，供教师/学生个人中心展示
router.get('/login-logs', authenticate, async (req, res) => {
  try {
    const [rows] = await query(
      `SELECT id, user_no, role, device, ip, status, login_time
       FROM login_log WHERE user_no = ? ORDER BY login_time DESC LIMIT 20`,
      [req.user.username]
    );
    const list = rows.map((row) => ({
      id: row.id,
      time: row.login_time,
      device: row.device || '',
      ip: row.ip || '',
      status: row.status || '成功'
    }));
    return success(res, { list, total: list.length });
  } catch (err) {
    console.error('查询登录日志异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 修改密码 POST /api/auth/change-password ====================
// 入参：{ oldPassword, newPassword }；新密码哈希存储
router.post('/change-password', authenticate, async (req, res) => {
  const { oldPassword, newPassword } = req.body || {};
  if (!oldPassword || !newPassword) {
    return fail(res, '原密码和新密码不能为空', 400);
  }
  if (String(newPassword).length < 6) {
    return fail(res, '新密码长度不能少于6位', 400);
  }
  try {
    const [rows] = await query('SELECT password FROM user WHERE id = ? LIMIT 1', [req.user.id]);
    if (rows.length === 0) return fail(res, '用户不存在', 404);
    if (!verifyPassword(oldPassword, rows[0].password)) {
      return fail(res, '原密码错误', 400);
    }
    await query('UPDATE user SET password = ? WHERE id = ?', [hashPassword(newPassword), req.user.id]);
    return success(res, { id: req.user.id }, '密码修改成功');
  } catch (err) {
    console.error('修改密码异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 退出 POST /api/auth/logout ====================
router.post('/logout', authenticate, async (req, res) => {
  try {
    await query(
      'INSERT INTO operation_log (user_name, role, type, content) VALUES (?, ?, ?, ?)',
      [req.user.username, req.user.role, '退出', `${req.user.username} 退出系统`]
    );
  } catch (error) {
    console.error('写退出日志失败:', error.message);
  }
  return success(res, {}, '退出成功');
});

module.exports = router;
