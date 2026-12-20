// 教学档案模块路由：分页查询 / 新增 / 修改 / 删除（软删除进回收站）
// 字段与前端驼峰一致；admin 全量、teacher 任教班级、user 仅本人
const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { success, fail } = require('../utils/result');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);

// 数据库行 → 前端驼峰 VO
function toVO(row) {
  return {
    id: row.id,
    archiveNo: row.archive_no,
    archiveName: row.archive_name,
    archiveType: row.archive_type,
    owner: row.owner,
    studentNo: row.student_no,
    gender: row.gender,
    department: row.department,
    major: row.major,
    className: row.class_name,
    secretLevel: row.secret_level,
    retention: row.retention,
    openFlag: !!row.open_flag,
    status: row.status,
    createUser: row.create_user,
    remark: row.remark,
    fileUrl: row.file_url,
    warehouseKey: row.warehouse_key,
    createTime: row.create_time,
    updateTime: row.update_time
  };
}

// 行级权限：返回追加到 WHERE 的条件与参数
async function scopeWhere(req) {
  if (req.user.role === 'admin') return { sql: '', params: [] };

  const [rows] = await query(
    'SELECT student_no, class_name, taught_classes FROM user WHERE id = ? LIMIT 1',
    [req.user.id]
  );
  const user = rows[0];
  if (!user) return { sql: 'WHERE 1 = 0', params: [] };

  if (req.user.role === 'teacher') {
    let classes = [];
    try { classes = JSON.parse(user.taught_classes || '[]'); } catch (error) { classes = []; }
    if (!Array.isArray(classes) || classes.length === 0) return { sql: 'WHERE 1 = 0', params: [] };
    return {
      sql: `WHERE class_name IN (${classes.map(() => '?').join(',')})`,
      params: classes
    };
  }

  if (!user.student_no) return { sql: 'WHERE 1 = 0', params: [] };
  return { sql: 'WHERE student_no = ?', params: [user.student_no] };
}

// 组装筛选条件（与前端搜索字段一致）
function filterWhere(req) {
  const { archiveNo, archiveName, archiveType, department, secretLevel, status,
          dateStart, dateEnd, keyword } = req.query;
  const clauses = [];
  const params = [];
  if (archiveNo) { clauses.push('archive_no LIKE ?'); params.push(`%${archiveNo}%`); }
  if (archiveName) { clauses.push('archive_name LIKE ?'); params.push(`%${archiveName}%`); }
  if (archiveType) { clauses.push('archive_type = ?'); params.push(archiveType); }
  if (department) { clauses.push('department = ?'); params.push(department); }
  if (secretLevel) { clauses.push('secret_level = ?'); params.push(secretLevel); }
  if (status) { clauses.push('status = ?'); params.push(status); }
  if (dateStart) { clauses.push('DATE(create_time) >= ?'); params.push(dateStart); }
  if (dateEnd) { clauses.push('DATE(create_time) <= ?'); params.push(dateEnd); }
  if (keyword) {
    clauses.push('(archive_no LIKE ? OR owner LIKE ? OR archive_name LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  return { clauses, params };
}

function combineWhere(scope, filter) {
  const all = [...scope.params, ...filter.params];
  if (!scope.sql && !filter.clauses.length) return { where: '', params: all };
  if (!scope.sql) return { where: `WHERE ${filter.clauses.join(' AND ')}`, params: all };
  if (!filter.clauses.length) return { where: scope.sql, params: all };
  return { where: `${scope.sql} AND ${filter.clauses.join(' AND ')}`, params: all };
}

// ==================== 分页查询 GET /api/archive ====================
router.get('/', async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const size = Math.max(parseInt(req.query.size) || 10, 1);
    const offset = (page - 1) * size;
    const scope = await scopeWhere(req);
    const filter = filterWhere(req);
    const { where, params } = combineWhere(scope, filter);

    const [countRows] = await query(`SELECT COUNT(*) AS total FROM archive ${where}`, params);
    const [rows] = await query(
      `SELECT * FROM archive ${where} ORDER BY create_time DESC, id DESC LIMIT ? OFFSET ?`,
      [...params, size, offset]
    );

    // 统计基于角色可见范围，不受当前筛选影响
    const [statRows] = await query(
      `SELECT COUNT(*) AS total,
              SUM(status = '待审核') AS pending,
              SUM(status = '借出中') AS borrowed,
              SUM(status = '已归档') AS archived
       FROM archive ${scope.sql}`,
      scope.params
    );
    const s = statRows[0];

    return success(res, {
      list: rows.map(toVO),
      total: countRows[0].total,
      page,
      size,
      stats: {
        total: s.total,
        pending: Number(s.pending) || 0,
        borrowed: Number(s.borrowed) || 0,
        archived: Number(s.archived) || 0
      }
    });
  } catch (err) {
    console.error('查询档案异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 详情 GET /api/archive/:no ====================
router.get('/:no', async (req, res) => {
  try {
    const scope = await scopeWhere(req);
    const where = scope.sql ? `${scope.sql} AND archive_no = ?` : 'WHERE archive_no = ?';
    const [rows] = await query(
      `SELECT * FROM archive ${where} LIMIT 1`,
      [...scope.params, req.params.no]
    );
    if (rows.length === 0) return fail(res, '档案不存在或无权查看', 404);
    return success(res, toVO(rows[0]));
  } catch (err) {
    console.error('查询档案详情异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 新增 POST /api/archive ====================
router.post('/', requireRole('admin'), async (req, res) => {
  const {
    archiveNo, archiveName, archiveType, owner, studentNo, gender, department,
    major, className, secretLevel, retention, status, remark, fileUrl, warehouseKey
  } = req.body || {};

  if (!archiveNo || !archiveName || !archiveType || !owner || !studentNo || !department || !major || !className) {
    return fail(res, '编号、名称、类型、学生、学号、院系、专业、班级均为必填项', 400);
  }
  try {
    const [exist] = await query('SELECT id FROM archive WHERE archive_no = ? LIMIT 1', [archiveNo]);
    if (exist.length > 0) return fail(res, `档案编号 ${archiveNo} 已存在`, 400);

    const [result] = await query(
      `INSERT INTO archive
       (archive_no, archive_name, archive_type, owner, student_no, gender, department,
        major, class_name, secret_level, retention, open_flag, status, create_user,
        remark, file_url, warehouse_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [archiveNo, archiveName, archiveType, owner, studentNo, gender || '', department,
       major, className, secretLevel || '内部', retention || '永久', 1,
       status || '待审核', req.user.username, remark || '', fileUrl || '', warehouseKey || '']
    );
    return success(res, { id: result.insertId, archiveNo }, '新增成功');
  } catch (err) {
    console.error('新增档案异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 修改 PUT /api/archive/:no ====================
router.put('/:no', requireRole('admin'), async (req, res) => {
  const body = req.body || {};
  const map = {
    archiveNo: 'archive_no', archiveName: 'archive_name', archiveType: 'archive_type',
    owner: 'owner', studentNo: 'student_no', gender: 'gender', department: 'department',
    major: 'major', className: 'class_name', secretLevel: 'secret_level',
    retention: 'retention', status: 'status', remark: 'remark', fileUrl: 'file_url',
    warehouseKey: 'warehouse_key'
  };
  const fields = [];
  const params = [];
  for (const key of Object.keys(map)) {
    if (body[key] !== undefined) { fields.push(`${map[key]} = ?`); params.push(body[key]); }
  }
  if (fields.length === 0) return fail(res, '没有需要更新的字段', 400);

  try {
    const [exist] = await query('SELECT id FROM archive WHERE archive_no = ? LIMIT 1', [req.params.no]);
    if (exist.length === 0) return fail(res, '档案不存在', 404);
    params.push(req.params.no);
    await query(`UPDATE archive SET ${fields.join(', ')} WHERE archive_no = ?`, params);
    return success(res, { archiveNo: body.archiveNo || req.params.no }, '修改成功');
  } catch (err) {
    console.error('修改档案异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 提交归档 POST /api/archive/:no/submit ====================
router.post('/:no/submit', async (req, res) => {
  try {
    const scope = await scopeWhere(req);
    const where = scope.sql ? `${scope.sql} AND archive_no = ?` : 'WHERE archive_no = ?';
    const [rows] = await query(`SELECT id FROM archive ${where} LIMIT 1`, [...scope.params, req.params.no]);
    if (rows.length === 0) return fail(res, '档案不存在或无权操作', 404);
    await query("UPDATE archive SET status = '待审核' WHERE archive_no = ?", [req.params.no]);
    return success(res, { archiveNo: req.params.no, status: '待审核' }, '提交成功');
  } catch (err) {
    console.error('提交归档异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 删除（软删除）DELETE /api/archive/:no ====================
router.delete('/:no', requireRole('admin'), async (req, res) => {
  const no = req.params.no;
  try {
    const [rows] = await query('SELECT * FROM archive WHERE archive_no = ? LIMIT 1', [no]);
    if (rows.length === 0) return fail(res, '档案不存在', 404);

    // 快照存入回收站（事务外简化处理，失败时不删除正式档案）
    await query(
      `INSERT INTO recycle_bin (archive_id, archive_no, archive_snapshot, deleted_by)
       VALUES (?, ?, ?, ?)`,
      [rows[0].id, no, JSON.stringify(rows[0]), req.user.username]
    );
    await query('DELETE FROM archive WHERE archive_no = ?', [no]);
    return success(res, { archiveNo: no }, '删除成功，已移入回收站');
  } catch (err) {
    console.error('删除档案异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

module.exports = router;
