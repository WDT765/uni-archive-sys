<template>
  <!--
    SystemUser.vue：系统管理 → 账号管理（后端联调版）
    - 顶部搜索栏：用户名 / 姓名 / 部门 / 角色 / 状态 + 查询 / 重置
    - 功能按钮：新增账号 / 批量导入提示 / 导出当前结果 CSV
    - 表格：用户名/姓名/所属部门/角色/手机号/邮箱/状态/创建时间
    - 操作列：编辑 / 重置密码 / 删除，均走后端接口
  -->
  <div class="system-user">
    <div class="table-card">
      <!-- ========== 搜索栏 ========== -->
      <div class="filter-bar">
        <div class="filter-item">
          <label class="filter-label">用户名</label>
          <input
            class="filter-input"
            v-model.trim="queryUsername"
            type="text"
            placeholder="请输入用户名"
            @keyup.enter="handleSearch"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">姓名</label>
          <input
            class="filter-input"
            v-model.trim="queryName"
            type="text"
            placeholder="请输入姓名"
            @keyup.enter="handleSearch"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">部门</label>
          <select class="filter-select" v-model="queryDept" @change="handleSearch">
            <option value="">全部部门</option>
            <option v-for="d in DEPT_LIST" :key="d" :value="d">{{ d }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">角色</label>
          <select class="filter-select" v-model="queryRole" @change="handleSearch">
            <option value="">全部角色</option>
            <option value="admin">管理员</option>
            <option value="user">普通用户</option>
            <option value="auditor">档案审核员</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">状态</label>
          <select class="filter-select" v-model="queryStatus" @change="handleSearch">
            <option value="">全部状态</option>
            <option value="enabled">启用</option>
            <option value="disabled">停用</option>
          </select>
        </div>
        <div class="filter-actions">
          <button class="search-btn" @click="handleSearch">查询</button>
          <button class="reset-btn" @click="handleReset">重置</button>
        </div>
      </div>

      <!-- ========== 功能按钮行 ========== -->
      <div class="list-header">
        <h2 class="table-title">账号列表</h2>
        <div class="list-header-actions">
          <button class="add-btn" @click="openAddDialog">新增账号</button>
          <button class="import-btn" @click="handleImport">批量导入</button>
          <button class="export-btn" @click="handleExport">导出</button>
        </div>
      </div>

      <!-- ========== 表格 ========== -->
      <div class="table-wrap">
        <table class="user-table">
          <thead>
            <tr>
              <th>用户名</th>
              <th>姓名</th>
              <th>所属部门</th>
              <th>角色</th>
              <th>手机号</th>
              <th>邮箱</th>
              <th>状态</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredList" :key="row.id" class="user-row">
              <td class="cell-username">{{ row.username }}</td>
              <td>{{ row.name }}</td>
              <td>{{ row.dept }}</td>
              <td>
                <span class="role-tag" :class="roleClass(row.role)">{{ roleText(row.role) }}</span>
              </td>
              <td class="cell-mono">{{ row.phone }}</td>
              <td class="cell-email">{{ row.email }}</td>
              <td>
                <span class="status-tag" :class="row.status === 'enabled' ? 'is-on' : 'is-off'">
                  {{ row.status === 'enabled' ? '启用' : '停用' }}
                </span>
              </td>
              <td class="cell-time">{{ row.createTime }}</td>
              <td>
                <button class="op-btn is-edit" @click="openEditDialog(row)">编辑</button>
                <button class="op-btn is-reset" @click="openResetDialog(row)">重置密码</button>
                <button class="op-btn is-delete" @click="handleDelete(row)">删除</button>
              </td>
            </tr>
            <!-- 空数据提示 -->
            <tr v-if="filteredList.length === 0">
              <td colspan="9" class="empty-cell">暂无匹配的账号数据</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 新增 / 编辑账号弹窗（共用表单，淡入淡出） ========== -->
    <Transition name="modal-fade">
      <div v-if="formVisible" class="modal-mask" @click.self="formVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">{{ isEdit ? '编辑账号' : '新增账号' }}</h3>
            <button class="modal-close" title="关闭" @click="formVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <div class="form-row">
              <label class="form-label"><i class="req">*</i>用户名</label>
              <input
                class="form-input"
                v-model.trim="form.username"
                placeholder="登录用户名（必填）"
                :disabled="isEdit"
              />
            </div>
            <div class="form-row" v-if="!isEdit">
              <label class="form-label"><i class="req">*</i>初始密码</label>
              <input class="form-input" v-model.trim="form.password" placeholder="初始密码（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label"><i class="req">*</i>姓名</label>
              <input class="form-input" v-model.trim="form.name" placeholder="真实姓名（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label">所属部门</label>
              <select class="form-select" v-model="form.dept">
                <option value="">请选择部门</option>
                <option v-for="d in DEPT_LIST" :key="d" :value="d">{{ d }}</option>
              </select>
            </div>
            <div class="form-row">
              <label class="form-label">角色</label>
              <select class="form-select" v-model="form.role">
                <option value="user">普通用户</option>
                <option value="auditor">档案审核员</option>
                <option value="admin">管理员</option>
              </select>
            </div>
            <div class="form-row">
              <label class="form-label">手机号</label>
              <input class="form-input" v-model.trim="form.phone" maxlength="11" placeholder="11 位手机号" />
            </div>
            <div class="form-row">
              <label class="form-label">邮箱</label>
              <input class="form-input" v-model.trim="form.email" placeholder="如：user@yau.edu.cn" />
            </div>
            <div class="form-row">
              <label class="form-label">状态</label>
              <select class="form-select" v-model="form.status">
                <option value="enabled">启用</option>
                <option value="disabled">停用</option>
              </select>
            </div>
            <p v-if="formError" class="form-error">{{ formError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="formVisible = false">取消</button>
            <button class="modal-btn" @click="handleSaveForm">{{ isEdit ? '保存修改' : '确认新增' }}</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== 重置密码弹窗（二次确认） ========== -->
    <Transition name="modal-fade">
      <div v-if="resetVisible" class="modal-mask" @click.self="resetVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">重置密码</h3>
            <button class="modal-close" title="关闭" @click="resetVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <p class="confirm-text">
              确定将账号 <b class="is-highlight">{{ resetTarget && resetTarget.username }}</b>
              （{{ resetTarget && resetTarget.name }}）的密码重置为初始密码
              <b class="is-highlight">Yau@123456</b> 吗？
            </p>
            <p class="confirm-sub">重置后该用户首次登录需修改密码。</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="resetVisible = false">取消</button>
            <button class="modal-btn is-warn" @click="handleConfirmReset">确认重置</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== 删除二次确认弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="deleteVisible" class="modal-mask" @click.self="deleteVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">删除账号</h3>
            <button class="modal-close" title="关闭" @click="deleteVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <p class="confirm-text">
              确定删除账号 <b class="is-highlight">{{ deleteTarget && deleteTarget.username }}</b>
              （{{ deleteTarget && deleteTarget.name }}）吗？
            </p>
            <p class="confirm-sub is-danger">删除后不可恢复，请谨慎操作！</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="deleteVisible = false">取消</button>
            <button class="modal-btn is-danger" @click="handleConfirmDelete">确认删除</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 账号管理页逻辑（后端联调版）
 * - 列表/筛选：GET /api/user
 * - 新增/编辑：POST /api/user、PUT /api/user/:id
 * - 重置密码/删除：POST /api/user/:id/reset-password、DELETE /api/user/:id
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const DEPT_LIST = ['教务处', '学生处', '科研处', '人事处', '财务处', '基建处', '文学院', '计算机学院', '档案馆']

const ROLE_MAP = {
  admin: { text: '管理员', cls: 'is-admin' },
  teacher: { text: '教师', cls: 'is-auditor' },
  user: { text: '普通用户', cls: 'is-user' },
  auditor: { text: '档案审核员', cls: 'is-auditor' }
}
const roleText = (r) => (ROLE_MAP[r] ? ROLE_MAP[r].text : r)
const roleClass = (r) => (ROLE_MAP[r] ? ROLE_MAP[r].cls : 'is-user')

const userList = ref([])

const loadList = async () => {
  try {
    const params = { page: 1, size: 1000 }
    if (appliedUsername.value) params.username = appliedUsername.value
    if (appliedName.value) params.name = appliedName.value
    if (queryDept.value) params.dept = queryDept.value
    if (queryRole.value) params.role = queryRole.value
    if (queryStatus.value) params.status = queryStatus.value
    const data = await request.get('/user', { params })
    userList.value = (data.list || []).map((r) => ({ ...r, dept: r.department, name: r.realName || r.name }))
  } catch (e) {
    showToast(e.message || '加载账号列表失败', 'error')
  }
}
onMounted(loadList)

/* ---------- 搜索条件 ---------- */
const queryUsername = ref('')
const queryName = ref('')
const queryDept = ref('')
const queryRole = ref('')
const queryStatus = ref('')
const appliedUsername = ref('')
const appliedName = ref('')

const handleSearch = () => {
  appliedUsername.value = queryUsername.value
  appliedName.value = queryName.value
  loadList()
}

const handleReset = () => {
  queryUsername.value = ''
  queryName.value = ''
  queryDept.value = ''
  queryRole.value = ''
  queryStatus.value = ''
  appliedUsername.value = ''
  appliedName.value = ''
  loadList()
}

const filteredList = computed(() => userList.value)

/* ---------- 新增 / 编辑账号 ---------- */
const formVisible = ref(false)
const isEdit = ref(false)
const editId = ref(null)
const form = ref({ username: '', password: 'Yau@123456', name: '', dept: '', role: 'user', phone: '', email: '', status: 'enabled' })
const formError = ref('')

const openAddDialog = () => {
  isEdit.value = false
  editId.value = null
  form.value = { username: '', password: 'Yau@123456', name: '', dept: '', role: 'user', phone: '', email: '', status: 'enabled' }
  formError.value = ''
  formVisible.value = true
}

const openEditDialog = (row) => {
  isEdit.value = true
  editId.value = row.id
  form.value = {
    username: row.username,
    password: '',
    name: row.name,
    dept: row.dept,
    role: row.role,
    phone: row.phone,
    email: row.email,
    status: row.status
  }
  formError.value = ''
  formVisible.value = true
}

const validateForm = () => {
  if (!form.value.username) return '用户名不能为空'
  if (!form.value.name) return '姓名不能为空'
  if (!isEdit.value && !form.value.password) return '初始密码不能为空'
  if (form.value.phone && !/^1\d{10}$/.test(form.value.phone)) return '手机号格式不正确'
  if (form.value.email && !/^[\w.-]+@[\w-]+(\.[\w-]+)+$/.test(form.value.email)) return '邮箱格式不正确'
  return ''
}

const handleSaveForm = async () => {
  const err = validateForm()
  if (err) { formError.value = err; return }
  formError.value = ''
  try {
    const payload = {
      name: form.value.name,
      role: form.value.role,
      department: form.value.dept,
      phone: form.value.phone,
      email: form.value.email,
      status: form.value.status
    }
    if (isEdit.value) {
      await request.put(`/user/${editId.value}`, payload)
      showToast(`账号【${form.value.name}】修改成功`, 'success')
    } else {
      await request.post('/user', {
        username: form.value.username,
        password: form.value.password,
        ...payload
      })
      showToast(`账号【${form.value.username}】新增成功`, 'success')
    }
    formVisible.value = false
    await loadList()
  } catch (e) {
    formError.value = e.message || '保存失败'
  }
}

/* ---------- 重置密码 ---------- */
const resetVisible = ref(false)
const resetTarget = ref(null)

const openResetDialog = (row) => {
  resetTarget.value = row
  resetVisible.value = true
}

const handleConfirmReset = async () => {
  if (!resetTarget.value) return
  try {
    await request.post(`/user/${resetTarget.value.id}/reset-password`, { password: 'Yau@123456' })
    showToast(`账号【${resetTarget.value.username}】密码已重置为初始密码`, 'success')
  } catch (e) {
    showToast(e.message || '重置密码失败', 'error')
  }
  resetVisible.value = false
  resetTarget.value = null
}

/* ---------- 删除账号 ---------- */
const deleteVisible = ref(false)
const deleteTarget = ref(null)

const handleDelete = (row) => {
  if (row.username === 'admin') {
    showToast('内置管理员账号不允许删除', 'error')
    return
  }
  deleteTarget.value = row
  deleteVisible.value = true
}

const handleConfirmDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await request.delete(`/user/${deleteTarget.value.id}`)
    showToast(`账号【${deleteTarget.value.username}】已删除`, 'success')
    await loadList()
  } catch (e) {
    showToast(e.message || '删除失败', 'error')
  }
  deleteVisible.value = false
  deleteTarget.value = null
}

/* ---------- 批量导入 / 导出 ---------- */
const handleImport = () => {
  showToast('批量导入请通过后端接口批量处理，当前版本暂未开放', 'info')
}

const handleExport = () => {
  const header = ['用户名', '姓名', '部门', '角色', '手机号', '邮箱', '状态', '创建时间']
  const lines = filteredList.value.map((r) => [
    r.username, r.name, r.dept, roleText(r.role), r.phone, r.email,
    r.status === 'enabled' ? '启用' : '停用', r.createTime
  ].join(','))
  const blob = new Blob(['\ufeff' + [header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'accounts.csv'
  a.click()
  URL.revokeObjectURL(url)
  showToast(`已导出 ${filteredList.value.length} 条账号数据`, 'success')
}
</script>

<style scoped>
.system-user {
  max-width: 1080px;
}

/* ========== 搜索栏 ========== */
.filter-bar {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 14px 18px;
  padding-bottom: 14px;
  margin-bottom: 14px;
  border-bottom: 1px solid #eef3f8;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.filter-label {
  flex: none;
  font-size: 13px;
  color: #6e83a0;
  white-space: nowrap;
}

.filter-input {
  width: 170px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

.filter-input:focus {
  border-color: #5d87b5;
}

.filter-select {
  width: 140px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  cursor: pointer;
  transition: border-color 0.2s;
}

.filter-select:focus {
  border-color: #5d87b5;
}

.filter-actions {
  display: flex;
  gap: 10px;
}

.search-btn {
  padding: 8px 22px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.search-btn:hover {
  background: #6e94bd;
}

.reset-btn {
  padding: 8px 22px;
  font-size: 13px;
  color: #6e83a0;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.reset-btn:hover {
  color: #5d87b5;
  border-color: #5d87b5;
}

/* ========== 功能按钮行 ========== */
.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}

.table-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.list-header-actions {
  display: flex;
  gap: 10px;
}

/* 新增账号：蓝色实底 */
.add-btn {
  padding: 8px 18px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.add-btn:hover {
  background: #6e94bd;
}

/* 批量导入 / 导出：白底描边 */
.import-btn,
.export-btn {
  padding: 8px 18px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.import-btn:hover,
.export-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.user-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.user-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.user-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.user-table tr:last-child td {
  border-bottom: none;
}

.user-row {
  transition: background-color 0.15s;
}

.user-row:hover {
  background: #f7fafd;
}

/* 用户名列：主色 */
.cell-username {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

/* 手机号 / 邮箱列 */
.cell-mono {
  font-family: Consolas, Menlo, monospace;
  white-space: nowrap;
}

.cell-email {
  color: #6e83a0;
  white-space: nowrap;
}

/* 创建时间列：弱化灰 */
.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

/* 角色标签：胶囊 */
.role-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.role-tag.is-admin {
  color: #3f6a99;
  background: #eaf1f8;
}

.role-tag.is-user {
  color: #8496a9;
  background: #f1f4f8;
}

.role-tag.is-auditor {
  color: #c99a4b;
  background: #faf3e6;
}

/* 状态标签：启用绿 / 停用灰 */
.status-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.status-tag.is-on {
  color: #4d8a6d;
  background: #e8f4ec;
}

.status-tag.is-off {
  color: #a6b4c4;
  background: #f1f4f8;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
}

/* ========== 操作按钮 ========== */
.op-btn {
  padding: 4px 10px;
  font-size: 12px;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  margin-right: 6px;
}

.op-btn:last-child {
  margin-right: 0;
}

/* 编辑：描边蓝 */
.op-btn.is-edit {
  color: #5d87b5;
}

.op-btn.is-edit:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 重置密码：描边琥珀 */
.op-btn.is-reset {
  color: #c99a4b;
  border-color: #ecdcc0;
}

.op-btn.is-reset:hover {
  color: #fff;
  background: #c99a4b;
  border-color: #c99a4b;
}

/* 删除：描边红 */
.op-btn.is-delete {
  color: #d66a6a;
  border-color: #f0d3d3;
}

.op-btn.is-delete:hover {
  color: #fff;
  background: #d66a6a;
  border-color: #d66a6a;
}

/* ========== 弹窗（与系统弹窗风格统一） ========== */
.modal-mask {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(43, 74, 111, 0.4);
  z-index: 1000;
}

.modal-box {
  width: 460px;
  max-width: 92vw;
  max-height: 88vh;
  overflow-y: auto;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid #eef3f8;
}

.modal-title {
  margin: 0;
  font-size: 15px;
  color: #2b4a6f;
}

.modal-close {
  padding: 0;
  font-size: 14px;
  color: #a6b4c4;
  background: none;
  border: none;
  cursor: pointer;
}

.modal-close:hover {
  color: #5d87b5;
}

.modal-body {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 表单行 */
.form-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.form-label {
  flex: none;
  width: 76px;
  font-size: 13px;
  color: #6e83a0;
  text-align: right;
}

/* 必填星号 */
.form-label .req {
  color: #d66a6a;
  font-style: normal;
  margin-right: 2px;
}

.form-input {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

.form-input:disabled {
  color: #a6b4c4;
  background: #f7fafd;
  cursor: not-allowed;
}

.form-input:focus {
  border-color: #5d87b5;
}

.form-select {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  cursor: pointer;
  transition: border-color 0.2s;
}

.form-select:focus {
  border-color: #5d87b5;
}

.form-error {
  margin: 0;
  font-size: 12px;
  color: #d66a6a;
}

/* 二次确认文案 */
.confirm-text {
  margin: 0;
  font-size: 13px;
  color: #2c3e50;
  line-height: 1.7;
}

.confirm-sub {
  margin: 0;
  font-size: 12px;
  color: #8496a9;
}

.confirm-sub.is-danger {
  color: #d66a6a;
}

.is-highlight {
  color: #3f6a99;
  font-weight: 600;
}

/* 底部按钮 */
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid #eef3f8;
}

.modal-btn {
  padding: 8px 20px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: 1px solid #5d87b5;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.modal-btn:hover {
  background: #6e94bd;
  border-color: #6e94bd;
}

.modal-btn.is-plain {
  color: #5d87b5;
  background: #fff;
  border-color: #cfdce9;
}

.modal-btn.is-plain:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 重置密码确认：琥珀色 */
.modal-btn.is-warn {
  background: #c99a4b;
  border-color: #c99a4b;
}

.modal-btn.is-warn:hover {
  background: #d4ab63;
  border-color: #d4ab63;
}

/* 删除确认：低饱和红 */
.modal-btn.is-danger {
  background: #d66a6a;
  border-color: #d66a6a;
}

.modal-btn.is-danger:hover {
  background: #e07d7d;
  border-color: #e07d7d;
}

/* 弹窗淡入淡出过渡 */
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
