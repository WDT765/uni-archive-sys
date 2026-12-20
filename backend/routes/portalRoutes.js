// 门户辅助路由：收藏 / 消息 / 公告 / 预警 / 公开档案查询 / 首页统计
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

function taughtClasses(p) {
  let classes = [];
  try { classes = JSON.parse(p.taught_classes || '[]'); } catch (error) { classes = []; }
  return Array.isArray(classes) ? classes : [];
}

// ==================== 收藏 GET /api/favorites ====================
router.get('/favorites', async (req, res) => {
  try {
    const p = await profile(req);
    const no = p.student_no || req.user.username;
    const [rows] = await query(
      `SELECT a.*, f.favorite_time FROM favorite f
       JOIN archive a ON a.archive_no = f.archive_no
       WHERE f.user_no = ? ORDER BY f.favorite_time DESC`,
      [no]
    );
    const list = rows.map((a) => ({
      id: a.id,
      archiveNo: a.archive_no,
      no: a.archive_no,
      archiveName: a.archive_name,
      name: a.archive_name,
      archiveType: a.archive_type,
      type: a.archive_type,
      owner: a.owner,
      studentNo: a.student_no,
      className: a.class_name,
      department: a.department,
      secretLevel: a.secret_level,
      status: a.status,
      fileUrl: a.file_url,
      openFlag: !!a.open_flag,
      createTime: a.create_time,
      favoriteTime: a.favorite_time
    }));
    return success(res, { list, total: list.length });
  } catch (err) {
    console.error('查询收藏异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// 收藏 POST /api/favorites/:archiveNo
router.post('/favorites/:archiveNo', async (req, res) => {
  try {
    const p = await profile(req);
    const no = p.student_no || req.user.username;
    const [rows] = await query(
      'INSERT IGNORE INTO favorite (user_no, archive_no) VALUES (?, ?)',
      [no, req.params.archiveNo]
    );
    if (rows.affectedRows === 0) return fail(res, '已收藏该档案', 400);
    return success(res, { archiveNo: req.params.archiveNo }, '收藏成功');
  } catch (err) {
    console.error('收藏异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// 取消收藏 DELETE /api/favorites/:archiveNo
router.delete('/favorites/:archiveNo', async (req, res) => {
  try {
    const p = await profile(req);
    const no = p.student_no || req.user.username;
    await query('DELETE FROM favorite WHERE user_no = ? AND archive_no = ?', [no, req.params.archiveNo]);
    return success(res, { archiveNo: req.params.archiveNo }, '已取消收藏');
  } catch (err) {
    console.error('取消收藏异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 消息 GET /api/messages ====================
router.get('/messages', async (req, res) => {
  try {
    const p = await profile(req);
    const clauses = [];
    const params = [];
    if (req.user.role === 'user') {
      clauses.push("(student_no = ? OR owner = 'all')");
      params.push(p.student_no || req.user.username);
    } else if (req.user.role === 'teacher') {
      const classes = taughtClasses(p);
      if (!classes.length) return success(res, { list: [], total: 0 });
      clauses.push(`(class_name IN (${classes.map(() => '?').join(',')}) OR owner = 'all')`);
      params.push(...classes);
    }
    const { category = '' } = req.query;
    if (category) { clauses.push('category = ?'); params.push(category); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await query(`SELECT * FROM message ${where} ORDER BY create_time DESC`, params);
    const list = rows.map((m) => ({
      id: m.id,
      msgKey: m.msg_key,
      category: m.category,
      title: m.title,
      content: m.content,
      owner: m.owner,
      studentNo: m.student_no,
      className: m.class_name,
      important: !!m.important,
      read: !!m.is_read,
      isRead: !!m.is_read,
      time: m.create_time,
      createTime: m.create_time
    }));
    return success(res, { list, total: list.length, unreadCount: list.filter((m) => !m.read).length });
  } catch (err) {
    console.error('查询消息异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// 单条已读 PUT /api/messages/:id/read
router.put('/messages/:id/read', async (req, res) => {
  try {
    await query('UPDATE message SET is_read = 1 WHERE id = ?', [req.params.id]);
    return success(res, { id: Number(req.params.id) }, '已标记为已读');
  } catch (err) {
    console.error('消息已读异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// 标记未读 PUT /api/messages/:id/unread
router.put('/messages/:id/unread', async (req, res) => {
  try {
    await query('UPDATE message SET is_read = 0 WHERE id = ?', [req.params.id]);
    return success(res, { id: Number(req.params.id) }, '已标记为未读');
  } catch (err) {
    console.error('消息未读异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// 全部已读 PUT /api/messages/read-all
router.put('/messages/read-all', async (req, res) => {
  try {
    const p = await profile(req);
    const no = p.student_no || req.user.username;
    if (req.user.role === 'user') {
      await query("UPDATE message SET is_read = 1 WHERE student_no = ? OR owner = 'all'", [no]);
    } else if (req.user.role === 'teacher') {
      const classes = taughtClasses(p);
      if (classes.length) {
        await query(
          `UPDATE message SET is_read = 1 WHERE class_name IN (${classes.map(() => '?').join(',')}) OR owner = 'all'`,
          classes
        );
      }
    } else {
      await query('UPDATE message SET is_read = 1', []);
    }
    return success(res, {}, '全部已读');
  } catch (err) {
    console.error('全部已读异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 公告 GET /api/notices ====================
router.get('/notices', async (req, res) => {
  try {
    const p = await profile(req);
    const no = p.student_no || req.user.username;
    const [rows] = await query(
      `SELECT n.*, CASE WHEN r.id IS NULL THEN 0 ELSE 1 END AS is_read
       FROM notice n LEFT JOIN notice_read r ON r.notice_id = n.id AND r.user_no = ?
       ORDER BY n.is_top DESC, n.create_time DESC`,
      [no]
    );
    const list = rows.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      content: n.content,
      publisher: n.publisher,
      isTop: !!n.is_top,
      read: !!n.is_read,
      time: n.create_time,
      createTime: n.create_time
    }));
    return success(res, { list, total: list.length, unreadCount: list.filter((n) => !n.read).length });
  } catch (err) {
    console.error('查询公告异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// 发布公告 POST /api/notices（仅管理员）
router.post('/notices', requireRole('admin'), async (req, res) => {
  const { type = '系统公告', title, content = '' } = req.body || {};
  if (!title || !String(title).trim()) return fail(res, '公告标题不能为空', 400);
  if (!content || !String(content).trim()) return fail(res, '公告内容不能为空', 400);
  try {
    const [result] = await query(
      'INSERT INTO notice (type, title, content, publisher) VALUES (?, ?, ?, ?)',
      [type, String(title).trim(), String(content).trim(), req.user.username]
    );
    return success(res, { id: result.insertId }, '发布成功');
  } catch (err) {
    console.error('发布公告异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// 公告已读 PUT /api/notices/:id/read
router.put('/notices/:id/read', async (req, res) => {
  try {
    const p = await profile(req);
    const no = p.student_no || req.user.username;
    await query('INSERT IGNORE INTO notice_read (notice_id, user_no) VALUES (?, ?)', [req.params.id, no]);
    return success(res, { id: Number(req.params.id) }, '已读');
  } catch (err) {
    console.error('公告已读异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// 全部公告已读 PUT /api/notices/read-all
router.put('/notices/read-all', async (req, res) => {
  try {
    const p = await profile(req);
    const no = p.student_no || req.user.username;
    const [rows] = await query('SELECT id FROM notice');
    for (const row of rows) {
      await query('INSERT IGNORE INTO notice_read (notice_id, user_no) VALUES (?, ?)', [row.id, no]);
    }
    return success(res, {}, '全部已读');
  } catch (err) {
    console.error('公告全部已读异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 我的预警 GET /api/alerts/own ====================
// 学生只看到与自己名下档案相关的预警，复用 alert 表，按 archive_no 行级过滤
router.get('/alerts/own', async (req, res) => {
  try {
    const p = await profile(req);
    const studentNo = p.student_no || req.user.username;
    const [rows] = await query(
      `SELECT a.* FROM alert a
       JOIN archive ar ON ar.archive_no = a.archive_no
       WHERE ar.student_no = ? ORDER BY a.alert_time DESC`,
      [studentNo]
    );
    const list = rows.map((a) => ({
      id: a.id,
      alertKey: a.alert_key,
      archiveNo: a.archive_no,
      archiveName: a.archive_name,
      type: a.type,
      level: a.level,
      content: a.content,
      source: a.source,
      handled: !!a.handled,
      time: a.alert_time
    }));
    return success(res, { list, total: list.length });
  } catch (err) {
    console.error('查询我的预警异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 预警 GET /api/alerts ====================
router.get('/alerts', requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const { level = '', handled = '' } = req.query;
    const clauses = [];
    const params = [];
    if (level) { clauses.push('level = ?'); params.push(level); }
    if (handled === 'true') { clauses.push('handled = 1'); }
    if (handled === 'false') { clauses.push('handled = 0'); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await query(`SELECT * FROM alert ${where} ORDER BY alert_time DESC`, params);
    const list = rows.map((a) => ({
      id: a.id,
      alertKey: a.alert_key,
      archiveNo: a.archive_no,
      archiveName: a.archive_name,
      type: a.type,
      level: a.level,
      content: a.content,
      source: a.source,
      handled: !!a.handled,
      time: a.alert_time
    }));
    return success(res, { list, total: list.length });
  } catch (err) {
    console.error('查询预警异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// 处置预警 POST /api/alerts/:id/dispose
router.post('/alerts/:id/dispose', requireRole('admin', 'teacher'), async (req, res) => {
  try {
    await query('UPDATE alert SET handled = 1 WHERE id = ?', [req.params.id]);
    return success(res, { id: Number(req.params.id) }, '已处置');
  } catch (err) {
    console.error('处置预警异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 公开档案查询 GET /api/archive/public ====================
router.get('/archive/public', async (req, res) => {
  try {
    const { name = '', type = '', year = '', college = '' } = req.query;
    const clauses = ["secret_level = '公开'", 'open_flag = 1'];
    const params = [];
    if (name) { clauses.push('(archive_name LIKE ? OR owner LIKE ?)'); params.push(`%${name}%`, `%${name}%`); }
    if (type) { clauses.push('archive_type = ?'); params.push(type); }
    if (college) { clauses.push('department LIKE ?'); params.push(`%${college}%`); }
    if (year) { clauses.push('YEAR(create_time) = ?'); params.push(Number(year)); }
    const [rows] = await query(
      `SELECT * FROM archive WHERE ${clauses.join(' AND ')} ORDER BY create_time DESC LIMIT 100`,
      params
    );
    const list = rows.map((a) => ({
      id: a.id,
      no: a.archive_no,
      archiveNo: a.archive_no,
      name: a.archive_name,
      archiveName: a.archive_name,
      type: a.archive_type,
      archiveType: a.archive_type,
      year: a.create_time ? String(a.create_time).slice(0, 4) : '',
      college: a.department,
      department: a.department,
      owner: a.owner,
      location: a.warehouse_key,
      secret: a.secret_level,
      secretLevel: a.secret_level,
      open: !!a.open_flag,
      intro: a.remark,
      remark: a.remark,
      status: a.status,
      fileUrl: a.file_url
    }));
    return success(res, { list, total: list.length });
  } catch (err) {
    console.error('公开档案查询异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 首页统计 ====================
router.get('/dashboard/student', async (req, res) => {
  try {
    const p = await profile(req);
    const no = p.student_no || req.user.username;
    const [[a], [m], [mat], [app], [msg]] = await Promise.all([
      query("SELECT COUNT(*) AS total, SUM(status = '待审核') AS pending FROM archive WHERE student_no = ?", [no]),
      query("SELECT COUNT(*) AS total FROM borrow WHERE applicant = ? AND status IN ('待审批','通过')", [no]),
      query("SELECT COUNT(*) AS pending FROM material WHERE student_no = ? AND status = '待审核'", [no]),
      query("SELECT COUNT(*) AS pending FROM application WHERE student_no = ? AND status = '待审核'", [no]),
      query('SELECT COUNT(*) AS unread FROM message WHERE (student_no = ? OR owner = ?) AND is_read = 0', [no, 'all'])
    ]);
    return success(res, {
      archiveCount: a[0].total,
      archivePending: Number(a[0].pending) || 0,
      borrowCount: m[0].total,
      materialPending: Number(mat[0].pending) || 0,
      applicationPending: Number(app[0].pending) || 0,
      unreadMessages: msg[0].unread
    });
  } catch (err) {
    console.error('学生首页统计异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.get('/dashboard/teacher', async (req, res) => {
  try {
    const p = await profile(req);
    const classes = taughtClasses(p);
    if (!classes.length) return success(res, { pendingMaterials: 0, pendingAppeals: 0, pendingBorrows: 0, studentCount: 0 });
    const marks = classes.map(() => '?').join(',');
    const [[mat], [app], [borrow], [stu], [appeal]] = await Promise.all([
      query(`SELECT COUNT(*) AS pending FROM material WHERE status = '待审核' AND class_name IN (${marks})`, classes),
      query(`SELECT COUNT(*) AS pending FROM application WHERE status = '待审核' AND class_name IN (${marks})`, classes),
      query(`SELECT COUNT(*) AS pending FROM borrow WHERE status = '待审批' AND class_name IN (${marks})`, classes),
      query(`SELECT COUNT(*) AS total FROM user WHERE role = 'user' AND class_name IN (${marks})`, classes),
      query(`SELECT COUNT(*) AS pending FROM appeal WHERE status = '待处理' AND class_name IN (${marks})`, classes)
    ]);
    return success(res, {
      pendingMaterials: mat[0].pending,
      pendingApplications: app[0].pending,
      pendingBorrows: borrow[0].pending,
      pendingAppeals: appeal[0].pending,
      studentCount: stu[0].total,
      classes
    });
  } catch (err) {
    console.error('教师首页统计异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 操作日志 GET /api/operation-logs ====================
router.get('/operation-logs', requireRole('admin'), async (req, res) => {
  try {
    const { start = '', end = '', user = '' } = req.query;
    const clauses = [];
    const params = [];
    if (start) { clauses.push('DATE(create_time) >= ?'); params.push(start); }
    if (end) { clauses.push('DATE(create_time) <= ?'); params.push(end); }
    if (user) { clauses.push('user_name LIKE ?'); params.push(`%${user}%`); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await query(`SELECT * FROM operation_log ${where} ORDER BY create_time DESC, id DESC`, params);
    const list = rows.map((r) => ({
      time: r.create_time,
      user: r.user_name,
      role: r.role,
      type: r.type,
      content: r.content,
      ip: r.ip
    }));
    return success(res, { list, total: list.length });
  } catch (err) {
    console.error('查询操作日志异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 统计分析 GET /api/statistics ====================
router.get('/statistics', requireRole('admin'), async (req, res) => {
  try {
    const { archiveType = '', department = '' } = req.query;
    const clauses = [];
    const params = [];
    if (archiveType) { clauses.push('archive_type = ?'); params.push(archiveType); }
    if (department) { clauses.push('department = ?'); params.push(department); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [archives] = await query(`SELECT archive_type, department, secret_level, status, create_time FROM archive ${where}`, params);
    const borrowParams = department ? [department, department] : [];
    const borrowWhere = department
      ? 'WHERE u.department = ? OR u.username = ?'
      : '';
    const [borrows] = await query(
      `SELECT b.apply_time, u.department AS department
       FROM borrow b LEFT JOIN user u
         ON b.applicant = u.student_no OR b.applicant = u.username
       ${borrowWhere}`,
      borrowParams
    );

    const countBy = (rows, key) => {
      const map = {};
      rows.forEach((r) => {
        const name = r[key] || '未填写';
        map[name] = (map[name] || 0) + 1;
      });
      return Object.keys(map).map((name) => ({ name, value: map[name] }));
    };
    const monthOf = (value) => String(value || '').slice(0, 7);
    const countByMonth = (rows, key, filter) => {
      const map = {};
      rows.forEach((r) => {
        if (filter && !filter(r)) return;
        const month = monthOf(r[key]) || '未知';
        map[month] = (map[month] || 0) + 1;
      });
      return map;
    };

    const typeCounts = countBy(archives, 'archive_type');
    const deptCounts = countBy(archives, 'department');
    const secretCounts = countBy(archives, 'secret_level');
    const archiveMonths = countByMonth(archives, 'create_time');
    const borrowMonths = countByMonth(borrows, 'apply_time');
    const destroyMonths = countByMonth(archives, 'create_time', (r) => r.status === '已销毁');
    const borrowDepts = countBy(borrows, 'department');
    const labels = Array.from({ length: 12 }, (_, i) => {
      const year = new Date().getFullYear();
      return `${year}-${String(i + 1).padStart(2, '0')}`;
    });

    return success(res, {
      stats: {
        total: archives.length,
        archived: archives.filter((a) => a.status === '已归档').length,
        borrowed: borrows.length,
        destroy: archives.filter((a) => a.status === '已销毁').length
      },
      typeCounts,
      deptCounts,
      secretCounts,
      borrowDeptCounts: borrowDepts,
      trend: {
        labels,
        archive: labels.map((m) => archiveMonths[m] || 0),
        borrow: labels.map((m) => borrowMonths[m] || 0),
        destroy: labels.map((m) => destroyMonths[m] || 0)
      }
    });
  } catch (err) {
    console.error('统计分析异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.get('/dashboard/admin', requireRole('admin'), async (req, res) => {
  try {
    const [[a], [b], [mat], [app], [u]] = await Promise.all([
      query('SELECT COUNT(*) AS total, SUM(status = "待审核") AS pending FROM archive'),
      query('SELECT COUNT(*) AS pending FROM borrow WHERE status = "待审批"'),
      query('SELECT COUNT(*) AS pending FROM material WHERE status = "待审核"'),
      query('SELECT COUNT(*) AS pending FROM application WHERE status = "待审核"'),
      query('SELECT COUNT(*) AS total FROM user')
    ]);
    return success(res, {
      archiveCount: a[0].total,
      archivePending: Number(a[0].pending) || 0,
      borrowPending: b[0].pending,
      materialPending: mat[0].pending,
      applicationPending: app[0].pending,
      userCount: u[0].total
    });
  } catch (err) {
    console.error('管理员首页统计异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

module.exports = router;
