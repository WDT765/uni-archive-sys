<template>
  <!--
    NumberRule.vue：档案编目管理 → 编号规则（后端联调版）
    - 顶部【新增规则】按钮；表格展示规则列表（规则名称/规则编码/组成字段/编号示例/状态/操作）
    - 操作列：编辑（弹窗回填保存）、停用/启用（状态切换）、删除（二次确认）
    - 数据来自 /api/system/number-rules
    - 弹窗/表格样式与系统其他页面统一
  -->
  <div class="number-rule">
    <!-- ========== 规则列表卡片 ========== -->
    <div class="table-card">
      <!-- 顶部：标题 + 新增规则按钮 -->
      <div class="rule-header">
        <h2 class="table-title">编号规则列表</h2>
        <button class="add-rule-btn" @click="openAddDialog">新增规则</button>
      </div>

      <!-- 表格 -->
      <div class="table-wrap">
        <table class="rule-table">
          <thead>
            <tr>
              <th>规则名称</th>
              <th>规则编码</th>
              <th>组成字段</th>
              <th>编号示例</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in ruleList" :key="row.id" class="rule-row">
              <td class="cell-name">{{ row.name }}</td>
              <td>{{ row.code }}</td>
              <td>
                <span
                  v-for="seg in row.segments"
                  :key="seg"
                  class="seg-tag"
                >{{ seg }}</span>
              </td>
              <td class="cell-example">{{ row.example }}</td>
              <td>
                <span class="rule-status" :class="row.enabled ? 'is-on' : 'is-off'">
                  {{ row.enabled ? '启用' : '停用' }}
                </span>
              </td>
              <td>
                <button class="op-btn is-edit" @click="openEditDialog(row)">编辑</button>
                <button
                  class="op-btn"
                  :class="row.enabled ? 'is-disable' : 'is-enable'"
                  @click="toggleEnabled(row)"
                >{{ row.enabled ? '停用' : '启用' }}</button>
                <button class="op-btn is-delete" @click="handleDelete(row)">删除</button>
              </td>
            </tr>
            <!-- 空数据提示 -->
            <tr v-if="ruleList.length === 0">
              <td colspan="6" class="empty-cell">暂无编号规则数据</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 新增 / 编辑规则弹窗（淡入淡出） ========== -->
    <Transition name="modal-fade">
      <div v-if="formVisible" class="modal-mask" @click.self="closeFormDialog">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">{{ isEditing ? '编辑规则' : '新增规则' }}</h3>
            <button class="modal-close" title="关闭" @click="closeFormDialog">✕</button>
          </div>
          <div class="modal-body">
            <div class="form-row">
              <label class="form-label">规则名称</label>
              <input class="form-input" v-model.trim="form.name" placeholder="请输入规则名称（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label">规则编码</label>
              <input class="form-input" v-model.trim="form.code" placeholder="如：RULE-ARCHIVE（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label">组成字段</label>
              <input class="form-input" v-model.trim="form.segmentsText" placeholder="用 - 分隔，如：分类号-年度-流水号" />
            </div>
            <div class="form-row">
              <label class="form-label">编号示例</label>
              <input class="form-input" v-model.trim="form.example" placeholder="如：JX-2026-0001" />
            </div>
            <div class="form-row">
              <label class="form-label">状态</label>
              <div class="switch-wrap">
                <button
                  class="switch-btn"
                  :class="{ 'is-on': form.enabled }"
                  role="switch"
                  :aria-checked="String(form.enabled)"
                  @click="form.enabled = !form.enabled"
                >
                  <span class="switch-dot"></span>
                </button>
                <span class="switch-text">{{ form.enabled ? '启用' : '停用' }}</span>
              </div>
            </div>
            <!-- 校验错误提示 -->
            <p v-if="formError" class="form-error">{{ formError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="closeFormDialog">取消</button>
            <button class="modal-btn" @click="handleSave">{{ isEditing ? '保存修改' : '确认新增' }}</button>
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
 * 编号规则页逻辑（后端联调版）
 * - 列表：GET /api/system/number-rules
 * - 新增/编辑/启停/删除：POST/PUT/DELETE /api/system/number-rules
 */
import { ref, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const ruleList = ref([])

const loadList = async () => {
  try {
    const data = await request.get('/system/number-rules')
    ruleList.value = (data.list || []).map((r) => ({
      ...r,
      segments: r.segments ? String(r.segments).split('-').map((s) => s.trim()).filter(Boolean) : []
    }))
  } catch (e) {
    showToast(e.message || '加载编号规则失败', 'error')
  }
}
onMounted(loadList)

/* ---------- 新增 / 编辑弹窗 ---------- */
const formVisible = ref(false)
const isEditing = ref(false)
const editingId = ref(null)
const form = ref({ name: '', code: '', segmentsText: '', example: '', enabled: true })
const formError = ref('')

const openAddDialog = () => {
  isEditing.value = false
  editingId.value = null
  form.value = { name: '', code: '', segmentsText: '', example: '', enabled: true }
  formError.value = ''
  formVisible.value = true
}

const openEditDialog = (row) => {
  isEditing.value = true
  editingId.value = row.id
  form.value = {
    name: row.name,
    code: row.code,
    segmentsText: (row.segments || []).join('-'),
    example: row.example,
    enabled: row.enabled
  }
  formError.value = ''
  formVisible.value = true
}

const closeFormDialog = () => { formVisible.value = false }

const validateForm = () => {
  if (!form.value.name) { formError.value = '规则名称不能为空'; return false }
  if (!form.value.code) { formError.value = '规则编码不能为空'; return false }
  formError.value = ''
  return true
}

const handleSave = async () => {
  if (!validateForm()) return
  const payload = {
    name: form.value.name,
    code: form.value.code,
    segments: form.value.segmentsText,
    example: form.value.example,
    enabled: form.value.enabled
  }
  try {
    if (isEditing.value) {
      await request.put(`/system/number-rules/${editingId.value}`, payload)
      showToast('规则已保存', 'success')
    } else {
      await request.post('/system/number-rules', payload)
      showToast('规则新增成功', 'success')
    }
    formVisible.value = false
    await loadList()
  } catch (e) {
    formError.value = e.message || '保存失败'
  }
}

const toggleEnabled = async (row) => {
  try {
    await request.put(`/system/number-rules/${row.id}`, {
      name: row.name,
      code: row.code,
      segments: (row.segments || []).join('-'),
      example: row.example,
      enabled: !row.enabled
    })
    showToast(`规则【${row.name}】已${row.enabled ? '停用' : '启用'}`, 'success')
    await loadList()
  } catch (e) {
    showToast(e.message || '状态更新失败', 'error')
  }
}

/* ---------- 删除（二次确认） ---------- */
const confirmVisible = ref(false)
const confirmText = ref('')
let deleteTarget = null

const handleDelete = (row) => {
  deleteTarget = row
  confirmText.value = `确定删除编号规则【${row.name}】（编码：${row.code}）吗？删除后不可恢复。`
  confirmVisible.value = true
}

const cancelConfirm = () => {
  confirmVisible.value = false
  deleteTarget = null
}

const doDelete = async () => {
  if (!deleteTarget) return
  try {
    await request.delete(`/system/number-rules/${deleteTarget.id}`)
    showToast('规则已删除', 'success')
    await loadList()
  } catch (e) {
    showToast(e.message || '删除失败', 'error')
  }
  confirmVisible.value = false
  deleteTarget = null
}
</script>

<style scoped>
.number-rule {
  max-width: 1080px;
}

/* ========== 卡片顶部：标题 + 新增按钮 ========== */
.rule-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.rule-header .table-title {
  margin: 0;
  font-size: 15px;
}

/* 新增规则按钮：主色实底（与"新增档案"一致） */
.add-rule-btn {
  padding: 9px 18px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.add-rule-btn:hover {
  background: #6e94bd;
}

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.rule-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

/* 表头：灰色背景（与最近档案表格一致） */
.rule-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.rule-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.rule-table tr:last-child td {
  border-bottom: none;
}

/* 行 hover 高亮 */
.rule-row {
  transition: background-color 0.15s;
}

.rule-row:hover {
  background: #f7fafd;
}

/* 规则名称列：加深 */
.cell-name {
  color: #2b4a6f;
  font-weight: 500;
}

/* 编号示例列：等宽感 */
.cell-example {
  font-family: Consolas, Menlo, monospace;
  color: #5d87b5;
  white-space: nowrap;
}

/* 组成字段标签：浅蓝胶囊 */
.seg-tag {
  display: inline-block;
  padding: 2px 10px;
  margin: 2px 6px 2px 0;
  font-size: 12px;
  color: #5d87b5;
  background: #eaf1f8;
  border-radius: 10px;
  white-space: nowrap;
}

/* 状态标签：启用绿 / 停用红 */
.rule-status {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.rule-status.is-on {
  color: #4d8a6d;
  background: #e8f4ec;
}

.rule-status.is-off {
  color: #d66a6a;
  background: #f9e8e8;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
}

/* ========== 操作按钮（与档案列表页 op-btn 同款） ========== */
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

.op-btn.is-edit {
  background: #c99a4b;
}

.op-btn.is-edit:hover {
  background: #d4a95c;
}

/* 停用（当前启用时显示）：低饱和红 */
.op-btn.is-disable {
  background: #d66a6a;
}

.op-btn.is-disable:hover {
  background: #e07d7d;
}

/* 启用（当前停用时显示）：低饱和绿 */
.op-btn.is-enable {
  background: #6da287;
}

.op-btn.is-enable:hover {
  background: #7fb298;
}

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

/* 启用/停用开关（与分类管理同款滑块） */
.switch-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.switch-btn {
  width: 40px;
  height: 22px;
  padding: 0;
  background: #c9cfd6;
  border: none;
  border-radius: 11px;
  cursor: pointer;
  position: relative;
  transition: background-color 0.2s;
}

.switch-btn.is-on {
  background: #5d87b5;
}

.switch-dot {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  background: #fff;
  border-radius: 50%;
  transition: left 0.2s;
}

.switch-btn.is-on .switch-dot {
  left: 20px;
}

.switch-text {
  font-size: 13px;
  color: #8496a9;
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
