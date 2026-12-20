<template>
  <!--
    Borrow.vue：档案借阅管理页面
    - 角色权限（行级数据过滤 + 按钮显隐）：
      · user：只能看到自己发起的借阅记录（applicant === 登录用户名），可发起申请，无审批按钮
      · admin：可看到全部借阅记录，可审批（通过/驳回）、可办理归还
    - 面包屑由 Layout 自动展示"首页 / 借阅管理"
  -->
  <div class="borrow-page">
    <div class="table-card">
      <!-- 顶部标题：admin=借阅管理 / user=我的借阅记录 -->
      <h2 class="page-title">{{ isAdmin ? '借阅管理' : '我的借阅记录' }}</h2>

      <!-- 工具栏：说明 + 发起借阅 -->
      <div class="toolbar">
        <span class="toolbar-tip">
          {{ isAdmin ? '共 ' + total + ' 条借阅记录（全部用户）' : '共 ' + total + ' 条借阅记录（仅本人发起）' }}
        </span>
        <button class="apply-btn" @click="applyVisible = true">发起借阅申请</button>
      </div>

      <!-- 借阅记录表格 -->
      <div class="table-wrap" style="overflow-x: auto">
        <table class="borrow-table">
          <thead>
            <tr>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>申请人</th>
              <th>申请时间</th>
              <th>应归还时间</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in pageList" :key="row.id">
              <td>{{ row.archiveNo }}</td>
              <td class="cell-ellipsis" :title="row.archiveName">{{ row.archiveName }}</td>
              <td>{{ row.applicant }}{{ row.applicantName ? ' / ' + row.applicantName : '' }}</td>
              <td>{{ row.applyTime }}</td>
              <td>{{ row.dueTime || '—' }}</td>
              <td>
                <span class="status-tag" :class="statusClass(row.status)">{{ row.status }}</span>
              </td>
              <td>
                <!-- 审批按钮：仅 admin 且记录为"待审批"（user 不可审批他人借阅） -->
                <template v-if="isAdmin && row.status === '待审批'">
                  <button class="op-btn is-approve" @click="handleReview(row, true)">通过</button>
                  <button class="op-btn is-reject" @click="handleReview(row, false)">驳回</button>
                </template>
                <!-- 归还：仅 admin 且记录为"借出中" -->
                <button v-if="isAdmin && row.status === '借出中'" class="op-btn is-return" @click="handleReturn(row)">
                  归还
                </button>
                <!-- user 无操作按钮时的提示 -->
                <span v-if="!isAdmin" class="no-op">—</span>
              </td>
            </tr>
            <!-- 空数据 -->
            <tr v-if="pageList.length === 0">
              <td colspan="7" class="empty-cell">
                <div class="empty-state">
                  <svg class="empty-icon" viewBox="0 0 24 24" width="34" height="34"><path d="M4 5h11l5 5v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" fill="#e3eaf2"/><path d="M15 5v5h5z" fill="#cfdce9"/></svg>
                  <p class="empty-text">暂无借阅记录</p>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 分页 -->
      <div class="pager">
        <button class="pager-btn" :disabled="page === 1" @click="page--">上一页</button>
        <span
          v-for="p in totalPages"
          :key="p"
          class="pager-num"
          :class="{ 'is-active': p === page }"
          @click="page = p"
        >{{ p }}</span>
        <button class="pager-btn" :disabled="page === totalPages" @click="page++">下一页</button>
      </div>
    </div>

    <!-- 发起借阅申请弹窗：从自己可见的档案中选择 -->
    <Transition name="modal-fade">
      <div v-if="applyVisible" class="modal-mask" @click.self="applyVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">发起借阅申请</h3>
            <button class="modal-close" @click="applyVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <p class="apply-tip">请选择要借阅的档案（{{ isAdmin ? '全部档案' : '仅限本人名下档案' }}）：</p>
            <select class="form-input" v-model="applyArchiveNo">
              <option v-for="a in visibleArchives" :key="a.archiveNo" :value="a.archiveNo">
                {{ a.archiveNo }} - {{ a.archiveName }}
              </option>
            </select>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="applyVisible = false">取消</button>
            <button class="modal-btn" @click="handleApply">提交申请</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * Borrow.vue 借阅管理逻辑（后端联调版）
 * - admin：GET /api/borrow 全量，可审批通过/驳回、办理归还
 * - user：GET /api/borrow 行级过滤本人记录，可发起申请
 * - 状态：后端 status=通过 在列表中显示为「借出中」，保持原 UI 语义
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { isAdmin as checkAdmin } from '@/utils/permission'
import { showToast } from '../utils/message.js'

const isAdmin = computed(() => checkAdmin())
const userName = localStorage.getItem('userName') || ''

const borrowList = ref([])
const archiveOptions = ref([])

const displayStatus = (status) =>
  ({ 待审批: '待审批', 通过: '借出中', 驳回: '已驳回', 已归还: '已归还' }[status] || status)

const loadList = async () => {
  try {
    const [borrowData, archiveData] = await Promise.all([
      request.get('/borrow'),
      request.get('/archive', { params: { page: 1, size: 1000 } })
    ])
    borrowList.value = (borrowData.list || []).map((r) => ({
      ...r,
      rawStatus: r.status,
      status: displayStatus(r.status)
    }))
    archiveOptions.value = archiveData.list || []
  } catch (e) {
    showToast(e.message || '加载借阅记录失败', 'error')
  }
}
onMounted(loadList)

const visibleBorrows = computed(() => borrowList.value)
const total = computed(() => visibleBorrows.value.length)

/* ---------- 分页（每页 10 条） ---------- */
const PAGE_SIZE = 10
const page = ref(1)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const pageList = computed(() =>
  visibleBorrows.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE)
)

/* ---------- 可申请档案：后端已按角色行级过滤 ---------- */
const visibleArchives = computed(() => archiveOptions.value)

/* ---------- 发起申请 ---------- */
const applyVisible = ref(false)
const applyArchiveNo = ref('')

const handleApply = async () => {
  if (!applyArchiveNo.value) return showToast('请选择要借阅的档案', 'warning')
  const archive = visibleArchives.value.find((a) => a.archiveNo === applyArchiveNo.value)
  if (!archive) return
  try {
    await request.post('/borrow', {
      archiveNo: archive.archiveNo,
      archiveName: archive.archiveName,
      purpose: '本人发起借阅申请'
    })
    page.value = 1
    applyVisible.value = false
    applyArchiveNo.value = ''
    showToast('借阅申请已提交，等待管理员审批', 'success')
    await loadList()
  } catch (e) {
    showToast(e.message || '提交申请失败', 'error')
  }
}

/* ---------- 审批（仅 admin） ---------- */
const handleReview = async (row, approve) => {
  try {
    await request.post(`/borrow/${row.no}/review`, {
      action: approve ? 'approve' : 'reject',
      remark: approve ? '' : '管理员驳回'
    })
    showToast(approve ? '已通过该借阅申请' : '已驳回该借阅申请', 'success')
    await loadList()
  } catch (e) {
    showToast(e.message || '审批失败', 'error')
  }
}

/* ---------- 归还（仅 admin） ---------- */
const handleReturn = async (row) => {
  try {
    await request.post(`/borrow/${row.no}/review`, { action: 'returned' })
    showToast('归还办理成功', 'success')
    await loadList()
  } catch (e) {
    showToast(e.message || '归还失败', 'error')
  }
}

const statusClass = (s) =>
  ({ 待审批: 'is-pending', 借出中: 'is-borrowed', 已归还: 'is-archived', 已驳回: 'is-rejected' }[s] || '')
</script>

<style scoped>
.borrow-page {
  position: relative;
}

/* 顶部页面标题 */
.page-title {
  margin: 0 0 16px;
  font-size: 18px;
  font-weight: 600;
  color: #2b4a6f;
}

.table-card {
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
  padding: 18px 20px;
}

/* 工具栏 */
.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.toolbar-tip {
  font-size: 13px;
  color: #6e94bd;
  margin-right: auto;
}

.apply-btn {
  padding: 8px 18px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border-radius: 6px;
}

.apply-btn:hover {
  background: #6e94bd;
}

/* 表格 */
.borrow-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  min-width: 700px;
}

.borrow-table th {
  text-align: left;
  padding: 10px 12px;
  background: #f0f5fa;
  color: #8496a9;
  font-weight: 500;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.borrow-table td {
  padding: 11px 12px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
  white-space: nowrap;
}

.borrow-table tbody tr:hover {
  background: #eef3f8;
}

/* 状态标签 */
.status-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 12px;
  color: #fff;
}

.status-tag.is-pending {
  background: #c99a4b;
}

.status-tag.is-borrowed {
  background: #8a9bb0;
}

.status-tag.is-archived {
  background: #5d87b5;
}

.status-tag.is-rejected {
  background: #d66a6a;
}

/* 操作按钮 */
.op-btn {
  padding: 4px 12px;
  margin-right: 6px;
  font-size: 12px;
  border: none;
  border-radius: 4px;
  color: #fff;
  cursor: pointer;
}

.op-btn:hover {
  opacity: 0.85;
}

.op-btn.is-approve {
  background: #6da287;
}

.op-btn.is-reject {
  background: #d66a6a;
}

.op-btn.is-return {
  background: #5d87b5;
}

.no-op {
  color: #c0ccdb;
}

/* 空状态 */
.empty-cell {
  padding: 40px 0 !important;
  text-align: center;
  color: #a6b4c4;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.empty-text {
  margin: 0;
  font-size: 13px;
}

/* 分页 */
.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding-top: 16px;
}

.pager-btn {
  padding: 6px 14px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
}

.pager-btn:disabled {
  color: #c0ccdb;
  cursor: not-allowed;
}

.pager-num {
  min-width: 28px;
  padding: 5px 0;
  text-align: center;
  font-size: 12px;
  color: #5a6b80;
  border-radius: 6px;
  cursor: pointer;
}

.pager-num.is-active {
  color: #fff;
  background: #5d87b5;
}

/* 申请弹窗 */
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(43, 74, 111, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.modal-box {
  width: 440px;
  max-width: calc(100vw - 32px);
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 8px 30px rgba(43, 74, 111, 0.25);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 22px;
  border-bottom: 1px solid #eef3f8;
}

.modal-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.modal-close {
  padding: 2px 8px;
  color: #8496a9;
  background: transparent;
  border: none;
  cursor: pointer;
}

.modal-body {
  padding: 14px 22px;
}

.apply-tip {
  margin: 0 0 10px;
  font-size: 13px;
  color: #4a5b70;
}

.form-input {
  width: 100%;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
}

.form-input:focus {
  border-color: #5d87b5;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 22px 18px;
}

.modal-btn {
  padding: 7px 22px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

.modal-btn.is-plain {
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
}
</style>
