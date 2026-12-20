// 档案回收站路由（前缀 /api/recycle-bin，仅 admin）
// 删除时由 archiveRoutes 将整行 JSON 快照写入 recycle_bin；还原时按快照插回 archive
const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { success, fail } = require('../utils/result');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);
router.use(requireRole('admin'));

const RESTORE_COLUMNS = [
  'archive_no', 'archive_name', 'archive_type', 'owner', 'student_no', 'gender',
  'department', 'major', 'class_name', 'secret_level', 'retention', 'open_flag',
  'status', 'create_user', 'remark', 'file_url', 'warehouse_key', 'create_time'
];

function parseSnapshot(text) {
  try { return JSON.parse(text || '{}') || {}; } catch (error) { return {}; }
}

// 兼容旧快照中的 ISO 时间字符串，统一转为 MySQL DATETIME 格式
function normalizeTime(value) {
  if (typeof value !== 'string') return value;
  if (/^\d{4}-\d{2}-\d{2}T/.test(value)) return value.slice(0, 19).replace('T', ' ');
  return value;
}

function toVO(row) {
  const a = parseSnapshot(row.archive_snapshot);
  return {
    id: a.id,
    archiveNo: a.archive_no,
    archiveName: a.archive_name,
    archiveType: a.archive_type,
    owner: a.owner,
    studentNo: a.student_no,
    gender: a.gender,
    department: a.department,
    major: a.major,
    className: a.class_name,
    secretLevel: a.secret_level,
    retention: a.retention,
    status: a.status,
    createUser: a.create_user,
    remark: a.remark,
    fileUrl: a.file_url,
    warehouseKey: a.warehouse_key,
    createTime: a.create_time,
    deletedBy: row.deleted_by,
    deletedAt: row.deleted_at
  };
}

// 按回收站编号还原一条；不存在返回 0，编号冲突抛错由调用方捕获
async function restoreOne(no) {
  const [rows] = await query('SELECT * FROM recycle_bin WHERE archive_no = ? LIMIT 1', [no]);
  if (rows.length === 0) return 0;
  const a = parseSnapshot(rows[0].archive_snapshot);
  if (!a.archive_no) return 0;

  const [exist] = await query('SELECT id FROM archive WHERE archive_no = ? LIMIT 1', [a.archive_no]);
  if (exist.length > 0) {
    throw new Error(`档案编号 ${a.archive_no} 已存在，无法还原`);
  }

  const values = RESTORE_COLUMNS.map((col) => {
    if (col === 'create_time') {
      return normalizeTime(a[col]) || new Date().toISOString().slice(0, 19).replace('T', ' ');
    }
    if (a[col] !== undefined) return a[col];
    return col === 'open_flag' ? 1 : '';
  });
  await query(
    `INSERT INTO archive (${RESTORE_COLUMNS.join(', ')}) VALUES (${RESTORE_COLUMNS.map(() => '?').join(', ')})`,
    values
  );
  await query('DELETE FROM recycle_bin WHERE archive_no = ?', [no]);
  return 1;
}

// ==================== 查询回收站 GET /api/recycle-bin ====================
router.get('/', async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const size = Math.max(parseInt(req.query.size) || 10, 1);
    const offset = (page - 1) * size;
    const [countRows] = await query('SELECT COUNT(*) AS total FROM recycle_bin');
    const [rows] = await query(
      'SELECT * FROM recycle_bin ORDER BY deleted_at DESC, id DESC LIMIT ? OFFSET ?',
      [size, offset]
    );
    return success(res, {
      list: rows.map(toVO),
      total: countRows[0].total,
      page,
      size
    });
  } catch (err) {
    console.error('查询回收站异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 还原 POST /api/recycle-bin/:no/restore ====================
router.post('/:no/restore', async (req, res) => {
  try {
    const count = await restoreOne(req.params.no);
    if (count === 0) return fail(res, '回收站中不存在该档案', 404);
    return success(res, { archiveNo: req.params.no }, '还原成功');
  } catch (err) {
    console.error('还原档案异常:', err);
    return fail(res, err.message || '服务器异常', 500);
  }
});

// ==================== 批量还原 POST /api/recycle-bin/restore-batch ====================
router.post('/restore-batch', async (req, res) => {
  const nos = Array.isArray(req.body?.nos) ? req.body.nos : [];
  if (nos.length === 0) return fail(res, '请选择要还原的档案', 400);
  try {
    let count = 0;
    for (const no of nos) count += await restoreOne(no);
    return success(res, { count }, `成功还原 ${count} 条`);
  } catch (err) {
    console.error('批量还原异常:', err);
    return fail(res, err.message || '服务器异常', 500);
  }
});

// ==================== 彻底删除 POST /api/recycle-bin/purge-batch ====================
router.post('/purge-batch', async (req, res) => {
  const nos = Array.isArray(req.body?.nos) ? req.body.nos : [];
  if (nos.length === 0) return fail(res, '请选择要删除的档案', 400);
  try {
    const placeholders = nos.map(() => '?').join(',');
    const [result] = await query(`DELETE FROM recycle_bin WHERE archive_no IN (${placeholders})`, nos);
    return success(res, { count: result.affectedRows }, `已彻底删除 ${result.affectedRows} 条`);
  } catch (err) {
    console.error('彻底删除异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 单条彻底删除 DELETE /api/recycle-bin/:no ====================
router.delete('/:no', async (req, res) => {
  try {
    const [result] = await query('DELETE FROM recycle_bin WHERE archive_no = ?', [req.params.no]);
    if (result.affectedRows === 0) return fail(res, '回收站中不存在该档案', 404);
    return success(res, { archiveNo: req.params.no }, '彻底删除成功');
  } catch (err) {
    console.error('彻底删除异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

module.exports = router;
