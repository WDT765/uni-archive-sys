<template>
  <!--
    SystemRole.vue：系统管理 → 角色管理（后端联调版）
    - 布局：左侧角色列表（表格）+ 右侧权限树面板（未选角色时显示提示）
    - 顶部【新增角色】按钮；操作列：编辑（弹窗回填）/ 删除（二次确认，超级管理员不可删）
    - 权限树：父子级联勾选，保存时写入 /api/system/roles
    - 角色数据来自 sys_role 表
  -->
  <div class="system-role">
    <!-- ========== 左侧：角色列表 ========== -->
    <div class="table-card role-card">
      <div class="role-head">
        <h2 class="table-title">角色列表</h2>
        <button class="add-btn" @click="openAddDialog">新增角色</button>
      </div>

      <div class="table-wrap">
        <table class="role-table">
          <thead>
            <tr>
              <th>角色名称</th>
              <th>角色编码</th>
              <th>角色描述</th>
              <th>用户数</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in roleList"
              :key="row.id"
              class="role-row"
              :class="{ 'is-active': selectedId === row.id }"
              @click="selectRole(row)"
            >
              <td class="cell-name">{{ row.name }}</td>
              <td class="cell-code">{{ row.code }}</td>
              <td class="cell-desc" :title="row.desc">{{ row.desc }}</td>
              <td>{{ row.userCount }}</td>
              <td>
                <span class="status-tag" :class="row.enabled ? 'is-on' : 'is-off'">
                  {{ row.enabled ? '启用' : '停用' }}
                </span>
              </td>
              <td>
                <button class="op-btn is-edit" @click.stop="openEditDialog(row)">编辑</button>
                <button class="op-btn is-delete" @click.stop="handleDelete(row)">删除</button>
              </td>
            </tr>
            <tr v-if="roleList.length === 0">
              <td colspan="6" class="empty-cell">暂无角色数据</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 右侧：权限树面板 ========== -->
    <div class="table-card perm-card">
      <!-- 未选择角色：占位提示 -->
      <div v-if="!selectedRole" class="perm-empty">
        <span class="perm-empty-icon">
          <svg viewBox="0 0 24 24" width="40" height="40"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 9.5C8 19.3 5 15.5 5 11V6l7-3z" fill="none" stroke="#c3d2e2" stroke-width="1.8"/><path d="M9.5 11.5l2 2 3.5-3.5" fill="none" stroke="#c3d2e2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </span>
        <p class="perm-empty-text">请选择角色</p>
        <p class="perm-empty-sub">点击左侧角色查看并配置其功能权限</p>
      </div>

      <!-- 已选择角色：权限树 -->
      <template v-else>
        <div class="perm-head">
          <div class="perm-head-left">
            <h2 class="table-title">{{ selectedRole.name }} · 权限配置</h2>
            <span class="perm-sub">已选 {{ checkedCount }} / {{ allLeafCount }} 项权限</span>
          </div>
          <button class="save-btn" @click="handleSavePerm">保存权限</button>
        </div>

        <div class="perm-tree">
          <template v-for="node in permTree" :key="node.key">
            <!-- 一级模块 -->
            <div class="tree-row is-root">
              <input
                type="checkbox"
                class="tree-check"
                :checked="isAllChecked(node)"
                :indeterminate.prop="isHalfChecked(node)"
                @change="toggleNode(node, $event.target.checked)"
              />
              <span class="tree-name">{{ node.title }}</span>
            </div>
            <!-- 二级功能 -->
            <div v-for="child in node.children" :key="child.key" class="tree-row is-child">
              <input
                type="checkbox"
                class="tree-check"
                :checked="checkedKeys.includes(child.key)"
                @change="toggleLeaf(child, $event.target.checked)"
              />
              <span class="tree-name">{{ child.title }}</span>
            </div>
          </template>
        </div>
      </template>
    </div>

    <!-- ========== 新增 / 编辑角色弹窗（共用表单） ========== -->
    <Transition name="modal-fade">
      <div v-if="formVisible" class="modal-mask" @click.self="formVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">{{ isEdit ? '编辑角色' : '新增角色' }}</h3>
            <button class="modal-close" title="关闭" @click="formVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <div class="form-row">
              <label class="form-label"><i class="req">*</i>角色名称</label>
              <input class="form-input" v-model.trim="form.name" placeholder="如：档案管理员（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label"><i class="req">*</i>角色编码</label>
              <input class="form-input" v-model.trim="form.code" placeholder="如：ROLE_ARCHIVE（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label">角色描述</label>
              <input class="form-input" v-model.trim="form.desc" placeholder="选填" />
            </div>
            <div class="form-row">
              <label class="form-label">状态</label>
              <select class="form-select" v-model="form.enabled">
                <option :value="true">启用</option>
                <option :value="false">停用</option>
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

    <!-- ========== 删除二次确认弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="deleteVisible" class="modal-mask" @click.self="deleteVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">删除角色</h3>
            <button class="modal-close" title="关闭" @click="deleteVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <p class="confirm-text">
              确定删除角色 <b class="is-highlight">{{ deleteTarget && deleteTarget.name }}</b>
              （{{ deleteTarget && deleteTarget.code }}）吗？
            </p>
            <p class="confirm-sub is-danger">删除后不可恢复，该角色下 {{ deleteTarget && deleteTarget.userCount }} 个用户将失去对应权限，请谨慎操作！</p>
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
 * 角色管理页逻辑（后端联调版）
 * - 列表/新增/编辑/删除：/api/system/roles
 * - 权限配置：PUT /api/system/roles/:id（permKeys JSON 入库）
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const roleList = ref([])
const selectedId = ref(null)
const checkedKeys = ref([])

const permTree = [
  { key: 'm-home', title: '首页与档案管理', children: [
    { key: 'dashboard', title: '首页仪表盘' }, { key: 'archive', title: '档案管理' },
    { key: 'category', title: '档案编目管理' }, { key: 'recycle', title: '档案回收站' }
  ] },
  { key: 'm-query', title: '档案查询利用', children: [
    { key: 'query', title: '档案查询' }, { key: 'borrow', title: '借阅管理' }
  ] },
  { key: 'm-warehouse', title: '库房管理', children: [
    { key: 'warehouse', title: '库房信息' }, { key: 'stock', title: '入库出库' },
    { key: 'check', title: '库存盘点' }, { key: 'destroy', title: '档案销毁管理' }
  ] },
  { key: 'm-stat', title: '统计分析', children: [{ key: 'statistics', title: '统计分析报表' }] },
  { key: 'm-system', title: '系统管理', children: [
    { key: 'system', title: '系统管理模块' }, { key: 'account', title: '账号管理' },
    { key: 'role', title: '角色管理' }, { key: 'config', title: '系统配置' },
    { key: 'dict', title: '字典管理' }, { key: 'backup', title: '数据备份恢复' }
  ] }
]

const allLeafKeys = permTree.flatMap((n) => n.children.map((c) => c.key))
const allLeafCount = allLeafKeys.length

const loadList = async () => {
  try {
    const data = await request.get('/system/roles')
    roleList.value = data.list || []
    if (selectedId.value === null && roleList.value.length) selectRole(roleList.value[0])
  } catch (e) {
    showToast(e.message || '加载角色失败', 'error')
  }
}
onMounted(loadList)

const selectedRole = computed(() => roleList.value.find((r) => r.id === selectedId.value) || null)
const checkedCount = computed(() => allLeafKeys.filter((k) => checkedKeys.value.includes(k)).length)

const selectRole = (row) => {
  selectedId.value = row.id
  checkedKeys.value = Array.isArray(row.permKeys) ? [...row.permKeys] : []
}

const isAllChecked = (node) => node.children.every((c) => checkedKeys.value.includes(c.key))
const isHalfChecked = (node) => {
  const n = node.children.filter((c) => checkedKeys.value.includes(c.key)).length
  return n > 0 && n < node.children.length
}
const toggleNode = (node, checked) => {
  const set = new Set(checkedKeys.value)
  node.children.forEach((c) => { checked ? set.add(c.key) : set.delete(c.key) })
  checkedKeys.value = [...set]
}
const toggleLeaf = (leaf, checked) => {
  const set = new Set(checkedKeys.value)
  checked ? set.add(leaf.key) : set.delete(leaf.key)
  checkedKeys.value = [...set]
}

const handleSavePerm = async () => {
  const role = selectedRole.value
  if (!role) return
  try {
    await request.put(`/system/roles/${role.id}`, { ...role, permKeys: [...checkedKeys.value] })
    await loadList()
    const updated = roleList.value.find((r) => r.id === role.id)
    if (updated) selectRole(updated)
    showToast(`角色【${role.name}】权限配置已保存`, 'success')
  } catch (e) {
    showToast(e.message || '保存权限失败', 'error')
  }
}

/* ---------- 新增 / 编辑角色 ---------- */
const formVisible = ref(false)
const isEdit = ref(false)
const editId = ref(null)
const form = ref({ name: '', code: '', desc: '', enabled: true })
const formError = ref('')

const openAddDialog = () => {
  isEdit.value = false
  editId.value = null
  form.value = { name: '', code: '', desc: '', enabled: true }
  formError.value = ''
  formVisible.value = true
}

const openEditDialog = (row) => {
  isEdit.value = true
  editId.value = row.id
  form.value = { name: row.name, code: row.code, desc: row.desc, enabled: row.enabled }
  formError.value = ''
  formVisible.value = true
}

const validateForm = () => {
  if (!form.value.name) return '角色名称不能为空'
  if (!form.value.code) return '角色编码不能为空'
  if (roleList.value.some((r) => r.code === form.value.code && r.id !== editId.value)) return '角色编码已存在'
  return ''
}

const handleSaveForm = async () => {
  const err = validateForm()
  if (err) { formError.value = err; return }
  formError.value = ''
  try {
    const payload = { ...form.value }
    if (isEdit.value) {
      await request.put(`/system/roles/${editId.value}`, payload)
      showToast(`角色【${form.value.name}】修改成功`, 'success')
    } else {
      await request.post('/system/roles', { ...payload, permKeys: [] })
      showToast(`角色【${form.value.name}】新增成功`, 'success')
    }
    formVisible.value = false
    await loadList()
  } catch (e) {
    formError.value = e.message || '保存失败'
  }
}

/* ---------- 删除角色 ---------- */
const deleteVisible = ref(false)
const deleteTarget = ref(null)

const handleDelete = (row) => {
  if (row.code === 'ROLE_SUPER') {
    showToast('超级管理员角色不允许删除', 'error')
    return
  }
  deleteTarget.value = row
  deleteVisible.value = true
}

const handleConfirmDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await request.delete(`/system/roles/${deleteTarget.value.id}`)
    if (selectedId.value === deleteTarget.value.id) {
      selectedId.value = null
      checkedKeys.value = []
    }
    showToast(`角色【${deleteTarget.value.name}】已删除`, 'success')
    await loadList()
  } catch (e) {
    showToast(e.message || '删除失败', 'error')
  }
  deleteVisible.value = false
  deleteTarget.value = null
}
</script>

<style scoped>
.system-role {
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: 16px;
  align-items: start;
  max-width: 1080px;
}

/* ========== 左侧：角色列表卡片 ========== */
.role-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.table-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

/* 新增角色按钮：蓝色实底 */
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

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.role-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.role-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.role-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.role-table tr:last-child td {
  border-bottom: none;
}

/* 行 hover / 选中态 */
.role-row {
  cursor: pointer;
  transition: background-color 0.15s;
}

.role-row:hover {
  background: #f7fafd;
}

.role-row.is-active {
  background: #eaf1f8;
}

/* 角色名称列：主色 */
.cell-name {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

/* 角色编码列：等宽字体 */
.cell-code {
  font-family: Consolas, Menlo, monospace;
  color: #8496a9;
  white-space: nowrap;
}

/* 描述列：溢出省略 */
.cell-desc {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #6e83a0;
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

.op-btn.is-edit {
  color: #5d87b5;
}

.op-btn.is-edit:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.op-btn.is-delete {
  color: #d66a6a;
  border-color: #f0d3d3;
}

.op-btn.is-delete:hover {
  color: #fff;
  background: #d66a6a;
  border-color: #d66a6a;
}

/* ========== 右侧：权限树面板 ========== */
.perm-card {
  padding: 18px 20px;
  min-height: 420px;
}

/* 未选择角色：占位提示 */
.perm-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 90px 20px;
  text-align: center;
}

.perm-empty-icon {
  display: flex;
  margin-bottom: 4px;
}

.perm-empty-text {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.perm-empty-sub {
  margin: 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* 权限面板头 */
.perm-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}

.perm-head-left {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.perm-sub {
  font-size: 12px;
  color: #8496a9;
}

/* 保存权限按钮：蓝色实底 */
.save-btn {
  padding: 7px 18px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.save-btn:hover {
  background: #6e94bd;
}

/* 权限树 */
.perm-tree {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px;
  background: #f7fafd;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.tree-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 6px;
  transition: background-color 0.15s;
}

.tree-row:hover {
  background: #eaf1f8;
}

/* 一级模块加粗；二级缩进 */
.tree-row.is-root {
  margin-top: 6px;
}

.tree-row.is-root:first-child {
  margin-top: 0;
}

.tree-row.is-root .tree-name {
  font-weight: 600;
  color: #2b4a6f;
}

.tree-row.is-child {
  padding-left: 32px;
}

.tree-check {
  flex: none;
  width: 15px;
  height: 15px;
  accent-color: #5d87b5;
  cursor: pointer;
}

.tree-name {
  font-size: 13px;
  color: #2c3e50;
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
  width: 440px;
  max-width: 92vw;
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

/* 响应式：窄屏单列堆叠 */
@media (max-width: 900px) {
  .system-role {
    grid-template-columns: 1fr;
  }
}
</style>
