<template>
  <!--
    StudentBorrow.vue：学生端 → 我的借阅（后端联调版）
    - 顶部状态筛选标签：全部 / 待审批 / 已通过 / 已驳回 / 已归还 / 已逾期
    - 表格：借阅单号 / 档案名称 / 申请时间 / 审批时间 / 状态 / 审批意见 + 操作列
    - 操作：查看详情（弹窗展示完整信息）；已驳回的申请支持重新提交（弹窗填写用途/期望归还日期）
    - 数据按当前登录用户行级过滤，学生只能看到自己的借阅记录
    - 仅学生端菜单可见，数据来自后端接口，行级权限由后端按学号过滤
  -->
  <div class="student-borrow">
    <div class="table-card">
      <!-- ========== 状态筛选标签 ========== -->
      <div class="tab-bar">
        <button
          v-for="t in TABS"
          :key="t.value"
          class="tab-btn"
          :class="{ 'is-active': activeTab === t.value }"
          @click="switchTab(t.value)"
        >{{ t.label }}</button>
      </div>

      <!-- ========== 列表头 ========== -->
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">我的借阅记录</h2>
          <span class="result-tip">共 {{ filteredList.length }} 条</span>
        </div>
        <p class="perm-tip">仅展示本人提交的借阅申请</p>
      </div>

      <!-- ========== 表格 ========== -->
      <div class="table-wrap">
        <table class="borrow-table">
          <thead>
            <tr>
              <th>借阅单号</th>
              <th>档案名称</th>
              <th>申请时间</th>
              <th>审批时间</th>
              <th>状态</th>
              <th>审批意见</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredList" :key="row.no" class="borrow-row">
              <td class="cell-no">{{ row.no }}</td>
              <td class="cell-name" :title="row.archiveName">{{ row.archiveName }}</td>
              <td class="cell-time">{{ row.applyTime }}</td>
              <td class="cell-time">{{ row.approveTime || '—' }}</td>
              <td>
                <span class="status-tag" :class="statusClass(row.status)">{{ statusText(row.status) }}</span>
              </td>
              <td class="cell-opinion" :title="row.opinion">{{ row.opinion || '—' }}</td>
              <td>
                <button class="op-btn is-view" @click="openDetail(row)">查看详情</button>
                <button
                  v-if="row.status === 'rejected'"
                  class="op-btn is-resubmit"
                  @click="openResubmit(row)"
                >重新提交</button>
              </td>
            </tr>
            <!-- 空数据 -->
            <tr v-if="filteredList.length === 0">
              <td colspan="7" class="empty-cell">暂无{{ activeTab === 'all' ? '' : statusText(activeTab) }}的借阅记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 详情弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="detailVisible" class="modal-mask" @click.self="detailVisible = false">
        <div class="modal-box detail-box">
          <div class="modal-header">
            <h3 class="modal-title">借阅详情</h3>
            <button class="modal-close" title="关闭" @click="detailVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <div class="detail-grid" v-if="currentRow">
              <div class="detail-item">
                <span class="detail-label">借阅单号</span>
                <span class="detail-value is-no">{{ currentRow.no }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">当前状态</span>
                <span class="detail-value">
                  <span class="status-tag" :class="statusClass(currentRow.status)">{{ statusText(currentRow.status) }}</span>
                </span>
              </div>
              <div class="detail-item detail-item--full">
                <span class="detail-label">档案名称</span>
                <span class="detail-value">{{ currentRow.archiveName }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">档案编号</span>
                <span class="detail-value">{{ currentRow.archiveNo }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">档案类型</span>
                <span class="detail-value">{{ currentRow.type }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">申请时间</span>
                <span class="detail-value">{{ currentRow.applyTime }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">审批时间</span>
                <span class="detail-value">{{ currentRow.approveTime || '—' }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">期望归还日期</span>
                <span class="detail-value">{{ currentRow.returnDate || '—' }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">借阅人</span>
                <span class="detail-value">{{ currentRow.applicant }}</span>
              </div>
              <div class="detail-item detail-item--full">
                <span class="detail-label">借阅用途</span>
                <span class="detail-value detail-text">{{ currentRow.purpose || '—' }}</span>
              </div>
              <div class="detail-item detail-item--full">
                <span class="detail-label">审批意见</span>
                <span class="detail-value detail-text">{{ currentRow.opinion || '—' }}</span>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="detailVisible = false">关闭</button>
            <button
              v-if="currentRow && currentRow.status === 'rejected'"
              class="modal-btn"
              @click="resubmitFromDetail"
            >重新提交</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== 重新提交弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="resubmitVisible" class="modal-mask" @click.self="resubmitVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">重新提交借阅申请</h3>
            <button class="modal-close" title="关闭" @click="resubmitVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <p v-if="resubmitTarget" class="resubmit-tip">
              原申请 <b class="is-highlight">{{ resubmitTarget.no }}</b> 已被驳回，驳回原因：
              <span class="is-danger-text">{{ resubmitTarget.opinion || '未填写' }}</span>
            </p>
            <div class="form-row">
              <label class="form-label"><i class="req">*</i>借阅用途</label>
              <textarea class="form-textarea" v-model.trim="resubmitForm.purpose" rows="3" placeholder="请说明借阅用途（必填）"></textarea>
            </div>
            <div class="form-row">
              <label class="form-label"><i class="req">*</i>期望归还日期</label>
              <input class="form-input is-date" v-model="resubmitForm.returnDate" type="date" />
            </div>
            <p v-if="resubmitError" class="form-error">{{ resubmitError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="resubmitVisible = false">取消</button>
            <button class="modal-btn" @click="handleResubmit">确认提交</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 学生端我的借阅页逻辑（后端联调版）
 * - 数据：GET /api/borrow 返回本人记录（行级权限由后端按学号过滤）
 * - 状态标签筛选；详情弹窗展示完整信息；已驳回记录可重新提交
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'
import { addLog, LOG_TYPES } from '../store/operLog.js'

/** 当前登录用户（行级过滤依据） */
const currentUser = localStorage.getItem('userName') || 'student'

/* ---------- 状态常量 ---------- */
const TABS = [
  { label: '全部', value: 'all' },
  { label: '待审批', value: 'pending' },
  { label: '已通过', value: 'passed' },
  { label: '已驳回', value: 'rejected' },
  { label: '已归还', value: 'returned' },
  { label: '已逾期', value: 'overdue' }
]

const STATUS_MAP = {
  pending: { text: '待审批', cls: 'is-pending' },
  passed: { text: '已通过', cls: 'is-passed' },
  rejected: { text: '已驳回', cls: 'is-rejected' },
  returned: { text: '已归还', cls: 'is-returned' },
  overdue: { text: '已逾期', cls: 'is-overdue' }
}
const statusText = (s) => (STATUS_MAP[s] ? STATUS_MAP[s].text : s)
const statusClass = (s) => (STATUS_MAP[s] ? STATUS_MAP[s].cls : '')

/** 当前激活标签 */
const activeTab = ref('all')

/** 切换状态标签 */
const switchTab = (value) => {
  activeTab.value = value
}

/** 借阅记录列表（后端接口提供） */
const borrowList = ref([])

/** 加载本人借阅记录；后端 status 为中文，这里映射为页面使用的英文码 */
const loadList = async () => {
  try {
    const data = await request.get('/borrow', { params: { scope: 'own' } })
    borrowList.value = (data.list || []).map((r) => ({ ...r, status: r.statusCode || r.status }))
  } catch (e) {
    showToast(e.message || '加载借阅记录失败', 'error')
  }
}

onMounted(loadList)

/** 按状态标签过滤 */
const filteredList = computed(() =>
  activeTab.value === 'all'
    ? borrowList.value
    : borrowList.value.filter((r) => r.status === activeTab.value)
)

/* ---------- 详情弹窗 ---------- */
const detailVisible = ref(false)
/** 当前查看的借阅记录 */
const currentRow = ref(null)

/**
 * 打开详情弹窗
 * @param {Object} row 当前行记录
 */
const openDetail = (row) => {
  currentRow.value = row
  detailVisible.value = true
}

/* ---------- 重新提交（仅已驳回记录） ---------- */
const resubmitVisible = ref(false)
/** 待重新提交的记录 */
const resubmitTarget = ref(null)
const resubmitForm = ref({ purpose: '', returnDate: '' })
const resubmitError = ref('')
/** 重新提交单号自增器 */
let resubmitSeq = 11

/**
 * 打开重新提交弹窗（预填原申请信息）
 * @param {Object} row 当前行记录
 */
const openResubmit = (row) => {
  if (row.status !== 'rejected') {
    showToast('仅已驳回的申请可以重新提交', 'error')
    return
  }
  resubmitTarget.value = row
  resubmitForm.value = { purpose: row.purpose || '', returnDate: row.returnDate || '' }
  resubmitError.value = ''
  resubmitVisible.value = true
}

/** 详情弹窗内重新提交 */
const resubmitFromDetail = () => {
  if (!currentRow.value) return
  const row = currentRow.value
  detailVisible.value = false
  openResubmit(row)
}

/** 确认重新提交：调用后端接口更新原驳回记录 */
const handleResubmit = async () => {
  const target = resubmitTarget.value
  if (!target) return
  if (!resubmitForm.value.purpose) {
    resubmitError.value = '借阅用途不能为空'
    return
  }
  if (!resubmitForm.value.returnDate) {
    resubmitError.value = '请选择期望归还日期'
    return
  }
  resubmitError.value = ''
  try {
    await request.post(`/borrow/${target.no}/resubmit`, {
      purpose: resubmitForm.value.purpose,
      returnDate: resubmitForm.value.returnDate
    })
    showToast('借阅申请已重新提交，请等待审批', 'success')
    addLog(LOG_TYPES.ADD, `学生重新提交借阅申请【${target.no} → ${target.archiveName}】`, currentUser, 'user')
    await loadList()
    resubmitVisible.value = false
    resubmitTarget.value = null
    activeTab.value = 'all'
  } catch (e) {
    resubmitError.value = e.message || '提交失败'
  }
}
</script>

<style scoped>
.student-borrow {
  max-width: 1080px;
}

/* ========== 状态筛选标签 ========== */
.tab-bar {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  margin-bottom: 16px;
  border-bottom: 2px solid #eef3f8;
}

.tab-btn {
  padding: 10px 20px;
  font-size: 14px;
  color: #6e83a0;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s;
}

.tab-btn:hover {
  color: #5d87b5;
}

/* 激活标签：主色文字 + 底部主色横线 */
.tab-btn.is-active {
  color: #3f6a99;
  font-weight: 600;
  border-bottom-color: #5d87b5;
}

/* ========== 列表头 ========== */
.list-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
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

.perm-tip {
  margin: 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.borrow-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.borrow-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.borrow-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.borrow-table tr:last-child td {
  border-bottom: none;
}

.borrow-row {
  transition: background-color 0.15s;
}

.borrow-row:hover {
  background: #f7fafd;
}

/* 借阅单号列：主色 */
.cell-no {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

/* 档案名称列：溢出省略 */
.cell-name {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 时间列：弱化灰 */
.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

/* 审批意见列：溢出省略 */
.cell-opinion {
  max-width: 190px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #6e83a0;
}

/* 状态标签：多色胶囊 */
.status-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.status-tag.is-pending {
  color: #c99a4b;
  background: #faf3e6;
}

.status-tag.is-passed {
  color: #4d8a6d;
  background: #e8f4ec;
}

.status-tag.is-rejected {
  color: #d66a6a;
  background: #fbecec;
}

.status-tag.is-returned {
  color: #8496a9;
  background: #f1f4f8;
}

.status-tag.is-overdue {
  color: #a05f9c;
  background: #f5eaf4;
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

.op-btn.is-view {
  color: #5d87b5;
}

.op-btn.is-view:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.op-btn.is-resubmit {
  color: #4d8a6d;
  border-color: #cfe3d7;
}

.op-btn.is-resubmit:hover {
  color: #fff;
  background: #4d8a6d;
  border-color: #4d8a6d;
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

.detail-box {
  width: 560px;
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
  gap: 14px;
}

/* 详情两列栅格 */
.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 20px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.detail-item--full {
  grid-column: 1 / -1;
}

.detail-label {
  font-size: 12px;
  color: #8496a9;
}

.detail-value {
  font-size: 13px;
  color: #2c3e50;
  word-break: break-all;
}

.detail-value.is-no {
  color: #5d87b5;
  font-weight: 500;
  font-family: Consolas, Menlo, monospace;
}

.detail-value.detail-text {
  padding: 10px 12px;
  line-height: 1.7;
  color: #4a5b70;
  background: #f7fafd;
  border: 1px solid #eef3f8;
  border-radius: 6px;
}

/* 重新提交表单 */
.resubmit-tip {
  margin: 0;
  font-size: 13px;
  color: #4a5b70;
  line-height: 1.7;
}

.is-highlight {
  color: #3f6a99;
  font-weight: 600;
}

.is-danger-text {
  color: #d66a6a;
}

.form-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.form-label {
  flex: none;
  width: 96px;
  padding-top: 6px;
  font-size: 13px;
  color: #6e83a0;
  text-align: right;
}

.form-label .req {
  color: #d66a6a;
  font-style: normal;
  margin-right: 2px;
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

.form-input.is-date {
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

.form-input.is-date:focus {
  border-color: #5d87b5;
}

.form-error {
  margin: 0;
  font-size: 12px;
  color: #d66a6a;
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
