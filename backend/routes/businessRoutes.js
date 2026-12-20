// 档案申请与成绩申诉路由
// 申请：/api/applications；申诉：/api/appeals
// 学生仅本人、教师按任教班级、管理员全部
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

function scopeClause(req, p) {
  if (req.user.role === 'user') return { sql: 'student_no = ?', params: [p.student_no || req.user.username] };
  if (req.user.role === 'teacher') {
    let classes = [];
    try { classes = JSON.parse(p.taught_classes || '[]'); } catch (error) { classes = []; }
    if (!classes.length) return { sql: '1 = 0', params: [] };
    return { sql: `class_name IN (${classes.map(() => '?').join(',')})`, params: classes };
  }
  return { sql: '1 = 1', params: [] };
}

function appVO(row) {
  let attachments = [];
  try { attachments = JSON.parse(row.attachments || '[]'); } catch (error) { attachments = []; }
  return {
    id: row.id, no: row.no, studentNo: row.student_no, owner: row.owner,
    className: row.class_name, type: row.type, archiveName: row.archive_name,
    reason: row.reason, status: row.status, remark: row.remark || '',
    attachments, reviewer: row.reviewer || '',
    time: row.submit_time, submitTime: row.submit_time, reviewedTime: row.reviewed_time || ''
  };
}

function appealVO(row) {
  return {
    id: row.id, no: row.no, studentNo: row.student_no, owner: row.owner,
    className: row.class_name, course: row.course, score: row.score,
    reason: row.reason, status: row.status, teacherRemark: row.teacher_remark || '',
    remark: row.teacher_remark || '', reviewer: row.reviewer || '',
    time: row.submit_time, submitTime: row.submit_time, reviewedTime: row.reviewed_time || ''
  };
}

async function nextNo(prefix, table) {
  const year = new Date().getFullYear();
  const [rows] = await query(`SELECT COUNT(*) AS count FROM ${table}`);
  return `${prefix}-${year}-${String((rows[0].count || 0) + 1).padStart(5, '0')}`;
}

// ==================== 申请列表 ====================
router.get('/applications', async (req, res) => {
  try {
    const p = await profile(req);
    const scope = scopeClause(req, p);
    const { status = '', type = '', keyword = '' } = req.query;
    const clauses = [scope.sql];
    const params = [...scope.params];
    if (status) { clauses.push('status = ?'); params.push(status); }
    if (type) { clauses.push('type = ?'); params.push(type); }
    if (keyword) { clauses.push('(owner LIKE ? OR archive_name LIKE ?)'); params.push(`%${keyword}%`, `%${keyword}%`); }
    const [rows] = await query(
      `SELECT * FROM application WHERE ${clauses.join(' AND ')} ORDER BY submit_time DESC, id DESC`,
      params
    );
    return success(res, { list: rows.map(appVO), total: rows.length });
  } catch (err) {
    console.error('查询申请异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 学生提交申请 ====================
router.post('/applications', async (req, res) => {
  const { type, archiveName, reason, attachments } = req.body || {};
  if (!type || !reason) return fail(res, '申请类型和事由不能为空', 400);
  try {
    const p = await profile(req);
    const no = await nextNo('SQ', 'application');
    await query(
      `INSERT INTO application (no, student_no, owner, class_name, type, archive_name, reason, status, attachments)
       VALUES (?, ?, ?, ?, ?, ?, ?, '待审核', ?)`,
      [no, p.student_no || req.user.username, p.real_name || '', p.class_name || '',
       type, archiveName || '', reason, JSON.stringify(Array.isArray(attachments) ? attachments : [])]
    );
    return success(res, { no, status: '待审核' }, '申请已提交');
  } catch (err) {
    console.error('提交申请异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 撤回申请 ====================
router.delete('/applications/:no', async (req, res) => {
  try {
    const p = await profile(req);
    const [rows] = await query(
      "SELECT id FROM application WHERE no = ? AND student_no = ? AND status = '待审核' LIMIT 1",
      [req.params.no, p.student_no || req.user.username]
    );
    if (rows.length === 0) return fail(res, '申请不存在或已审核，无法撤回', 404);
    await query('DELETE FROM application WHERE no = ?', [req.params.no]);
    return success(res, { no: req.params.no }, '申请已撤回');
  } catch (err) {
    console.error('撤回申请异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 教师审批申请 ====================
router.put('/applications/:no/review', requireRole('teacher', 'admin'), async (req, res) => {
  const { action, remark } = req.body || {};
  if (!['approve', 'reject', 'complete'].includes(action)) return fail(res, '操作类型无效', 400);
  if (action === 'reject' && !remark) return fail(res, '驳回原因不能为空', 400);
  try {
    const [rows] = await query('SELECT * FROM application WHERE no = ? LIMIT 1', [req.params.no]);
    if (rows.length === 0) return fail(res, '申请不存在', 404);
    if (req.user.role === 'teacher') {
      const p = await profile(req);
      let classes = [];
      try { classes = JSON.parse(p.taught_classes || '[]'); } catch (error) { classes = []; }
      if (!classes.includes(rows[0].class_name)) return fail(res, '无权限审批该班级申请', 403);
    }
    const status = { approve: '通过', reject: '驳回', complete: '已办结' }[action];
    await query(
      'UPDATE application SET status = ?, remark = ?, reviewer = ?, reviewed_time = NOW() WHERE no = ?',
      [status, remark || '', req.user.username, req.params.no]
    );
    return success(res, { no: req.params.no, status }, '审批完成');
  } catch (err) {
    console.error('审批申请异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 申诉列表 ====================
router.get('/appeals', async (req, res) => {
  try {
    const p = await profile(req);
    const scope = scopeClause(req, p);
    const { status = '', keyword = '' } = req.query;
    const clauses = [scope.sql];
    const params = [...scope.params];
    if (status) { clauses.push('status = ?'); params.push(status); }
    if (keyword) { clauses.push('(owner LIKE ? OR course LIKE ?)'); params.push(`%${keyword}%`, `%${keyword}%`); }
    const [rows] = await query(
      `SELECT * FROM appeal WHERE ${clauses.join(' AND ')} ORDER BY submit_time DESC, id DESC`,
      params
    );
    return success(res, { list: rows.map(appealVO), total: rows.length });
  } catch (err) {
    console.error('查询申诉异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 学生提交申诉 ====================
router.post('/appeals', async (req, res) => {
  const { course, score, reason } = req.body || {};
  if (!course || !reason) return fail(res, '课程和申诉理由不能为空', 400);
  try {
    const p = await profile(req);
    const no = await nextNo('SS', 'appeal');
    await query(
      `INSERT INTO appeal (no, student_no, owner, class_name, course, score, reason, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, '待处理')`,
      [no, p.student_no || req.user.username, p.real_name || '', p.class_name || '', course, score || '', reason]
    );
    return success(res, { no, status: '待处理' }, '申诉已提交');
  } catch (err) {
    console.error('提交申诉异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 撤回申诉 ====================
router.delete('/appeals/:no', async (req, res) => {
  try {
    const p = await profile(req);
    const [rows] = await query(
      "SELECT id FROM appeal WHERE no = ? AND student_no = ? AND status = '待处理' LIMIT 1",
      [req.params.no, p.student_no || req.user.username]
    );
    if (rows.length === 0) return fail(res, '申诉不存在或已处理，无法撤回', 404);
    await query('DELETE FROM appeal WHERE no = ?', [req.params.no]);
    return success(res, { no: req.params.no }, '申诉已撤回');
  } catch (err) {
    console.error('撤回申诉异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 教师处理申诉 ====================
router.put('/appeals/:no/review', requireRole('teacher', 'admin'), async (req, res) => {
  const { action, remark } = req.body || {};
  if (!['approve', 'reject'].includes(action)) return fail(res, '操作类型无效', 400);
  if (action === 'reject' && !remark) return fail(res, '回复内容不能为空', 400);
  try {
    const [rows] = await query('SELECT * FROM appeal WHERE no = ? LIMIT 1', [req.params.no]);
    if (rows.length === 0) return fail(res, '申诉不存在', 404);
    if (req.user.role === 'teacher') {
      const p = await profile(req);
      let classes = [];
      try { classes = JSON.parse(p.taught_classes || '[]'); } catch (error) { classes = []; }
      if (!classes.includes(rows[0].class_name)) return fail(res, '无权限处理该班级申诉', 403);
    }
    const status = action === 'approve' ? '已回复' : '驳回';
    await query(
      'UPDATE appeal SET status = ?, teacher_remark = ?, reviewer = ?, reviewed_time = NOW() WHERE no = ?',
      [status, remark || '', req.user.username, req.params.no]
    );
    return success(res, { no: req.params.no, status }, '处理完成');
  } catch (err) {
    console.error('处理申诉异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 成绩列表 GET /api/scores ====================
router.get('/scores', async (req, res) => {
  try {
    const p = await profile(req);
    const scope = scopeClause(req, p);
    const { semester = '', keyword = '' } = req.query;
    const clauses = [scope.sql];
    const params = [...scope.params];
    if (semester) { clauses.push('semester = ?'); params.push(semester); }
    if (keyword) { clauses.push('(course LIKE ? OR owner LIKE ?)'); params.push(`%${keyword}%`, `%${keyword}%`); }
    const [rows] = await query(
      `SELECT * FROM score WHERE ${clauses.join(' AND ')} ORDER BY semester DESC, course_no ASC`,
      params
    );
    const list = rows.map((row) => ({
      id: row.id,
      no: row.course_no,
      courseNo: row.course_no,
      studentNo: row.student_no,
      owner: row.owner,
      className: row.class_name,
      semester: row.semester,
      course: row.course,
      credit: Number(row.credit),
      score: Number(row.score),
      gradedTime: row.graded_time
    }));
    return success(res, { list, total: list.length });
  } catch (err) {
    console.error('查询成绩异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 荣誉与实践（教师按任教班级审核） ====================
function parseAttachments(text) {
  try {
    const value = JSON.parse(text || '[]');
    return Array.isArray(value) ? value : [];
  } catch (error) {
    return [];
  }
}

function honorVO(row) {
  return {
    id: row.id,
    no: row.no,
    studentNo: row.student_no,
    owner: row.owner || '',
    className: row.class_name || '',
    type: row.type || '',
    title: row.title || '',
    org: row.org || '',
    awardTime: row.award_time || '',
    reason: row.reason || '',
    attachments: parseAttachments(row.attachments),
    status: row.status,
    remark: row.remark || '',
    reviewer: row.reviewer || '',
    submitTime: row.submit_time,
    reviewedTime: row.reviewed_time || ''
  };
}

function practiceVO(row) {
  return {
    id: row.id,
    no: row.no,
    studentNo: row.student_no,
    owner: row.owner || '',
    className: row.class_name || '',
    type: row.type || '',
    title: row.title || '',
    company: row.company || '',
    duration: row.duration || '',
    hours: Number(row.hours) || 0,
    reason: row.reason || '',
    attachments: parseAttachments(row.attachments),
    status: row.status,
    remark: row.remark || '',
    reviewer: row.reviewer || '',
    submitTime: row.submit_time,
    reviewedTime: row.reviewed_time || ''
  };
}

async function listHonorPractice(req, res, table, vo) {
  const p = await profile(req);
  const scope = scopeClause(req, p);
  const { status = '', type = '', keyword = '', className = '' } = req.query;
  const clauses = [scope.sql];
  const params = [...scope.params];
  if (status) { clauses.push('status = ?'); params.push(status); }
  if (type) { clauses.push('type = ?'); params.push(type); }
  if (className) { clauses.push('class_name = ?'); params.push(className); }
  if (keyword) {
    clauses.push('(owner LIKE ? OR title LIKE ? OR student_no LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  const [rows] = await query(
    `SELECT * FROM ${table} WHERE ${clauses.join(' AND ')} ORDER BY submit_time DESC, id DESC`,
    params
  );
  return success(res, { list: rows.map(vo), total: rows.length });
}

async function reviewHonorPractice(req, res, table, label) {
  const { action, remark } = req.body || {};
  if (!['approve', 'reject'].includes(action)) return fail(res, '操作类型无效', 400);
  if (action === 'reject' && !String(remark || '').trim()) return fail(res, '驳回理由不能为空', 400);
  try {
    const [rows] = await query(`SELECT * FROM ${table} WHERE no = ? LIMIT 1`, [req.params.no]);
    if (rows.length === 0) return fail(res, '记录不存在', 404);
    if (rows[0].status !== '待审核') return fail(res, '该记录状态已变更，无法重复处理', 400);
    if (req.user.role === 'teacher') {
      const p = await profile(req);
      let classes = [];
      try { classes = JSON.parse(p.taught_classes || '[]'); } catch (error) { classes = []; }
      if (!classes.includes(rows[0].class_name)) return fail(res, '无权限处理该班级记录', 403);
    }
    const status = action === 'approve' ? '通过' : '驳回';
    await query(
      `UPDATE ${table} SET status = ?, remark = ?, reviewer = ?, reviewed_time = NOW() WHERE no = ?`,
      [status, remark || '', req.user.username, req.params.no]
    );
    await query(
      'INSERT INTO operation_log (user_name, role, type, content, ip) VALUES (?, ?, ?, ?, ?)',
      [req.user.username, req.user.role, `审核${label}`, `${label}【${rows[0].title || rows[0].no}】${status}`, req.ip || '']
    );
    return success(res, { no: req.params.no, status }, '审核完成');
  } catch (err) {
    console.error(`审核${label}异常:`, err);
    return fail(res, '服务器异常', 500);
  }
}

router.get('/honors', async (req, res) => {
  try { return await listHonorPractice(req, res, 'honor', honorVO); }
  catch (err) { console.error('查询荣誉异常:', err); return fail(res, '服务器异常', 500); }
});

router.get('/practices', async (req, res) => {
  try { return await listHonorPractice(req, res, 'practice', practiceVO); }
  catch (err) { console.error('查询实践异常:', err); return fail(res, '服务器异常', 500); }
});

router.put('/honors/:no/review', requireRole('teacher', 'admin'), async (req, res) => {
  return reviewHonorPractice(req, res, 'honor', '荣誉申报');
});

router.put('/practices/:no/review', requireRole('teacher', 'admin'), async (req, res) => {
  return reviewHonorPractice(req, res, 'practice', '实践记录');
});

module.exports = router;
