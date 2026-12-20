// 学生补充材料路由（前缀 /api/materials）
// 学生：提交/草稿/批量/查看本人；教师：任教班级审核；管理员：全部
const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { success, fail } = require('../utils/result');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);

async function profile(req) {
  const [rows] = await query(
    'SELECT student_no, real_name, class_name, taught_classes FROM user WHERE id = ? LIMIT 1',
    [req.user.id]
  );
  return rows[0] || {};
}

function toVO(row) {
  return {
    id: row.id,
    no: row.no,
    draftId: row.draft_key || '',
    studentNo: row.student_no,
    owner: row.owner,
    className: row.class_name || '',
    type: row.type,
    name: row.name,
    fileName: row.file_name || '',
    previewUrl: row.preview_url || '',
    note: row.note || '',
    status: row.status,
    rejectReason: row.reject_reason || '',
    reviewer: row.reviewer || '',
    submitTime: row.submit_time,
    time: row.submit_time,
    reviewedTime: row.reviewed_time || ''
  };
}

async function nextNo() {
  const year = new Date().getFullYear();
  const [rows] = await query('SELECT COUNT(*) AS count FROM material');
  return `CL-${year}-${String((rows[0].count || 0) + 1).padStart(5, '0')}`;
}

function scopeClause(req, profileRow, alias = '') {
  const col = (name) => (alias ? `${alias}.${name}` : name);
  if (req.user.role === 'user') return { sql: `${col('student_no')} = ?`, params: [profileRow.student_no || req.user.username] };
  if (req.user.role === 'teacher') {
    let classes = [];
    try { classes = JSON.parse(profileRow.taught_classes || '[]'); } catch (error) { classes = []; }
    if (!Array.isArray(classes) || classes.length === 0) return { sql: '1 = 0', params: [] };
    return { sql: `${col('class_name')} IN (${classes.map(() => '?').join(',')})`, params: classes };
  }
  return { sql: '1 = 1', params: [] };
}

// ==================== 材料列表 GET /api/materials ====================
router.get('/', async (req, res) => {
  try {
    const p = await profile(req);
    const scope = scopeClause(req, p);
    const { status = '', type = '', className = '', keyword = '' } = req.query;
    const clauses = [scope.sql];
    const params = [...scope.params];
    if (status) { clauses.push('status = ?'); params.push(status); }
    if (type) { clauses.push('type = ?'); params.push(type); }
    if (className) { clauses.push('class_name = ?'); params.push(className); }
    if (keyword) { clauses.push('(owner LIKE ? OR student_no LIKE ? OR name LIKE ?)'); params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`); }
    const [rows] = await query(
      `SELECT * FROM material WHERE ${clauses.join(' AND ')} ORDER BY submit_time DESC, id DESC`,
      params
    );
    return success(res, { list: rows.map(toVO), total: rows.length });
  } catch (err) {
    console.error('查询材料异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 学生提交 POST /api/materials ====================
router.post('/', async (req, res) => {
  const { type, name, fileName, note, previewUrl } = req.body || {};
  if (!type || !name) return fail(res, '材料类型和名称不能为空', 400);
  try {
    const p = await profile(req);
    const no = await nextNo();
    await query(
      `INSERT INTO material (no, student_no, owner, class_name, type, name, file_name, preview_url, note, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '待审核')`,
      [no, p.student_no || req.user.username, p.real_name || '', p.class_name || '',
       type, name, fileName || '', previewUrl || '', note || '']
    );
    return success(res, { no, status: '待审核' }, '材料已提交');
  } catch (err) {
    console.error('提交材料异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 批量提交 POST /api/materials/batch ====================
router.post('/batch', async (req, res) => {
  const { type, note, files } = req.body || {};
  if (!type || !Array.isArray(files) || files.length === 0) return fail(res, '类型和文件列表不能为空', 400);
  try {
    const p = await profile(req);
    const created = [];
    for (const file of files) {
      const no = await nextNo();
      await query(
        `INSERT INTO material (no, student_no, owner, class_name, type, name, file_name, preview_url, note, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '待审核')`,
        [no, p.student_no || req.user.username, p.real_name || '', p.class_name || '',
         type, file.name || no, file.name || '', file.previewUrl || '', note || '']
      );
      created.push(no);
    }
    return success(res, { nos: created, count: created.length }, `已提交 ${created.length} 份材料`);
  } catch (err) {
    console.error('批量提交材料异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 草稿列表 GET /api/materials/drafts ====================
router.get('/drafts', async (req, res) => {
  try {
    const p = await profile(req);
    const [rows] = await query(
      'SELECT * FROM material_draft WHERE student_no = ? ORDER BY create_time DESC',
      [p.student_no || req.user.username]
    );
    return success(res, { list: rows.map(toVO), total: rows.length });
  } catch (err) {
    console.error('查询草稿异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 保存草稿 POST /api/materials/drafts ====================
router.post('/drafts', async (req, res) => {
  const { type, name, fileName, note, previewUrl } = req.body || {};
  try {
    const p = await profile(req);
    const studentNo = p.student_no || req.user.username;
    const key = `DRAFT-${studentNo}-${Date.now()}`;
    await query(
      `INSERT INTO material_draft (draft_key, student_no, type, name, file_name, preview_url, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [key, studentNo, type || '', name || '', fileName || '', previewUrl || '', note || '']
    );
    return success(res, { draftId: key }, '草稿已保存');
  } catch (err) {
    console.error('保存草稿异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 删除草稿 DELETE /api/materials/drafts/:draftId ====================
router.delete('/drafts/:draftId', async (req, res) => {
  try {
    const result = await query('DELETE FROM material_draft WHERE draft_key = ?', [req.params.draftId]);
    if (result[0].affectedRows === 0) return fail(res, '草稿不存在', 404);
    return success(res, { draftId: req.params.draftId }, '草稿已删除');
  } catch (err) {
    console.error('删除草稿异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 草稿提交 POST /api/materials/drafts/:draftId/submit ====================
router.post('/drafts/:draftId/submit', async (req, res) => {
  try {
    const p = await profile(req);
    const studentNo = p.student_no || req.user.username;
    const [rows] = await query(
      'SELECT * FROM material_draft WHERE draft_key = ? AND student_no = ? LIMIT 1',
      [req.params.draftId, studentNo]
    );
    if (rows.length === 0) return fail(res, '草稿不存在', 404);
    const d = rows[0];
    if (!d.name) return fail(res, '草稿材料名称为空，请先补全', 400);
    const no = await nextNo();
    await query(
      `INSERT INTO material (no, student_no, owner, class_name, type, name, file_name, preview_url, note, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '待审核')`,
      [no, studentNo, p.real_name || '', p.class_name || '', d.type, d.name, d.file_name, d.preview_url, d.note]
    );
    await query('DELETE FROM material_draft WHERE draft_key = ?', [req.params.draftId]);
    return success(res, { no, status: '待审核' }, '草稿已提交');
  } catch (err) {
    console.error('提交草稿异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 教师审核 PUT /api/materials/:no/review ====================
router.put('/:no/review', requireRole('teacher', 'admin'), async (req, res) => {
  const { action, reason } = req.body || {};
  if (!['approve', 'reject'].includes(action)) return fail(res, '操作类型无效', 400);
  if (action === 'reject' && !reason) return fail(res, '驳回原因不能为空', 400);
  try {
    const [rows] = await query('SELECT * FROM material WHERE no = ? LIMIT 1', [req.params.no]);
    if (rows.length === 0) return fail(res, '材料不存在', 404);
    if (req.user.role === 'teacher') {
      const p = await profile(req);
      let classes = [];
      try { classes = JSON.parse(p.taught_classes || '[]'); } catch (error) { classes = []; }
      if (!classes.includes(rows[0].class_name)) return fail(res, '无权限审核该班级材料', 403);
    }
    const status = action === 'approve' ? '通过' : '驳回';
    await query(
      `UPDATE material SET status = ?, reject_reason = ?, reviewer = ?, reviewed_time = NOW() WHERE no = ?`,
      [status, action === 'reject' ? reason : '', req.user.username, req.params.no]
    );
    return success(res, { no: req.params.no, status }, '审核完成');
  } catch (err) {
    console.error('审核材料异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

module.exports = router;
