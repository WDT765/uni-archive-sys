<template>
  <!--
    FileOrganize.vue：档案编目管理 → 案卷整理（后端联调版）
    - 顶部搜索区：案卷名称 / 案卷编号输入框 + 查询 / 重置按钮（回车可触发查询）
    - 操作按钮：新建案卷（弹窗表单，新增/编辑共用）
    - 表格字段：案卷编号 / 案卷名称 / 文件数量 / 所属分类 / 所属部门 / 创建人 / 创建时间 / 操作
    - 操作列：管理文件（弹窗展示卷内文件清单）、编辑（回填保存）、删除（二次确认）
    - 数据来自 /api/system/volumes 与 /api/system/volumes/:id/files
    - 样式与系统其他页面（表格灰底表头 / 行 hover / 白卡片圆角 / #5d87b5 主色）统一
  -->
  <div class="file-organize">
    <!-- ========== 案卷列表卡片 ========== -->
    <div class="table-card">
      <!-- 顶部搜索区 -->
      <div class="search-bar">
        <div class="search-item">
          <label class="search-label">案卷名称</label>
          <input
            class="search-input"
            v-model.trim="queryName"
            type="text"
            placeholder="请输入案卷名称"
            @keyup.enter="handleSearch"
          />
        </div>
        <div class="search-item">
          <label class="search-label">案卷编号</label>
          <input
            class="search-input"
            v-model.trim="queryNo"
            type="text"
            placeholder="请输入案卷编号"
            @keyup.enter="handleSearch"
          />
        </div>
        <div class="search-actions">
          <button class="search-btn" @click="handleSearch">查询</button>
          <button class="reset-btn" @click="handleReset">重置</button>
        </div>
      </div>

      <!-- 操作按钮行：标题 + 新建档卷 -->
      <div class="list-header">
        <h2 class="table-title">案卷列表</h2>
        <button class="add-btn" @click="openAddDialog">新建案卷</button>
      </div>

      <!-- 表格 -->
      <div class="table-wrap">
        <table class="volume-table">
          <thead>
            <tr>
              <th>案卷编号</th>
              <th>案卷名称</th>
              <th>文件数量</th>
              <th>所属分类</th>
              <th>所属部门</th>
              <th>创建人</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredList" :key="row.no" class="volume-row">
              <td class="cell-no">{{ row.no }}</td>
              <td class="cell-ellipsis" :title="row.name">{{ row.name }}</td>
              <td>
                <span class="file-count-tag">{{ row.fileCount }} 份</span>
              </td>
              <td>
                <span class="type-tag">{{ row.category }}</span>
              </td>
              <td>{{ row.department }}</td>
              <td>{{ row.creator }}</td>
              <td class="cell-time">{{ row.createTime }}</td>
              <td>
                <button class="op-btn is-manage" @click="openFilesDialog(row)">管理文件</button>
                <button class="op-btn is-edit" @click="openEditDialog(row)">编辑</button>
                <button class="op-btn is-delete" @click="handleDelete(row)">删除</button>
              </td>
            </tr>
            <!-- 空数据提示 -->
            <tr v-if="filteredList.length === 0">
              <td colspan="8" class="empty-cell">暂无匹配的案卷数据</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 新建 / 编辑案卷弹窗（淡入淡出） ========== -->
    <Transition name="modal-fade">
      <div v-if="formVisible" class="modal-mask" @click.self="closeFormDialog">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">{{ isEditing ? '编辑案卷' : '新建案卷' }}</h3>
            <button class="modal-close" title="关闭" @click="closeFormDialog">✕</button>
          </div>
          <div class="modal-body">
            <div class="form-row">
              <label class="form-label">案卷编号</label>
              <input class="form-input" v-model.trim="form.no" placeholder="如：AJ-2026-001（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label">案卷名称</label>
              <input class="form-input" v-model.trim="form.name" placeholder="请输入案卷名称（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label">所属分类</label>
              <select class="form-input" v-model="form.category">
                <option value="">请选择分类</option>
                <option v-for="c in categoryOptions" :key="c" :value="c">{{ c }}</option>
              </select>
            </div>
            <div class="form-row">
              <label class="form-label">所属部门</label>
              <select class="form-input" v-model="form.department">
                <option value="">请选择部门</option>
                <option v-for="d in departmentOptions" :key="d" :value="d">{{ d }}</option>
              </select>
            </div>
            <!-- 校验错误提示 -->
            <p v-if="formError" class="form-error">{{ formError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="closeFormDialog">取消</button>
            <button class="modal-btn" @click="handleSave">{{ isEditing ? '保存修改' : '确认新建' }}</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== 管理文件弹窗（展示案卷内文件清单） ========== -->
    <Transition name="modal-fade">
      <div v-if="filesVisible" class="modal-mask" @click.self="filesVisible = false">
        <div class="modal-box files-box">
          <div class="modal-header">
            <h3 class="modal-title">文件管理 — {{ currentVolume ? currentVolume.name : '' }}</h3>
            <button class="modal-close" title="关闭" @click="filesVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <table class="files-table">
              <thead>
                <tr>
                  <th>序号</th>
                  <th>文件名称</th>
                  <th>归档日期</th>
                  <th>页数</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(f, idx) in currentFiles" :key="idx">
                  <td>{{ idx + 1 }}</td>
                  <td class="cell-ellipsis" :title="f.title">{{ f.title }}</td>
                  <td>{{ f.date }}</td>
                  <td>{{ f.pages }}</td>
                </tr>
                <tr v-if="currentFiles.length === 0">
                  <td colspan="4" class="empty-cell">该案卷暂无文件</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="filesVisible = false">关闭</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== 删除二次确认弹窗（淡入淡出） ========== -->
    <Transition name="modal-fade">
      <div v-if="confirmVisible" class="modal-mask" @click.self="cancelConfirm">
        <div class="modal-box confirm-box">
          <div class="modal-header">
            <h3 class="modal-title">删除确认</h3>
            <button class="modal-close" title="关闭" @click="cancelConfirm">✕</button>
          </div>
          <div class="modal-body">
            <p class="confirm-text">{{ confirmText }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="cancelConfirm">取消</button>
            <button class="modal-btn is-danger" @click="doDelete">确认删除</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 案卷整理页逻辑（后端联调版）
 * - 案卷：GET/POST/PUT/DELETE /api/system/volumes
 * - 卷内文件：GET /api/system/volumes/:id/files
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const categoryOptions = ['教学类', '行政类', '党群类', '科研类', '基建类']
const departmentOptions = ['计算机学院', '外国语学院', '经济管理学院', '教务处', '学生工作处', '档案馆']

const volumeList = ref([])
const queryName = ref('')
const queryNo = ref('')
const appliedName = ref('')
const appliedNo = ref('')

const loadList = async () => {
  try {
    const params = {}
    if (appliedName.value) params.name = appliedName.value
    if (appliedNo.value) params.no = appliedNo.value
    const data = await request.get('/system/volumes', { params })
    volumeList.value = data.list || []
  } catch (e) {
    showToast(e.message || '加载案卷失败', 'error')
  }
}
onMounted(loadList)

const handleSearch = () => {
  appliedName.value = queryName.value
  appliedNo.value = queryNo.value
  loadList()
}

const handleReset = () => {
  queryName.value = ''
  queryNo.value = ''
  appliedName.value = ''
  appliedNo.value = ''
  loadList()
}

const filteredList = computed(() => volumeList.value)

/* ---------- 新建 / 编辑案卷 ---------- */
const formVisible = ref(false)
const isEditing = ref(false)
const editingId = ref(null)
const form = ref({ no: '', name: '', category: '', department: '' })
const formError = ref('')

const openAddDialog = () => {
  isEditing.value = false
  editingId.value = null
  form.value = {
    no: `AJ-${new Date().getFullYear()}-${Date.now().toString().slice(-3)}`,
    name: '', category: '', department: ''
  }
  formError.value = ''
  formVisible.value = true
}

const openEditDialog = (row) => {
  isEditing.value = true
  editingId.value = row.id
  form.value = { no: row.no, name: row.name, category: row.category, department: row.department }
  formError.value = ''
  formVisible.value = true
}

const closeFormDialog = () => { formVisible.value = false }

const validateForm = () => {
  if (!form.value.no) { formError.value = '案卷编号不能为空'; return false }
  if (!form.value.name) { formError.value = '案卷名称不能为空'; return false }
  formError.value = ''
  return true
}

const handleSave = async () => {
  if (!validateForm()) return
  try {
    if (isEditing.value) {
      await request.put(`/system/volumes/${editingId.value}`, form.value)
      showToast('案卷已保存', 'success')
    } else {
      await request.post('/system/volumes', { ...form.value, creator: 'admin' })
      showToast('案卷新建成功', 'success')
    }
    formVisible.value = false
    await loadList()
  } catch (e) {
    formError.value = e.message || '保存失败'
  }
}

/* ---------- 管理卷内文件 ---------- */
const filesVisible = ref(false)
const currentVolume = ref(null)
const currentFiles = ref([])

const openFilesDialog = async (row) => {
  currentVolume.value = row
  currentFiles.value = []
  filesVisible.value = true
  try {
    const data = await request.get(`/system/volumes/${row.id}/files`)
    currentFiles.value = data.list || []
  } catch (e) {
    showToast(e.message || '加载案卷文件失败', 'error')
  }
}

/* ---------- 删除 ---------- */
const confirmVisible = ref(false)
const confirmText = ref('')
let deleteTarget = null

const handleDelete = (row) => {
  deleteTarget = row
  confirmText.value = `确定删除案卷【${row.name}】（编号：${row.no}）吗？案卷内 ${row.fileCount} 份文件将一并删除。`
  confirmVisible.value = true
}

const cancelConfirm = () => {
  confirmVisible.value = false
  deleteTarget = null
}

const doDelete = async () => {
  if (!deleteTarget) return
  try {
    await request.delete(`/system/volumes/${deleteTarget.id}`)
    showToast('案卷已删除', 'success')
    await loadList()
  } catch (e) {
    showToast(e.message || '删除失败', 'error')
  }
  confirmVisible.value = false
  deleteTarget = null
}
</script>

<style scoped>
.file-organize {
  max-width: 1080px;
}

/* ========== 顶部搜索区 ========== */
.search-bar {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 14px 18px;
  padding-bottom: 14px;
  margin-bottom: 14px;
  border-bottom: 1px solid #eef3f8;
}

.search-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-label {
  font-size: 13px;
  color: #6e83a0;
  white-space: nowrap;
}

.search-input {
  width: 200px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

.search-input:focus {
  border-color: #5d87b5;
}

.search-actions {
  display: flex;
  gap: 10px;
}

/* 查询按钮：主色实底 */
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

/* 重置按钮：白底描边 */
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

/* ========== 列表头：标题 + 新建档卷 ========== */
.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.list-header .table-title {
  margin: 0;
  font-size: 15px;
}

.add-btn {
  padding: 9px 18px;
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

.volume-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

/* 表头：灰色背景 */
.volume-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.volume-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.volume-table tr:last-child td {
  border-bottom: none;
}

/* 行 hover 高亮 */
.volume-row {
  transition: background-color 0.15s;
}

.volume-row:hover {
  background: #f7fafd;
}

/* 案卷编号列：主色 */
.cell-no {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

/* 时间列：弱化灰 */
.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

/* 文件数量标签 */
.file-count-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  color: #c99a4b;
  background: #fbf5e3;
  border-radius: 10px;
  white-space: nowrap;
}

/* 所属分类标签：浅蓝胶囊 */
.type-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #eaf1f8;
  border-radius: 10px;
  white-space: nowrap;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
}

/* ========== 操作按钮（与系统其他页面同款） ========== */
.op-btn {
  padding: 4px 12px;
  margin-right: 6px;
  font-size: 12px;
  color: #fff;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s;
  white-space: nowrap;
}

/* 管理文件：低饱和蓝 */
.op-btn.is-manage {
  background: #5d87b5;
}

.op-btn.is-manage:hover {
  background: #6e94bd;
}

/* 编辑：低饱和橙 */
.op-btn.is-edit {
  background: #c99a4b;
}

.op-btn.is-edit:hover {
  background: #d4a95c;
}

/* 删除：低饱和红 */
.op-btn.is-delete {
  background: #d66a6a;
}

.op-btn.is-delete:hover {
  background: #e07d7d;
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
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25);
}

/* 文件管理弹窗更宽 */
.files-box {
  width: 560px;
}

.confirm-box {
  width: 380px;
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
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
  width: 72px;
  font-size: 13px;
  color: #6e83a0;
  text-align: right;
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

.form-error {
  margin: 0;
  font-size: 12px;
  color: #d66a6a;
}

.confirm-text {
  margin: 0;
  font-size: 13px;
  color: #2c3e50;
  line-height: 1.6;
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

/* 文件清单内嵌表格 */
.files-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.files-table th {
  padding: 8px 10px;
  text-align: left;
  font-weight: 500;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
}

.files-table td {
  padding: 8px 10px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.files-table tr:last-child td {
  border-bottom: none;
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
