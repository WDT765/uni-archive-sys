<template>
  <!--
    DestroyManage.vue：档案销毁管理（后端联调版）
    - 面包屑由 Layout 顶栏自动展示"首页 / 档案销毁管理"
    - 顶部区域：标题"到期档案管理" + 统计标签（已到期 35 条 / 即将到期 12 条）
      + 右上角【自动筛选到期档案】（蓝）与【手动添加待销毁】（白）按钮
    - 搜索区：档案编号 / 档案名称输入框 + 密级下拉 + 查询 / 重置
    - 表格：复选框列 + 编号/名称/类型/部门/密级/保管期限/到期日期/到期状态
      表格上方【发起销毁申请】按钮（带已勾选计数，未勾选置灰）
    - 到期档案列表 / 统计 / 手动添加 / 发起销毁申请均由后端接口提供
  -->
  <div class="destroy-manage">
    <!-- ========== 顶部区域：标题 + 统计标签 + 右上角按钮 ========== -->
    <div class="table-card head-card">
      <div class="head-row">
        <div class="head-left">
          <h2 class="page-heading">到期档案管理</h2>
          <div class="stat-tags">
            <span class="stat-tag is-expired">已到期 <b>{{ stats.expired }}</b> 条</span>
            <span class="stat-tag is-expiring">即将到期 <b>{{ stats.expiring }}</b> 条</span>
          </div>
        </div>
        <div class="head-actions">
          <!-- 自动筛选：将列表恢复为全部到期档案（撤销手动添加 / 清空筛选） -->
          <button class="auto-btn" @click="handleAutoFilter">自动筛选到期档案</button>
          <!-- 手动添加：弹窗补充待销毁档案 -->
          <button class="manual-btn" @click="manualAddVisible = true">手动添加待销毁</button>
        </div>
      </div>
    </div>

    <!-- ========== 列表卡片 ========== -->
    <div class="table-card">
      <!-- 搜索区域 -->
      <div class="filter-bar">
        <div class="filter-item">
          <label class="filter-label">档案编号</label>
          <input
            class="filter-input"
            v-model.trim="queryNo"
            type="text"
            placeholder="请输入档案编号"
            @keyup.enter="handleSearch"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">档案名称</label>
          <input
            class="filter-input"
            v-model.trim="queryName"
            type="text"
            placeholder="请输入档案名称"
            @keyup.enter="handleSearch"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">密级</label>
          <select class="filter-select" v-model="querySecret" @change="handleSearch">
            <option value="">全部密级</option>
            <option v-for="s in secretOptions" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
        <div class="filter-actions">
          <button class="search-btn" @click="handleSearch">查询</button>
          <button class="reset-btn" @click="handleReset">重置</button>
        </div>
      </div>

      <!-- 表格上方：发起销毁申请（带计数） -->
      <div class="list-header">
        <h2 class="table-title">到期档案列表</h2>
        <button
          class="destroy-apply-btn"
          :disabled="selectedNos.length === 0"
          @click="handleApplyDestroy"
        >
          发起销毁申请{{ selectedNos.length ? '（' + selectedNos.length + '）' : '' }}
        </button>
      </div>

      <!-- 表格 -->
      <div class="table-wrap">
        <table class="destroy-table">
          <thead>
            <tr>
              <!-- 复选框列：全选当前筛选结果 -->
              <th class="col-check">
                <input
                  type="checkbox"
                  class="row-check"
                  :checked="isAllSelected"
                  @change="toggleSelectAll"
                />
              </th>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>档案类型</th>
              <th>所属部门</th>
              <th>密级</th>
              <th>保管期限</th>
              <th>到期日期</th>
              <th>到期状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredList" :key="row.no" class="destroy-row">
              <td class="col-check">
                <input type="checkbox" class="row-check" :value="row.no" v-model="selectedNos" />
              </td>
              <td class="cell-no">{{ row.no }}</td>
              <td class="cell-ellipsis" :title="row.name">《{{ row.name }}》</td>
              <td>
                <span class="type-tag">{{ row.type }}</span>
              </td>
              <td>{{ row.department }}</td>
              <td>
                <span class="secret-tag" :class="secretClass(row.secret)">{{ row.secret }}</span>
              </td>
              <td>{{ row.retention }}</td>
              <td class="cell-time">{{ row.expireDate }}</td>
              <td>
                <span class="expire-tag" :class="row.status === '已到期' ? 'is-expired' : 'is-expiring'">
                  {{ row.status }}
                </span>
              </td>
            </tr>
            <!-- 空数据提示 -->
            <tr v-if="filteredList.length === 0">
              <td colspan="9" class="empty-cell">暂无匹配的到期档案数据</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 手动添加待销毁弹窗（淡入淡出） ========== -->
    <Transition name="modal-fade">
      <div v-if="manualAddVisible" class="modal-mask" @click.self="manualAddVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">手动添加待销毁档案</h3>
            <button class="modal-close" title="关闭" @click="manualAddVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <div class="form-row">
              <label class="form-label">档案编号</label>
              <input class="form-input" v-model.trim="manualForm.no" placeholder="如：DA-25-00016（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label">档案名称</label>
              <input class="form-input" v-model.trim="manualForm.name" placeholder="请输入档案名称（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label">档案类型</label>
              <select class="form-input" v-model="manualForm.type">
                <option v-for="t in typeOptions" :key="t" :value="t">{{ t }}</option>
              </select>
            </div>
            <div class="form-row">
              <label class="form-label">所属部门</label>
              <input class="form-input" v-model.trim="manualForm.department" placeholder="请输入所属部门" />
            </div>
            <div class="form-row">
              <label class="form-label">密级</label>
              <select class="form-input" v-model="manualForm.secret">
                <option v-for="s in secretOptions" :key="s" :value="s">{{ s }}</option>
              </select>
            </div>
            <div class="form-row">
              <label class="form-label">到期日期</label>
              <input class="form-input" v-model="manualForm.expireDate" type="date" />
            </div>
            <!-- 校验错误提示 -->
            <p v-if="manualError" class="form-error">{{ manualError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="manualAddVisible = false">取消</button>
            <button class="modal-btn" @click="handleManualAdd">确认添加</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== 发起销毁申请二次确认弹窗（淡入淡出） ========== -->
    <Transition name="modal-fade">
      <div v-if="confirmVisible" class="modal-mask" @click.self="cancelConfirm">
        <div class="modal-box confirm-box">
          <div class="modal-header">
            <h3 class="modal-title">发起销毁申请</h3>
            <button class="modal-close" title="关闭" @click="cancelConfirm">✕</button>
          </div>
          <div class="modal-body">
            <p class="confirm-text">{{ confirmText }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="cancelConfirm">取消</button>
            <button class="modal-btn" @click="doApplyDestroy">确认提交</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 档案销毁管理页逻辑（后端联调版）
 * - 到期档案列表与顶部统计来自 /api/system/destroy-applies
 * - 搜索条件下推后端；手动添加、批量发起销毁走后端，写操作日志由后端统一处理
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

/* ---------- 常量（下拉选项） ---------- */
const secretOptions = ['公开', '内部', '秘密', '机密']
const typeOptions = ['教学档案', '行政档案', '科研档案', '财务档案']

/* ---------- 列表数据与统计 ---------- */
const archiveList = ref([])
const stats = ref({ expired: 0, expiring: 0 })

/* ---------- 搜索条件 ---------- */
const queryNo = ref('')
const queryName = ref('')
const querySecret = ref('')
const appliedNo = ref('')
const appliedName = ref('')

const loadList = async () => {
  try {
    const params = {}
    if (appliedNo.value) params.no = appliedNo.value
    if (appliedName.value) params.name = appliedName.value
    if (querySecret.value) params.secretLevel = querySecret.value
    const data = await request.get('/system/destroy-applies', { params })
    archiveList.value = data.list || []
    stats.value = data.stats || { expired: 0, expiring: 0 }
  } catch (e) {
    console.error('加载到期档案失败:', e)
  }
}

const handleSearch = () => {
  appliedNo.value = queryNo.value
  appliedName.value = queryName.value
  loadList()
}

const handleReset = () => {
  queryNo.value = ''
  queryName.value = ''
  querySecret.value = ''
  appliedNo.value = ''
  appliedName.value = ''
  loadList()
}

const secretClass = (secret) => {
  if (secret === '机密' || secret === '秘密') return 'is-high'
  if (secret === '内部') return 'is-mid'
  return 'is-low'
}

const filteredList = computed(() => archiveList.value)

/* ---------- 批量选择与销毁申请 ---------- */
const selectedNos = ref([])

const isAllSelected = computed(
  () => filteredList.value.length > 0 &&
    filteredList.value.every((r) => selectedNos.value.includes(r.no))
)

const toggleSelectAll = () => {
  if (isAllSelected.value) {
    const set = new Set(selectedNos.value)
    filteredList.value.forEach((r) => set.delete(r.no))
    selectedNos.value = [...set]
  } else {
    const set = new Set(selectedNos.value)
    filteredList.value.forEach((r) => set.add(r.no))
    selectedNos.value = [...set]
  }
}

const confirmVisible = ref(false)
const confirmText = ref('')

const handleApplyDestroy = () => {
  const count = selectedNos.value.length
  confirmText.value = `确定对已勾选的 ${count} 条到期档案发起销毁申请吗？提交后将进入销毁审批流程。`
  confirmVisible.value = true
}

const cancelConfirm = () => {
  confirmVisible.value = false
}

const doApplyDestroy = async () => {
  try {
    const count = selectedNos.value.length
    await request.post('/system/destroy-applies/batch-apply', { nos: [...selectedNos.value] })
    showToast(`已提交 ${count} 条档案的销毁申请`, 'success')
    selectedNos.value = []
    confirmVisible.value = false
    await loadList()
  } catch (e) {
    console.error('发起销毁申请失败:', e)
  }
}

/* ---------- 自动筛选到期档案 ---------- */
const handleAutoFilter = () => {
  handleReset()
  showToast('已自动筛选出全部到期档案', 'success')
}

/* ---------- 手动添加待销毁 ---------- */
const manualAddVisible = ref(false)
const manualForm = ref({
  no: '',
  name: '',
  type: '教学档案',
  department: '',
  secret: '内部',
  expireDate: ''
})
const manualError = ref('')

const handleManualAdd = async () => {
  if (!manualForm.value.no) {
    manualError.value = '档案编号不能为空'
    return
  }
  if (!manualForm.value.name) {
    manualError.value = '档案名称不能为空'
    return
  }
  manualError.value = ''
  try {
    await request.post('/system/destroy-applies', { ...manualForm.value })
    showToast(`已添加待销毁档案【${manualForm.value.name}】`, 'success')
    manualAddVisible.value = false
    manualForm.value = { no: '', name: '', type: '教学档案', department: '', secret: '内部', expireDate: '' }
    await loadList()
  } catch (e) {
    manualError.value = e?.response?.data?.message || e?.message || '添加失败'
  }
}

onMounted(loadList)
</script>

<style scoped>
.destroy-manage {
  max-width: 1080px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* ========== 顶部区域卡片 ========== */
.head-card {
  padding: 20px 24px;
}

.head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
}

/* 页面标题 */
.page-heading {
  margin: 0 0 10px;
  font-size: 18px;
  font-weight: 600;
  color: #2b4a6f;
}

/* 统计标签行 */
.stat-tags {
  display: flex;
  gap: 10px;
}

/* 统计标签：已到期红 / 即将到期橙 */
.stat-tag {
  display: inline-block;
  padding: 4px 14px;
  font-size: 13px;
  border-radius: 14px;
  white-space: nowrap;
}

.stat-tag b {
  font-size: 15px;
  margin: 0 2px;
}

.stat-tag.is-expired {
  color: #d66a6a;
  background: #f9e8e8;
}

.stat-tag.is-expiring {
  color: #c99a4b;
  background: #fbf5e3;
}

/* 右上角按钮组 */
.head-actions {
  display: flex;
  gap: 10px;
}

/* 自动筛选：蓝色实底 */
.auto-btn {
  padding: 9px 18px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.auto-btn:hover {
  background: #6e94bd;
}

/* 手动添加：白底描边 */
.manual-btn {
  padding: 9px 18px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.manual-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* ========== 搜索区域 ========== */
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
}

.filter-label {
  flex: none;
  font-size: 13px;
  color: #6e83a0;
  white-space: nowrap;
}

.filter-input {
  width: 190px;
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

/* ========== 列表头：标题 + 发起销毁申请（带计数） ========== */
.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.list-header .table-title {
  margin: 0;
  font-size: 15px;
}

/* 发起销毁申请按钮：主色实底，未勾选置灰 */
.destroy-apply-btn {
  padding: 8px 18px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.destroy-apply-btn:hover:not(:disabled) {
  background: #6e94bd;
}

.destroy-apply-btn:disabled {
  background: #c9cfd6;
  cursor: not-allowed;
}

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.destroy-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

/* 表头：灰色背景 */
.destroy-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.destroy-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.destroy-table tr:last-child td {
  border-bottom: none;
}

/* 行 hover 高亮 */
.destroy-row {
  transition: background-color 0.15s;
}

.destroy-row:hover {
  background: #f7fafd;
}

/* 复选框列 */
.col-check {
  width: 40px;
  text-align: center;
}

.row-check {
  width: 15px;
  height: 15px;
  cursor: pointer;
  accent-color: #5d87b5;
}

/* 档案编号列：主色 */
.cell-no {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

/* 日期列：弱化灰 */
.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

/* 档案类型标签：浅蓝胶囊 */
.type-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #eaf1f8;
  border-radius: 10px;
  white-space: nowrap;
}

/* 密级标签：低/中/高三档配色 */
.secret-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.secret-tag.is-low {
  color: #4d8a6d;
  background: #e8f4ec;
}

.secret-tag.is-mid {
  color: #4a76a8;
  background: #e7eff8;
}

.secret-tag.is-high {
  color: #d66a6a;
  background: #f9e8e8;
}

/* 到期状态标签：已到期红 / 即将到期橙 */
.expire-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.expire-tag.is-expired {
  color: #d66a6a;
  background: #f9e8e8;
}

.expire-tag.is-expiring {
  color: #c99a4b;
  background: #fbf5e3;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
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
