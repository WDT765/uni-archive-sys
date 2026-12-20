// 档案借阅路由（前缀 /api/borrow）
// 学生：查看本人申请 / 提交 / 重新提交；教师：任教班级审批；管理员：全部
const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { success, fail } = require('../utils/result');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);

const STATUS_CODE = {
  '待审批': 'pending',
  '通过': 'passed',
  '驳回': 'rejected',
  '已归还': 'returned'
};

function toVO(row) {
  const owner = row.owner || row.applicant_name || '';
  return {
    id: row.id,
    no: row.no,
    archiveNo: row.archive_no,
    archiveName: row.archive_name,
    type: row.archive_type || '',
    applicant: row.applicant,
    owner,
    applicantName: owner,
    studentNo: row.applicant,
    className: row.class_name || '',
    reason: row.reason || '',
    purpose: row.reason || '',
    applyTime: row.apply_time,
    submitTime: row.apply_time,
    approveTime: row.approve_time || '',
    dueTime: row.due_time || '',
    returnDate: row.due_time || '',
    expectedReturnTime: row.due_time || '',
    returnTime: row.return_time || '',
    // 教师端用中文 status，学生端用英文 statusCode
    status: row.status,
    statusCode: STATUS_CODE[row.status] || row.status,
    opinion: row.opinion || '',
    remark: row.remark || row.opinion || ''
  };
}

async function currentProfile(req) {
  const [rows] = await query(
    'SELECT student_no, real_name, class_name, taught_classes FROM user WHERE id = ? LIMIT 1',
    [req.user.id]
  );
  return rows[0] || {};
}

// 生成借阅单号 JY-YYYY-00001
async function nextNo() {
  const year = new Date().getFullYear();
  const [rows] = await query('SELECT COUNT(*) AS count FROM borrow');
  return `JY-${year}-${String((rows[0].count || 0) + 1).padStart(5, '0')}`;
}

// ==================== 查询 GET /api/borrow ====================
router.get('/', async (req, res) => {
  try {
    const { status = '', className = '', keyword = '', scope = '' } = req.query;
    const profile = await currentProfile(req);
    const clauses = [];
    const params = [];

    if (req.user.role === 'user') {
      // 学生：仅本人
      clauses.push('applicant = ?');
      params.push(profile.student_no || req.user.username);
    } else if (req.user.role === 'teacher') {
      // 教师：任教班级
      let classes = [];
      try { classes = JSON.parse(profile.taught_classes || '[]'); } catch (error) { classes = []; }
      if (!Array.isArray(classes) || classes.length === 0) {
        return success(res, { list: [], total: 0 });
      }
      clauses.push(`class_name IN (${classes.map(() => '?').join(',')})`);
      params.push(...classes);
    }
    // admin：全部（scope=own 时只看自己发起的）

    if (scope === 'own' && req.user.role !== 'user') {
      clauses.push('applicant = ?');
      params.push(profile.student_no || req.user.username);
    }
    if (status) {
      const mapped = Object.keys(STATUS_CODE).find((k) => STATUS_CODE[k] === status);
      clauses.push('status = ?');
      params.push(mapped || status);
    }
    if (className) { clauses.push('class_name = ?'); params.push(className); }
    if (keyword) {
      clauses.push('(archive_name LIKE ? OR applicant_name LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await query(
      `SELECT * FROM borrow ${where} ORDER BY apply_time DESC, id DESC`,
      params
    );
    return success(res, { list: rows.map(toVO), total: rows.length });
  } catch (err) {
    console.error('查询借阅异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 学生提交申请 POST /api/borrow ====================
router.post('/', async (req, res) => {
  const { archiveNo, archiveName, purpose, returnDate } = req.body || {};
  if (!archiveNo || !archiveName) return fail(res, '档案编号和名称不能为空', 400);
  if (!purpose) return fail(res, '借阅用途不能为空', 400);
  try {
    const profile = await currentProfile(req);
    const studentNo = profile.student_no || req.user.username;
    const no = await nextNo();
    const [archives] = await query(
      'SELECT archive_type FROM archive WHERE archive_no = ? LIMIT 1',
      [archiveNo]
    );
    await query(
      `INSERT INTO borrow (no, archive_no, archive_name, archive_type, applicant, applicant_name,
                           class_name, reason, apply_time, due_time, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, '待审批')`,
      [no, archiveNo, archiveName, archives[0]?.archive_type || '', studentNo,
       profile.real_name || '', profile.class_name || '', purpose, returnDate || null]
    );
    return success(res, { no, status: '待审批' }, '借阅申请已提交');
  } catch (err) {
    console.error('提交借阅异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 重新提交 POST /api/borrow/:no/resubmit ====================
router.post('/:no/resubmit', async (req, res) => {
  const { purpose, returnDate } = req.body || {};
  if (!purpose || !returnDate) return fail(res, '借阅用途和期望归还日期不能为空', 400);
  try {
    const profile = await currentProfile(req);
    const studentNo = profile.student_no || req.user.username;
    const [rows] = await query(
      "SELECT id FROM borrow WHERE no = ? AND applicant = ? AND status = '驳回' LIMIT 1",
      [req.params.no, studentNo]
    );
    if (rows.length === 0) return fail(res, '仅本人已驳回的申请可重新提交', 404);
    await query(
      "UPDATE borrow SET reason = ?, due_time = ?, status = '待审批', opinion = '', approve_time = NULL, return_time = NULL WHERE no = ?",
      [purpose, returnDate, req.params.no]
    );
    return success(res, { no: req.params.no, status: '待审批' }, '已重新提交');
  } catch (err) {
    console.error('重新提交异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 审批 POST /api/borrow/:no/review ====================
// action: approve | reject | returned
router.post('/:no/review', requireRole('teacher', 'admin'), async (req, res) => {
  const { action, remark } = req.body || {};
  if (!['approve', 'reject', 'returned'].includes(action)) return fail(res, '操作类型无效', 400);
  if (action === 'reject' && !remark) return fail(res, '驳回原因不能为空', 400);

  try {
    const [rows] = await query('SELECT * FROM borrow WHERE no = ? LIMIT 1', [req.params.no]);
    if (rows.length === 0) return fail(res, '借阅记录不存在', 404);
    const record = rows[0];

    // 教师只能审批任教班级；admin 不受限
    if (req.user.role === 'teacher') {
      const profile = await currentProfile(req);
      let classes = [];
      try { classes = JSON.parse(profile.taught_classes || '[]'); } catch (error) { classes = []; }
      if (!classes.includes(record.class_name)) return fail(res, '无权限审批该班级申请', 403);
    }

    let next;
    if (action === 'approve') {
      if (record.status !== '待审批') return fail(res, '当前状态不可通过', 400);
      next = '通过';
    } else if (action === 'reject') {
      if (record.status !== '待审批') return fail(res, '当前状态不可驳回', 400);
      next = '驳回';
    } else {
      if (record.status !== '通过') return fail(res, '仅已通过的申请可标记归还', 400);
      next = '已归还';
    }

    await query(
      `UPDATE borrow SET status = ?, opinion = ?,
       approve_time = CASE WHEN ? = 'returned' THEN approve_time ELSE NOW() END,
       return_time = CASE WHEN ? = 'returned' THEN NOW() ELSE return_time END WHERE no = ?`,
      [next, remark || '', action, action, req.params.no]
    );
    return success(res, { no: req.params.no, status: next }, '操作成功');
  } catch (err) {
    console.error('审批借阅异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 延期 POST /api/borrow/:no/delay ====================
router.post('/:no/delay', requireRole('teacher', 'admin'), async (req, res) => {
  const days = Number((req.body || {}).days || 7);
  if (!Number.isInteger(days) || days <= 0 || days > 365) return fail(res, '延期天数无效', 400);
  try {
    const [rows] = await query("SELECT no, status FROM borrow WHERE no = ? LIMIT 1", [req.params.no]);
    if (rows.length === 0) return fail(res, '借阅记录不存在', 404);
    if (rows[0].status !== '通过') return fail(res, '仅已通过的申请可延期', 400);
    await query(`UPDATE borrow SET due_time = DATE_ADD(due_time, INTERVAL ${days} DAY) WHERE no = ?`, [req.params.no]);
    return success(res, { no: req.params.no, days }, '借阅已延期');
  } catch (err) {
    console.error('借阅延期异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 催还 POST /api/borrow/:no/urge ====================
router.post('/:no/urge', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const [rows] = await query('SELECT * FROM borrow WHERE no = ? LIMIT 1', [req.params.no]);
    if (rows.length === 0) return fail(res, '借阅记录不存在', 404);
    const record = rows[0];
    const key = `URGE-${record.no}`;
    await query('DELETE FROM message WHERE msg_key = ?', [key]);
    await query(
      `INSERT INTO message (msg_key, category, title, content, owner, student_no, class_name, important, is_read)
       VALUES (?, 'borrow', ?, ?, ?, ?, ?, 1, 0)`,
      [key, '借阅催还提醒',
       `您借阅的档案《${record.archive_name}》即将到期，请及时办理归还。`,
       record.applicant_name || '', record.applicant, record.class_name || '']
    );
    return success(res, { no: record.no }, '催还通知已发送');
  } catch (err) {
    console.error('借阅催还异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

module.exports = router;
