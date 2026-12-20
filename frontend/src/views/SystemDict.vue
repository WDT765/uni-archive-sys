<template>
  <!--
    SystemDict.vue：系统管理 → 字典管理（后端联调版）
    - 布局：左侧字典类型列表（6 类）+ 右侧字典项表格（随类型切换）
    - 顶部按钮：新增字典项（弹窗）/ 刷新缓存（重新加载后端数据）
    - 表格字段：显示名称/字典值/编码/排序/状态/说明；操作列：编辑/删除（二次确认）
    - 数据来自 /api/system/dict
  -->
  <div class="system-dict">
    <!-- ========== 左侧：字典类型列表 ========== -->
    <div class="table-card type-card">
      <div class="type-head">
        <h2 class="table-title">字典类型</h2>
      </div>
      <div class="type-list">
        <div
          v-for="t in DICT_TYPES"
          :key="t.code"
          class="type-item"
          :class="{ 'is-active': activeType === t.code }"
          @click="switchType(t.code)"
        >
          <span class="type-icon">
            <svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4z" fill="currentColor" opacity="0.85"/><path d="M9 9h6M9 13h6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>
          </span>
          <span class="type-name">{{ t.name }}</span>
          <span class="type-count">{{ typeItemCount(t.code) }}</span>
        </div>
      </div>
    </div>

    <!-- ========== 右侧：字典项表格 ========== -->
    <div class="table-card item-card">
      <!-- 顶部：当前类型标题 + 功能按钮 -->
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">{{ activeTypeName }} · 字典项</h2>
          <span class="result-tip">共 {{ currentItems.length }} 项</span>
        </div>
        <div class="list-header-actions">
          <button class="add-btn" @click="openAddDialog">新增字典项</button>
          <button class="refresh-btn" @click="handleRefreshCache">刷新缓存</button>
        </div>
      </div>

      <!-- 字典项表格 -->
      <div class="table-wrap">
        <table class="dict-table">
          <thead>
            <tr>
              <th>显示名称</th>
              <th>字典值</th>
              <th>编码</th>
              <th>排序</th>
              <th>状态</th>
              <th>说明</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in sortedItems" :key="row.id" class="dict-row">
              <td class="cell-name">{{ row.label }}</td>
              <td class="cell-mono">{{ row.value }}</td>
              <td class="cell-code">{{ row.code }}</td>
              <td>{{ row.sort }}</td>
              <td>
                <span class="status-tag" :class="row.enabled ? 'is-on' : 'is-off'">
                  {{ row.enabled ? '启用' : '停用' }}
                </span>
              </td>
              <td class="cell-desc" :title="row.remark">{{ row.remark || '—' }}</td>
              <td>
                <button class="op-btn is-edit" @click="openEditDialog(row)">编辑</button>
                <button class="op-btn is-delete" @click="handleDelete(row)">删除</button>
              </td>
            </tr>
            <!-- 空数据提示 -->
            <tr v-if="currentItems.length === 0">
              <td colspan="7" class="empty-cell">该字典类型下暂无字典项</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 新增 / 编辑字典项弹窗（共用表单） ========== -->
    <Transition name="modal-fade">
      <div v-if="formVisible" class="modal-mask" @click.self="formVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">{{ isEdit ? '编辑字典项' : '新增字典项' }}</h3>
            <button class="modal-close" title="关闭" @click="formVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <div class="form-row">
              <label class="form-label">字典类型</label>
              <input class="form-input" :value="activeTypeName" disabled />
            </div>
            <div class="form-row">
              <label class="form-label"><i class="req">*</i>显示名称</label>
              <input class="form-input" v-model.trim="form.label" placeholder="如：机密（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label"><i class="req">*</i>字典值</label>
              <input class="form-input" v-model.trim="form.value" placeholder="如：3（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label"><i class="req">*</i>编码</label>
              <input class="form-input" v-model.trim="form.code" placeholder="如：SECRET_TOP（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label">排序</label>
              <input class="form-input is-sort" v-model.number="form.sort" type="number" min="0" placeholder="数字越小越靠前" />
            </div>
            <div class="form-row">
              <label class="form-label">状态</label>
              <select class="form-select" v-model="form.enabled">
                <option :value="true">启用</option>
                <option :value="false">停用</option>
              </select>
            </div>
            <div class="form-row is-top">
              <label class="form-label">说明</label>
              <textarea class="form-textarea" v-model.trim="form.remark" rows="3" placeholder="选填"></textarea>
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
            <h3 class="modal-title">删除字典项</h3>
            <button class="modal-close" title="关闭" @click="deleteVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <p class="confirm-text">
              确定删除字典项 <b class="is-highlight">{{ deleteTarget && deleteTarget.label }}</b>
              （{{ deleteTarget && deleteTarget.code }}）吗？
            </p>
            <p class="confirm-sub is-danger">删除后引用该字典项的业务数据将无法正常显示，请谨慎操作！</p>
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
 * 字典管理页逻辑（后端联调版）
 * - 列表：GET /api/system/dict
 * - 新增/编辑/删除：POST/PUT/DELETE /api/system/dict
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const DICT_TYPES = [
  { code: 'secret', name: '档案密级' },
  { code: 'retention', name: '保管期限' },
  { code: 'archive_status', name: '档案状态' },
  { code: 'approve_status', name: '审批状态' },
  { code: 'archive_type', name: '档案类型' },
  { code: 'borrow_purpose', name: '借阅用途' }
]

const activeType = ref('secret')
const activeTypeName = computed(
  () => (DICT_TYPES.find((t) => t.code === activeType.value) || {}).name || ''
)
const dictData = ref({})

const loadList = async () => {
  try {
    const data = await request.get('/system/dict')
    const grouped = {}
    ;(data.list || []).forEach((row) => {
      if (!grouped[row.type]) grouped[row.type] = []
      grouped[row.type].push(row)
    })
    dictData.value = grouped
  } catch (e) {
    showToast(e.message || '加载字典失败', 'error')
  }
}
onMounted(loadList)

const switchType = (code) => { activeType.value = code }
const typeItemCount = (code) => (dictData.value[code] || []).length
const currentItems = computed(() => dictData.value[activeType.value] || [])
const sortedItems = computed(() => [...currentItems.value].sort((a, b) => a.sort - b.sort))

/* ---------- 新增 / 编辑 ---------- */
const formVisible = ref(false)
const isEdit = ref(false)
const editId = ref(null)
const form = ref({ label: '', value: '', code: '', sort: 0, enabled: true, remark: '' })
const formError = ref('')

const openAddDialog = () => {
  isEdit.value = false
  editId.value = null
  const maxSort = currentItems.value.reduce((m, r) => Math.max(m, r.sort), 0)
  form.value = { label: '', value: '', code: '', sort: maxSort + 1, enabled: true, remark: '' }
  formError.value = ''
  formVisible.value = true
}

const openEditDialog = (row) => {
  isEdit.value = true
  editId.value = row.id
  form.value = { label: row.label, value: row.value, code: row.code, sort: row.sort, enabled: row.enabled, remark: row.remark }
  formError.value = ''
  formVisible.value = true
}

const validateForm = () => {
  if (!form.value.label) return '显示名称不能为空'
  if (form.value.value === '') return '字典值不能为空'
  if (!form.value.code) return '编码不能为空'
  if (currentItems.value.some((r) => r.code === form.value.code && r.id !== editId.value)) {
    return '编码在当前字典类型下已存在'
  }
  if (!Number.isInteger(Number(form.value.sort)) || Number(form.value.sort) < 0) {
    return '排序需为非负整数'
  }
  return ''
}

const handleSaveForm = async () => {
  const err = validateForm()
  if (err) { formError.value = err; return }
  formError.value = ''
  try {
    const payload = { ...form.value, sort: Number(form.value.sort) }
    if (isEdit.value) {
      await request.put(`/system/dict/${editId.value}`, payload)
      showToast(`字典项【${form.value.label}】修改成功`, 'success')
    } else {
      await request.post('/system/dict', { type: activeType.value, ...payload })
      showToast(`字典项【${form.value.label}】新增成功`, 'success')
    }
    formVisible.value = false
    await loadList()
  } catch (e) {
    formError.value = e.message || '保存失败'
  }
}

/* ---------- 删除 ---------- */
const deleteVisible = ref(false)
const deleteTarget = ref(null)

const handleDelete = (row) => {
  deleteTarget.value = row
  deleteVisible.value = true
}

const handleConfirmDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await request.delete(`/system/dict/${deleteTarget.value.id}`)
    showToast(`字典项【${deleteTarget.value.label}】已删除`, 'success')
    await loadList()
  } catch (e) {
    showToast(e.message || '删除失败', 'error')
  }
  deleteVisible.value = false
  deleteTarget.value = null
}

const handleRefreshCache = () => {
  showToast(`字典缓存已刷新（已重新加载 ${sortedItems.value.length} 项）`, 'success')
  loadList()
}
</script>

<style scoped>
.system-dict {
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 16px;
  align-items: start;
  max-width: 1080px;
}

/* ========== 左侧：字典类型列表 ========== */
.type-card {
  padding: 18px 14px;
}

.type-head {
  margin-bottom: 12px;
}

.type-head .table-title {
  margin: 0;
  font-size: 15px;
}

.type-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

/* 类型项行 */
.type-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  font-size: 13px;
  color: #2c3e50;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.type-item:hover {
  background: #f0f4f9;
}

/* 选中态：浅蓝底 + 主色文字 */
.type-item.is-active {
  background: #eaf1f8;
  color: #3f6a99;
  font-weight: 500;
}

.type-icon {
  flex: none;
  display: flex;
  color: #8496a9;
}

.type-item.is-active .type-icon {
  color: #5d87b5;
}

.type-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 数量角标 */
.type-count {
  flex: none;
  min-width: 20px;
  padding: 0 6px;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  color: #8496a9;
  background: #eef3f8;
  border-radius: 9px;
}

.type-item.is-active .type-count {
  color: #5d87b5;
  background: #dbe7f3;
}

/* ========== 右侧：字典项表格 ========== */
.item-card {
  padding: 18px 20px;
}

.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}

.list-header-left {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.table-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.result-tip {
  font-size: 12px;
  color: #8496a9;
}

.list-header-actions {
  display: flex;
  gap: 10px;
}

/* 新增字典项：蓝色实底 */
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

/* 刷新缓存：白底描边 */
.refresh-btn {
  padding: 8px 18px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.refresh-btn:hover {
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

.dict-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.dict-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.dict-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.dict-table tr:last-child td {
  border-bottom: none;
}

.dict-row {
  transition: background-color 0.15s;
}

.dict-row:hover {
  background: #f7fafd;
}

/* 显示名称列：主色 */
.cell-name {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

/* 字典值列：等宽字体 */
.cell-mono {
  font-family: Consolas, Menlo, monospace;
  white-space: nowrap;
}

/* 编码列：弱化灰等宽 */
.cell-code {
  font-family: Consolas, Menlo, monospace;
  color: #8496a9;
  white-space: nowrap;
}

/* 说明列：溢出省略 */
.cell-desc {
  max-width: 160px;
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

.form-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* 说明多行文本行：顶部对齐 */
.form-row.is-top {
  align-items: flex-start;
}

.form-row.is-top .form-label {
  margin-top: 8px;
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

/* 类型展示 / 排序输入特殊宽度 */
.form-input:disabled {
  color: #8496a9;
  background: #f7fafd;
  cursor: not-allowed;
}

.form-input.is-sort {
  flex: none;
  width: 120px;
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

.form-textarea {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  resize: vertical;
  font-family: inherit;
  line-height: 1.6;
  transition: border-color 0.2s;
}

.form-textarea:focus {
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
  .system-dict {
    grid-template-columns: 1fr;
  }
}
</style>
