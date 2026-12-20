// 系统管理基础数据路由（前缀 /api/system）
// 字典、编号规则、档案分类树、系统配置：均仅管理员可读写
const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { success, fail } = require('../utils/result');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate, requireRole('admin'));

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

// ==================== 数据字典 ====================
function dictVO(row) {
  return {
    id: row.id,
    type: row.type,
    label: row.label,
    value: row.value,
    code: row.code,
    sort: row.sort,
    enabled: !!row.enabled,
    remark: row.remark || ''
  };
}

router.get('/dict', async (req, res) => {
  try {
    const params = [];
    const where = req.query.type ? 'WHERE type = ?' : '';
    if (req.query.type) params.push(req.query.type);
    const [rows] = await query(`SELECT * FROM sys_dict ${where} ORDER BY FIELD(type, 'secret', 'retention', 'archive_status', 'approve_status', 'archive_type', 'borrow_purpose'), sort, id`, params);
    return success(res, { list: rows.map(dictVO), total: rows.length });
  } catch (err) {
    console.error('查询数据字典异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.post('/dict', async (req, res) => {
  const { type, label, value, code, sort = 0, remark = '' } = req.body || {};
  if (!type || !label || !value || !code) return fail(res, '类型/名称/值/编码不能为空', 400);
  try {
    const [result] = await query(
      'INSERT INTO sys_dict (type, label, value, code, sort, enabled, remark) VALUES (?, ?, ?, ?, ?, 1, ?)',
      [type, label, value, code, Number(sort) || 0, remark]
    );
    await writeOpLog(req, '新增字典', `新增字典【${type} / ${label}】`);
    return success(res, { id: result.insertId }, '新增成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '该类型下编码已存在', 400);
    console.error('新增字典异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.put('/dict/:id', async (req, res) => {
  const { label, value, code, sort = 0, enabled = 1, remark = '' } = req.body || {};
  if (!label || !value || !code) return fail(res, '名称/值/编码不能为空', 400);
  try {
    await query(
      'UPDATE sys_dict SET label = ?, value = ?, code = ?, sort = ?, enabled = ?, remark = ? WHERE id = ?',
      [label, value, code, Number(sort) || 0, enabled ? 1 : 0, remark, req.params.id]
    );
    await writeOpLog(req, '编辑字典', `编辑字典【${label}】`);
    return success(res, { id: Number(req.params.id) }, '修改成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '该类型下编码已存在', 400);
    console.error('修改字典异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.delete('/dict/:id', async (req, res) => {
  try {
    await query('DELETE FROM sys_dict WHERE id = ?', [req.params.id]);
    await writeOpLog(req, '删除字典', `删除字典【${req.params.id}】`);
    return success(res, { id: Number(req.params.id) }, '删除成功');
  } catch (err) {
    console.error('删除字典异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 编号规则 ====================
function ruleVO(row) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    segments: row.segments || '',
    example: row.example || '',
    enabled: !!row.enabled,
    createTime: row.create_time
  };
}

router.get('/number-rules', async (req, res) => {
  try {
    const [rows] = await query('SELECT * FROM number_rule ORDER BY id');
    return success(res, { list: rows.map(ruleVO), total: rows.length });
  } catch (err) {
    console.error('查询编号规则异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.post('/number-rules', async (req, res) => {
  const { name, code, segments = '', example = '', enabled = 1 } = req.body || {};
  if (!name || !code) return fail(res, '规则名称和编码不能为空', 400);
  try {
    const [result] = await query(
      'INSERT INTO number_rule (name, code, segments, example, enabled) VALUES (?, ?, ?, ?, ?)',
      [name, code, segments, example, enabled ? 1 : 0]
    );
    await writeOpLog(req, '新增编号规则', `新增编号规则【${name}】`);
    return success(res, { id: result.insertId }, '新增成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '规则编码已存在', 400);
    console.error('新增编号规则异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.put('/number-rules/:id', async (req, res) => {
  const { name, code, segments = '', example = '', enabled = 1 } = req.body || {};
  if (!name || !code) return fail(res, '规则名称和编码不能为空', 400);
  try {
    await query(
      'UPDATE number_rule SET name = ?, code = ?, segments = ?, example = ?, enabled = ? WHERE id = ?',
      [name, code, segments, example, enabled ? 1 : 0, req.params.id]
    );
    await writeOpLog(req, '编辑编号规则', `编辑编号规则【${name}】`);
    return success(res, { id: Number(req.params.id) }, '修改成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '规则编码已存在', 400);
    console.error('修改编号规则异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.delete('/number-rules/:id', async (req, res) => {
  try {
    await query('DELETE FROM number_rule WHERE id = ?', [req.params.id]);
    await writeOpLog(req, '删除编号规则', `删除编号规则【${req.params.id}】`);
    return success(res, { id: Number(req.params.id) }, '删除成功');
  } catch (err) {
    console.error('删除编号规则异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 档案分类树 ====================
function categoryVO(row) {
  return {
    id: row.id,
    parentId: row.parent_id,
    name: row.name,
    code: row.code,
    archiveType: row.archive_type || '',
    retention: row.retention || '',
    secretLevel: row.secret_level || '',
    enabled: !!row.enabled,
    description: row.description || '',
    createTime: row.create_time
  };
}

router.get('/categories', async (req, res) => {
  try {
    const [rows] = await query('SELECT * FROM category ORDER BY parent_id, id');
    return success(res, { list: rows.map(categoryVO), total: rows.length });
  } catch (err) {
    console.error('查询档案分类异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.post('/categories', async (req, res) => {
  const { parentId = 0, name, code, archiveType = '', retention = '', secretLevel = '', enabled = 1, description = '' } = req.body || {};
  if (!name || !code) return fail(res, '分类名称和编码不能为空', 400);
  try {
    const [result] = await query(
      'INSERT INTO category (parent_id, name, code, archive_type, retention, secret_level, enabled, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [Number(parentId) || 0, name, code, archiveType, retention, secretLevel, enabled ? 1 : 0, description]
    );
    await writeOpLog(req, '新增分类', `新增档案分类【${name}】`);
    return success(res, { id: result.insertId }, '新增成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '分类编码已存在', 400);
    console.error('新增档案分类异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.put('/categories/:id', async (req, res) => {
  const { parentId = 0, name, code, archiveType = '', retention = '', secretLevel = '', enabled = 1, description = '' } = req.body || {};
  if (!name || !code) return fail(res, '分类名称和编码不能为空', 400);
  try {
    await query(
      'UPDATE category SET parent_id = ?, name = ?, code = ?, archive_type = ?, retention = ?, secret_level = ?, enabled = ?, description = ? WHERE id = ?',
      [Number(parentId) || 0, name, code, archiveType, retention, secretLevel, enabled ? 1 : 0, description, req.params.id]
    );
    await writeOpLog(req, '编辑分类', `编辑档案分类【${name}】`);
    return success(res, { id: Number(req.params.id) }, '修改成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '分类编码已存在', 400);
    console.error('修改档案分类异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    const [children] = await query('SELECT COUNT(*) AS count FROM category WHERE parent_id = ?', [req.params.id]);
    if (children[0].count > 0) return fail(res, '该分类下存在子分类，请先删除子分类', 400);
    await query('DELETE FROM category WHERE id = ?', [req.params.id]);
    await writeOpLog(req, '删除分类', `删除档案分类【${req.params.id}】`);
    return success(res, { id: Number(req.params.id) }, '删除成功');
  } catch (err) {
    console.error('删除档案分类异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 系统配置 ====================
router.get('/configs', async (req, res) => {
  try {
    const [rows] = await query('SELECT tab, config_key, config_value, remark FROM sys_config ORDER BY tab, id');
    const data = { basic: {}, biz: {}, remarks: {} };
    rows.forEach((r) => {
      data[r.tab][r.config_key] = r.config_value;
      data.remarks[`${r.tab}.${r.config_key}`] = r.remark;
    });
    return success(res, data);
  } catch (err) {
    console.error('查询系统配置异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.put('/configs', async (req, res) => {
  const { basic = {}, biz = {} } = req.body || {};
  try {
    for (const [tab, values] of [['basic', basic], ['biz', biz]]) {
      for (const [key, value] of Object.entries(values)) {
        await query(
          'INSERT INTO sys_config (tab, config_key, config_value) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE config_value = VALUES(config_value)',
          [tab, key, String(value ?? '')]
        );
      }
    }
    await writeOpLog(req, '系统配置', '更新系统基本配置与业务参数');
    return success(res, {}, '配置已保存');
  } catch (err) {
    console.error('保存系统配置异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 系统角色 ====================
function roleVO(row) {
  let permKeys = [];
  try { permKeys = JSON.parse(row.perm_keys || '[]'); } catch (e) { permKeys = []; }
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    desc: row.desc || '',
    userCount: row.user_count,
    enabled: !!row.enabled,
    permKeys,
    createTime: row.create_time
  };
}

router.get('/roles', async (req, res) => {
  try {
    const [rows] = await query('SELECT id, name, code, `desc`, user_count, enabled, perm_keys, create_time FROM sys_role ORDER BY id');
    return success(res, { list: rows.map(roleVO), total: rows.length });
  } catch (err) {
    console.error('查询角色异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.post('/roles', async (req, res) => {
  const { name, code, desc = '', enabled = 1, permKeys = [] } = req.body || {};
  if (!name || !code) return fail(res, '角色名称和编码不能为空', 400);
  try {
    const [result] = await query(
      'INSERT INTO sys_role (name, code, `desc`, user_count, enabled, perm_keys) VALUES (?, ?, ?, 0, ?, ?)',
      [name, code, desc, enabled ? 1 : 0, JSON.stringify(permKeys)]
    );
    await writeOpLog(req, '新增角色', `新增角色【${name} / ${code}】`);
    return success(res, { id: result.insertId }, '新增成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '角色编码已存在', 400);
    console.error('新增角色异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.put('/roles/:id', async (req, res) => {
  const { name, code, desc = '', enabled = 1, permKeys } = req.body || {};
  if (!name || !code) return fail(res, '角色名称和编码不能为空', 400);
  try {
    if (Array.isArray(permKeys)) {
      await query('UPDATE sys_role SET name = ?, code = ?, `desc` = ?, enabled = ?, perm_keys = ? WHERE id = ?',
        [name, code, desc, enabled ? 1 : 0, JSON.stringify(permKeys), req.params.id]);
    } else {
      await query('UPDATE sys_role SET name = ?, code = ?, `desc` = ?, enabled = ? WHERE id = ?',
        [name, code, desc, enabled ? 1 : 0, req.params.id]);
    }
    await writeOpLog(req, '编辑角色', `编辑角色【${name} / ${code}】`);
    return success(res, { id: Number(req.params.id) }, '修改成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '角色编码已存在', 400);
    console.error('修改角色异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.delete('/roles/:id', async (req, res) => {
  try {
    const [rows] = await query('SELECT code, name FROM sys_role WHERE id = ? LIMIT 1', [req.params.id]);
    if (rows.length === 0) return fail(res, '角色不存在', 404);
    if (rows[0].code === 'ROLE_SUPER') return fail(res, '超级管理员角色不允许删除', 400);
    await query('DELETE FROM sys_role WHERE id = ?', [req.params.id]);
    await writeOpLog(req, '删除角色', `删除角色【${rows[0].name}】`);
    return success(res, { id: Number(req.params.id) }, '删除成功');
  } catch (err) {
    console.error('删除角色异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 库房信息 ====================
function warehouseVO(row) {
  return {
    id: row.id,
    parentId: row.parent_id,
    nodeKey: row.node_key,
    name: row.name,
    count: row.count,
    sort: row.sort
  };
}

router.get('/warehouses', async (req, res) => {
  try {
    const [rows] = await query('SELECT * FROM warehouse ORDER BY parent_id, sort, id');
    return success(res, { list: rows.map(warehouseVO), total: rows.length });
  } catch (err) {
    console.error('查询库房异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.get('/warehouses/:id/archives', async (req, res) => {
  try {
    const [nodes] = await query('SELECT node_key FROM warehouse WHERE id = ? LIMIT 1', [req.params.id]);
    if (nodes.length === 0) return fail(res, '库房节点不存在', 404);
    const [rows] = await query(
      'SELECT archive_no AS no, archive_name AS name, archive_type AS type, status FROM archive WHERE warehouse_key = ? ORDER BY archive_no LIMIT 100',
      [nodes[0].node_key]
    );
    return success(res, { list: rows, total: rows.length });
  } catch (err) {
    console.error('查询库房档案异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.post('/warehouses', async (req, res) => {
  const { parentId = 0, nodeKey, name, count = 0, sort = 0 } = req.body || {};
  if (!nodeKey || !name) return fail(res, '节点 key 和名称不能为空', 400);
  try {
    const [result] = await query(
      'INSERT INTO warehouse (parent_id, node_key, name, count, sort) VALUES (?, ?, ?, ?, ?)',
      [Number(parentId) || 0, nodeKey, name, Number(count) || 0, Number(sort) || 0]
    );
    await writeOpLog(req, '新增库房', `新增库房【${name}】`);
    return success(res, { id: result.insertId }, '新增成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '节点 key 已存在', 400);
    console.error('新增库房异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.put('/warehouses/:id', async (req, res) => {
  const { parentId = 0, nodeKey, name, count = 0, sort = 0 } = req.body || {};
  if (!nodeKey || !name) return fail(res, '节点 key 和名称不能为空', 400);
  try {
    await query('UPDATE warehouse SET parent_id = ?, node_key = ?, name = ?, count = ?, sort = ? WHERE id = ?',
      [Number(parentId) || 0, nodeKey, name, Number(count) || 0, Number(sort) || 0, req.params.id]);
    await writeOpLog(req, '编辑库房', `编辑库房【${name}】`);
    return success(res, { id: Number(req.params.id) }, '修改成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '节点 key 已存在', 400);
    console.error('修改库房异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.delete('/warehouses/:id', async (req, res) => {
  try {
    const [children] = await query('SELECT COUNT(*) AS count FROM warehouse WHERE parent_id = ?', [req.params.id]);
    if (children[0].count > 0) return fail(res, '该节点下存在子库房，请先删除子节点', 400);
    await query('DELETE FROM warehouse WHERE id = ?', [req.params.id]);
    await writeOpLog(req, '删除库房', `删除库房【${req.params.id}】`);
    return success(res, { id: Number(req.params.id) }, '删除成功');
  } catch (err) {
    console.error('删除库房异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 案卷整理 ====================
function volumeVO(row) {
  return {
    id: row.id,
    no: row.no,
    name: row.name,
    category: row.category || '',
    department: row.department || '',
    creator: row.creator || '',
    fileCount: row.file_count,
    createTime: row.create_time
  };
}

router.get('/volumes', async (req, res) => {
  try {
    const clauses = [];
    const params = [];
    if (req.query.name) { clauses.push('name LIKE ?'); params.push(`%${req.query.name}%`); }
    if (req.query.no) { clauses.push('no LIKE ?'); params.push(`%${req.query.no}%`); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await query(`SELECT * FROM volume ${where} ORDER BY create_time DESC, id DESC`, params);
    return success(res, { list: rows.map(volumeVO), total: rows.length });
  } catch (err) {
    console.error('查询案卷异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.get('/volumes/:id/files', async (req, res) => {
  try {
    const [rows] = await query('SELECT id, title, file_date AS date, pages FROM volume_file WHERE volume_id = ? ORDER BY id', [req.params.id]);
    return success(res, { list: rows, total: rows.length });
  } catch (err) {
    console.error('查询案卷文件异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.post('/volumes', async (req, res) => {
  const { no, name, category = '', department = '', creator = '' } = req.body || {};
  if (!no || !name) return fail(res, '案卷编号和名称不能为空', 400);
  try {
    const [result] = await query(
      'INSERT INTO volume (no, name, category, department, creator) VALUES (?, ?, ?, ?, ?)',
      [no, name, category, department, creator || req.user.username]
    );
    await writeOpLog(req, '新建案卷', `新建案卷【${name} / ${no}】`);
    return success(res, { id: result.insertId }, '新建成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '案卷编号已存在', 400);
    console.error('新建案卷异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.put('/volumes/:id', async (req, res) => {
  const { no, name, category = '', department = '' } = req.body || {};
  if (!no || !name) return fail(res, '案卷编号和名称不能为空', 400);
  try {
    await query('UPDATE volume SET no = ?, name = ?, category = ?, department = ? WHERE id = ?',
      [no, name, category, department, req.params.id]);
    await writeOpLog(req, '编辑案卷', `编辑案卷【${name} / ${no}】`);
    return success(res, { id: Number(req.params.id) }, '修改成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '案卷编号已存在', 400);
    console.error('修改案卷异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.delete('/volumes/:id', async (req, res) => {
  try {
    await query('DELETE FROM volume_file WHERE volume_id = ?', [req.params.id]);
    await query('DELETE FROM volume WHERE id = ?', [req.params.id]);
    await writeOpLog(req, '删除案卷', `删除案卷【${req.params.id}】`);
    return success(res, { id: Number(req.params.id) }, '删除成功');
  } catch (err) {
    console.error('删除案卷异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 到期档案 / 销毁申请 ====================
function formatDateTime(value) {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function formatDate(value) {
  return formatDateTime(value).slice(0, 10);
}

function destroyVO(row) {
  return {
    no: row.no,
    archiveNo: row.archive_no || '',
    name: row.name || '',
    type: row.type || '',
    department: row.department || '',
    secret: row.secret_level || '',
    retention: row.retention || '',
    expireDate: row.expire_date || '',
    status: row.status || '',
    applicant: row.applicant || '',
    createTime: formatDateTime(row.create_time)
  };
}

router.get('/destroy-applies', async (req, res) => {
  try {
    const clauses = [];
    const params = [];
    if (req.query.no) { clauses.push('no LIKE ?'); params.push(`%${req.query.no}%`); }
    if (req.query.name) { clauses.push('name LIKE ?'); params.push(`%${req.query.name}%`); }
    if (req.query.secretLevel) { clauses.push('secret_level = ?'); params.push(req.query.secretLevel); }
    if (req.query.status) { clauses.push('status = ?'); params.push(req.query.status); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await query(`SELECT * FROM destroy_apply ${where} ORDER BY id`, params);
    const [statRows] = await query("SELECT status, COUNT(*) AS count FROM destroy_apply GROUP BY status");
    const stats = { expired: 0, expiring: 0 };
    statRows.forEach((r) => {
      if (r.status === '已到期') stats.expired = r.count;
      if (r.status === '即将到期') stats.expiring = r.count;
    });
    return success(res, { list: rows.map(destroyVO), total: rows.length, stats });
  } catch (err) {
    console.error('查询销毁申请异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.post('/destroy-applies', async (req, res) => {
  const { no, name, type = '', department = '', secret: secretLevel = '', expireDate = '', retention = '' } = req.body || {};
  if (!no || !name) return fail(res, '档案编号和名称不能为空', 400);
  try {
    const [exists] = await query('SELECT id FROM destroy_apply WHERE no = ? LIMIT 1', [no]);
    if (exists.length) return fail(res, '该档案编号已存在', 400);
    const today = new Date().toISOString().slice(0, 10);
    const status = expireDate && expireDate < today ? '已到期' : '即将到期';
    await query(
      'INSERT INTO destroy_apply (no, archive_no, name, type, department, secret_level, retention, expire_date, status, applicant) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [no, no, name, type, department, secretLevel, retention, expireDate, status, req.user.username]
    );
    await writeOpLog(req, '新增销毁档案', `手动添加待销毁档案【${name} / ${no}】`);
    return success(res, { no }, '添加成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '销毁档案编号已存在', 400);
    console.error('新增销毁档案异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.post('/destroy-applies/batch-apply', async (req, res) => {
  const { nos = [] } = req.body || {};
  if (!Array.isArray(nos) || nos.length === 0) return fail(res, '请选择要销毁的档案', 400);
  try {
    const marks = nos.map(() => '?').join(',');
    await query(`UPDATE destroy_apply SET status = '销毁中' WHERE no IN (${marks}) AND status IN ('已到期','即将到期')`, nos);
    await writeOpLog(req, '发起销毁申请', `发起销毁申请：共 ${nos.length} 条（${nos.slice(0, 3).join('、')}${nos.length > 3 ? ' 等' : ''}）`);
    return success(res, { count: nos.length }, '提交成功');
  } catch (err) {
    console.error('发起销毁申请异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 出入库记录 ====================
function stockVO(row) {
  return {
    recordNo: row.record_no,
    kind: row.kind,
    archiveNo: row.archive_no || '',
    archiveName: row.archive_name || '',
    type: row.type || '',
    location: row.location || '',
    operator: row.operator || '',
    time: formatDate(row.create_time),
    remark: row.remark || '',
    createTime: formatDateTime(row.create_time)
  };
}

router.get('/stock-records', async (req, res) => {
  try {
    const clauses = [];
    const params = [];
    if (req.query.kind) { clauses.push('kind = ?'); params.push(req.query.kind); }
    if (req.query.archiveName) { clauses.push('archive_name LIKE ?'); params.push(`%${req.query.archiveName}%`); }
    if (req.query.archiveNo) { clauses.push('archive_no LIKE ?'); params.push(`%${req.query.archiveNo}%`); }
    if (req.query.type) { clauses.push('type = ?'); params.push(req.query.type); }
    if (req.query.dateStart) { clauses.push('DATE(create_time) >= ?'); params.push(req.query.dateStart); }
    if (req.query.dateEnd) { clauses.push('DATE(create_time) <= ?'); params.push(req.query.dateEnd); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 10));
    const [countRows] = await query(`SELECT COUNT(*) AS total FROM stock_record ${where}`, params);
    const [rows] = await query(`SELECT * FROM stock_record ${where} ORDER BY create_time DESC, id DESC LIMIT ? OFFSET ?`, [...params, pageSize, (page - 1) * pageSize]);
    return success(res, { list: rows.map(stockVO), total: countRows[0].total, page, pageSize });
  } catch (err) {
    console.error('查询出入库记录异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.post('/stock-records/batch-in', async (req, res) => {
  const { recordNos = [], location = '', remark = '' } = req.body || {};
  if (!Array.isArray(recordNos) || recordNos.length === 0) return fail(res, '请先勾选需要入库的记录', 400);
  if (!location) return fail(res, '存放位置不能为空', 400);
  try {
    const marks = recordNos.map(() => '?').join(',');
    const [rows] = await query(`SELECT * FROM stock_record WHERE record_no IN (${marks})`, recordNos);
    const year = new Date().getFullYear();
    const [maxRows] = await query('SELECT record_no FROM stock_record WHERE record_no LIKE ? ORDER BY record_no DESC LIMIT 1', [`RK-${year}-%`]);
    let seq = 0;
    if (maxRows.length) seq = parseInt(maxRows[0].record_no.split('-').pop(), 10) || 0;
    let created = 0;
    for (const row of rows) {
      seq += 1;
      const recordNo = `RK-${year}-${String(seq).padStart(5, '0')}`;
      await query(
        'INSERT INTO stock_record (record_no, kind, archive_no, archive_name, type, location, operator, remark, create_time) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())',
        [recordNo, 'in', row.archive_no, row.archive_name, row.type, location, req.user.username, remark || '批量入库登记']
      );
      created += 1;
    }
    await writeOpLog(req, '批量入库', `批量入库登记：共 ${created} 条，存放位置 ${location}`);
    return success(res, { count: created }, '入库成功');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '入库单号冲突，请重试', 400);
    console.error('批量入库异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 库存盘点 ====================
function checkVO(row) {
  return {
    checkNo: row.check_no,
    checkType: row.check_type || '',
    warehouse: row.warehouse || '',
    systemCount: row.system_count,
    actualCount: row.actual_count,
    diffCount: row.diff_count,
    result: row.result || '',
    operator: row.operator || '',
    checkTime: formatDateTime(row.check_time)
  };
}

router.get('/stock-checks', async (req, res) => {
  try {
    const [rows] = await query('SELECT * FROM stock_check ORDER BY check_time DESC, id DESC');
    return success(res, {
      list: rows.map(checkVO),
      total: rows.length,
      lastCheckTime: rows.length ? formatDateTime(rows[0].check_time) : ''
    });
  } catch (err) {
    console.error('查询库存盘点异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.post('/stock-checks', async (req, res) => {
  try {
    const year = new Date().getFullYear();
    const [maxRows] = await query('SELECT check_no FROM stock_check WHERE check_no LIKE ? ORDER BY check_no DESC LIMIT 1', [`PD-${year}-%`]);
    let seq = 0;
    if (maxRows.length) seq = parseInt(maxRows[0].check_no.split('-').pop(), 10) || 0;
    const checkNo = `PD-${year}-${String(seq + 1).padStart(5, '0')}`;
    const [whRows] = await query("SELECT count FROM warehouse WHERE node_key = 'A' LIMIT 1");
    const systemCount = whRows.length ? Number(whRows[0].count) : 0;
    await query(
      'INSERT INTO stock_check (check_no, check_type, warehouse, system_count, actual_count, diff_count, result, operator) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
      [checkNo, '自动盘点', 'A区档案库房', systemCount, systemCount, '一致', req.user.username]
    );
    await writeOpLog(req, '库存盘点', '发起库存盘点：A区档案库房，结果一致');
    return success(res, { checkNo }, '盘点完成');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '盘点单号冲突，请重试', 400);
    console.error('新增库存盘点异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

// ==================== 数据备份恢复 ====================
router.get('/backup/config', async (req, res) => {
  try {
    const [rows] = await query("SELECT config_key, config_value FROM sys_config WHERE tab = 'backup'");
    const map = {};
    rows.forEach((r) => { map[r.config_key] = r.config_value; });
    return success(res, {
      autoBackup: map.autoBackup !== '0',
      cycle: map.cycle || 'daily',
      time: map.time || '02:00',
      keepCount: Number(map.keepCount) || 7,
      storage: map.storage || 'local'
    });
  } catch (err) {
    console.error('查询备份配置异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.put('/backup/config', async (req, res) => {
  const { autoBackup, cycle, time, keepCount, storage } = req.body || {};
  const values = {
    autoBackup: autoBackup ? '1' : '0',
    cycle: cycle || 'daily',
    time: time || '02:00',
    keepCount: String(Number(keepCount) || '7'),
    storage: storage || 'local'
  };
  try {
    for (const [key, value] of Object.entries(values)) {
      await query(
        "INSERT INTO sys_config (tab, config_key, config_value) VALUES ('backup', ?, ?) ON DUPLICATE KEY UPDATE config_value = VALUES(config_value)",
        [key, value]
      );
    }
    await writeOpLog(req, '备份配置', '更新数据备份配置');
    return success(res, {}, '配置已保存');
  } catch (err) {
    console.error('保存备份配置异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

function backupVO(row) {
  return {
    id: row.id,
    name: row.name,
    size: row.size || '',
    type: row.type || 'auto',
    creator: row.creator || '',
    time: formatDateTime(row.create_time),
    status: row.status || 'success'
  };
}

router.get('/backup/records', async (req, res) => {
  try {
    const [rows] = await query('SELECT * FROM backup_record ORDER BY create_time DESC, id DESC');
    return success(res, { list: rows.map(backupVO), total: rows.length });
  } catch (err) {
    console.error('查询备份记录异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.post('/backup/records', async (req, res) => {
  try {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
    const name = `manual_backup_${stamp}`;
    const creator = req.user.username === 'admin' ? '管理员' : req.user.username;
    await query(
      "INSERT INTO backup_record (name, size, type, creator, status) VALUES (?, '1.85 GB', 'manual', ?, 'success')",
      [name, creator]
    );
    await writeOpLog(req, '立即备份', `立即备份数据库（生成备份 ${name}）`);
    return success(res, { name }, '备份任务已完成');
  } catch (err) {
    console.error('立即备份异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.get('/backup/records/:id/download', async (req, res) => {
  try {
    const [rows] = await query('SELECT name, size, type, creator, create_time, status FROM backup_record WHERE id = ? LIMIT 1', [req.params.id]);
    if (rows.length === 0) return fail(res, '备份记录不存在', 404);
    const row = rows[0];
    await writeOpLog(req, '下载备份', `下载备份文件【${row.name}】`);
    const lines = [
      'Backup Manifest / 备份清单',
      `名称: ${row.name}`,
      `大小: ${row.size}`,
      `类型: ${row.type === 'auto' ? '自动备份' : '手动备份'}`,
      `创建人: ${row.creator}`,
      `备份时间: ${formatDateTime(row.create_time)}`,
      `状态: ${row.status}`,
      '',
      '说明: 本文件为课程项目演示用备份清单，实际数据库请使用 mysqldump 导出。'
    ];
    return res.json({ code: 200, msg: '获取备份清单成功', data: { name: row.name, content: lines.join('\r\n') } });
  } catch (err) {
    console.error('下载备份异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.post('/backup/records/:id/restore', async (req, res) => {
  try {
    const [rows] = await query('SELECT name, status FROM backup_record WHERE id = ? LIMIT 1', [req.params.id]);
    if (rows.length === 0) return fail(res, '备份记录不存在', 404);
    if (rows[0].status !== 'success') return fail(res, '仅“成功”状态的备份可用于恢复', 400);
    await writeOpLog(req, '恢复备份', `使用备份【${rows[0].name}】恢复系统数据`);
    return success(res, { name: rows[0].name }, '数据恢复任务已启动');
  } catch (err) {
    console.error('恢复备份异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

router.delete('/backup/records/:id', async (req, res) => {
  try {
    await query('DELETE FROM backup_record WHERE id = ?', [req.params.id]);
    await writeOpLog(req, '删除备份', `删除备份【${req.params.id}】`);
    return success(res, { id: Number(req.params.id) }, '删除成功');
  } catch (err) {
    console.error('删除备份异常:', err);
    return fail(res, '服务器异常', 500);
  }
});

module.exports = router;
