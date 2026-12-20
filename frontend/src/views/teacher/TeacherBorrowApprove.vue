<template>
  <!--
    TeacherBorrowApprove.vue：教师端 → 档案借阅审批
    - 权限：仅 teacher 角色，数据严格限定在 taughtClasses（计科2201班 / 计科2403班）
    - 内容：状态 / 班级 / 关键字 三级筛选 + 借阅列表 + 审批弹窗
    - 状态流转：待审批 → 通过/驳回；通过 → 已归还（标记归还）
    - 审批状态变更通过 teacherWorkspace.reviewBorrow 写入 localStorage
  -->
  <div class="teacher-borrow">
    <!-- ========== 页面标题 ========== -->
    <div class="page-header">
      <h1 class="page-title">档案借阅审批</h1>
      <p class="page-sub">共 {{ borrows.length }} 条申请 · 其中 {{ pendingCount }} 条待审批</p>
    </div>

    <!-- ========== 筛选 ========== -->
    <div class="filter-bar">
      <div class="filter-item">
        <label class="filter-label">班级</label>
        <select class="filter-select" v-model="filterClass">
          <option value="">全部班级</option>
          <option v-for="cls in taughtClasses" :key="cls" :value="cls">{{ cls }}</option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">状态</label>
        <select class="filter-select" v-model="filterStatus">
          <option value="">全部状态</option>
          <option value="待审批">待审批</option>
          <option value="通过">通过</option>
          <option value="驳回">驳回</option>
          <option value="已归还">已归还</option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">关键字</label>
        <input class="filter-input" type="text" v-model.trim="keyword" placeholder="学生 / 档案名称" />
      </div>
      <button class="reset-btn" type="button" @click="resetFilter">重置</button>
    </div>

    <!-- ========== 借阅表格 ========== -->
    <div class="table-card">
      <div class="card-head">
        <h2 class="table-title">借阅申请列表</h2>
        <span class="result-tip">共 {{ filteredBorrows.length }} 条</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>申请编号</th>
              <th>班级</th>
              <th>学生</th>
              <th>学号</th>
              <th>档案名称</th>
              <th>借阅原因</th>
              <th>预计归还</th>
              <th>提交时间</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredBorrows" :key="row.no" class="data-row">
              <td class="cell-no">{{ display(row.no) }}</td>
              <td>{{ display(row.className) }}</td>
              <td class="cell-owner">{{ display(row.owner) }}</td>
              <td class="cell-no">{{ display(row.studentNo) }}</td>
              <td class="cell-name">{{ display(row.archiveName) }}</td>
              <td class="cell-detail" :title="display(row.reason)">{{ display(row.reason) }}</td>
              <td class="cell-date">{{ display(row.expectedReturnTime) }}</td>
              <td class="cell-time">{{ display(row.submitTime) }}</td>
              <td>
                <span class="status-tag" :class="statusClass(row.status)">{{ display(row.status) }}</span>
              </td>
              <td>
                <!-- 待审批：可通过 / 驳回 -->
                <template v-if="row.status === '待审批'">
                  <button class="op-btn" @click="openReview(row, 'approve')">通过</button>
                  <button class="op-btn is-danger" @click="openReview(row, 'reject')">驳回</button>
                </template>
                <!-- 通过：可标记已归还 -->
                <template v-else-if="row.status === '通过'">
                  <button class="op-btn is-return" @click="openReview(row, 'returned')">标记归还</button>
                </template>
                <!-- 已归还 / 驳回：只读 -->
                <span v-else class="cell-reviewed">{{ row.remark ? '已批复' : '—' }}</span>
              </td>
            </tr>
            <tr v-if="filteredBorrows.length === 0">
              <td colspan="10" class="empty-cell">暂无借阅申请记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 审批弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="modalVisible" class="modal-mask" @click.self="modalVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">{{ modalTitle }}</h3>
            <button class="modal-close" title="关闭" @click="modalVisible = false">✕</button>
          </div>
          <div class="modal-body" v-if="currentBorrow">
            <div class="borrow-info">
              <p><strong>申请编号：</strong>{{ display(currentBorrow.no) }}</p>
              <p><strong>学生：</strong>{{ display(currentBorrow.owner) }}（{{ display(currentBorrow.studentNo) }}）· {{ display(currentBorrow.className) }}</p>
              <p><strong>档案名称：</strong>{{ display(currentBorrow.archiveName) }}</p>
              <p><strong>预计归还：</strong>{{ display(currentBorrow.expectedReturnTime) }}</p>
              <p class="reason-block">
                <strong>借阅原因：</strong>{{ display(currentBorrow.reason) }}
              </p>
            </div>
            <label class="form-label">{{ remarkLabel }}</label>
            <textarea
              class="form-textarea"
              v-model.trim="remark"
              rows="3"
              :placeholder="remarkPlaceholder"
            ></textarea>
            <p v-if="formError" class="form-error">{{ formError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="modalVisible = false">取消</button>
            <button class="modal-btn" :class="actionBtnClass" @click="submitReview">
              {{ actionBtnText }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 教师端档案借阅审批逻辑（后端联调版）
 * - 状态流转：待审批 → 通过/驳回；通过 → 已归还
 * - 列表与审批均走后端接口；可见范围由后端按任教班级过滤
 */
import { ref, computed, onMounted } from 'vue'
import request from '../../utils/request.js'
import { showToast } from '../../utils/message.js'

const display = (v) => (v === undefined || v === null || v === '' ? '—' : v)

/** 当前教师（从登录态读取，仅用于页面展示） */
const teacher = computed(() => {
  try { return JSON.parse(localStorage.getItem('currentTeacher') || '{}'); } catch (error) { return {}; }
})
/** 任教班级 */
const taughtClasses = computed(() =>
  Array.isArray(teacher.value.taughtClasses) ? teacher.value.taughtClasses : []
)

/** 借阅列表：后端已按任教班级过滤 */
const borrowList = ref([])
const loadList = async () => {
  try {
    const data = await request.get('/borrow')
    borrowList.value = data.list || []
  } catch (e) {
    showToast(e.message || '加载借阅申请失败', 'error')
  }
}
onMounted(loadList)

const borrows = computed(() => borrowList.value)
const pendingCount = computed(() => borrows.value.filter((b) => b.status === '待审批').length)

/** 筛选条件 */
const filterClass = ref('')
const filterStatus = ref('')
const keyword = ref('')

const filteredBorrows = computed(() => {
  let list = [...borrows.value]
  if (filterClass.value) list = list.filter((b) => b.className === filterClass.value)
  if (filterStatus.value) list = list.filter((b) => b.status === filterStatus.value)
  const kw = keyword.value.trim()
  if (kw) list = list.filter((b) => (b.owner && b.owner.includes(kw)) || (b.archiveName && b.archiveName.includes(kw)))
  list.sort((a, b) => (b.submitTime || '').localeCompare(a.submitTime || ''))
  return list
})

const resetFilter = () => { filterClass.value = ''; filterStatus.value = ''; keyword.value = '' }

/** 状态颜色类 */
const statusClass = (status) => {
  switch (status) {
    case '待审批': return 'is-pending'
    case '通过': return 'is-done'
    case '驳回': return 'is-reject'
    case '已归还': return 'is-returned'
    default: return ''
  }
}

/* ========== 审批弹窗 ========== */
const modalVisible = ref(false)
const currentBorrow = ref(null)
const currentAction = ref('approve') // approve | reject | returned
const remark = ref('')
const formError = ref('')

/** 弹窗动态文案 */
const modalTitle = computed(() => {
  if (currentAction.value === 'approve') return '通过借阅申请'
  if (currentAction.value === 'reject') return '驳回借阅申请'
  return '标记档案已归还'
})
const remarkLabel = computed(() => {
  if (currentAction.value === 'approve') return '审批备注（可选）'
  if (currentAction.value === 'reject') return '驳回原因（必填）'
  return '归还备注（可选）'
})
const remarkPlaceholder = computed(() => {
  if (currentAction.value === 'approve') return '请填写审批意见（可选）'
  if (currentAction.value === 'reject') return '请填写驳回原因，将同步给学生'
  return '请填写归还情况说明（可选）'
})
const actionBtnText = computed(() => {
  if (currentAction.value === 'approve') return '确认通过'
  if (currentAction.value === 'reject') return '确认驳回'
  return '确认归还'
})
const actionBtnClass = computed(() => {
  if (currentAction.value === 'reject') return 'is-reject'
  if (currentAction.value === 'returned') return 'is-return'
  return ''
})

const openReview = (row, action) => {
  currentBorrow.value = row
  currentAction.value = action
  remark.value = ''
  formError.value = ''
  modalVisible.value = true
}

const submitReview = async () => {
  if (currentAction.value === 'reject' && !remark.value.trim()) {
    formError.value = '请填写驳回原因'
    return
  }
  const actionLabel = { approve: '通过', reject: '驳回', returned: '标记归还' }[currentAction.value]
  try {
    await request.post(`/borrow/${currentBorrow.value.no}/review`, {
      action: currentAction.value,
      remark: remark.value.trim()
    })
    showToast(`借阅申请已${actionLabel}`, 'success')
    modalVisible.value = false
    await loadList()
  } catch (e) {
    formError.value = e.message || '操作失败，状态已变更或无权限'
  }
}
</script>

<style scoped>
.teacher-borrow { display: flex; flex-direction: column; gap: 16px; max-width: 1200px; }
.page-header { padding: 20px 24px; background: linear-gradient(135deg, #6e94bd 0%, #5d87b5 55%, #4f7aa8 100%); border-radius: 10px; color: #fff; }
.page-title { margin: 0 0 6px; font-size: 19px; font-weight: 600; }
.page-sub { margin: 0; font-size: 13px; opacity: 0.9; }

.filter-bar { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 14px; padding: 18px 22px; background: #fff; border: 1px solid #e3eaf2; border-radius: 10px; }
.filter-item { display: flex; flex-direction: column; gap: 4px; }
.filter-label { font-size: 12px; color: #8496a9; }
.filter-select, .filter-input { padding: 7px 10px; font-size: 13px; color: #2c3e50; border: 1px solid #cfdce9; border-radius: 6px; outline: none; min-width: 180px; }
.filter-select:focus, .filter-input:focus { border-color: #5d87b5; }
.reset-btn { padding: 7px 18px; font-size: 13px; color: #5d87b5; background: #fff; border: 1px solid #cfdce9; border-radius: 6px; cursor: pointer; }
.reset-btn:hover { color: #fff; background: #5d87b5; border-color: #5d87b5; }

.table-card { padding: 20px 24px; background: #fff; border: 1px solid #e3eaf2; border-radius: 10px; }
.card-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.table-title { margin: 0; font-size: 15px; font-weight: 600; color: #2b4a6f; }
.result-tip { font-size: 12px; color: #8496a9; }

.table-wrap { overflow-x: auto; border: 1px solid #e3eaf2; border-radius: 8px; }
.data-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.data-table th { padding: 11px 12px; text-align: left; font-weight: 500; font-size: 12px; color: #6e83a0; background: #f2f5f9; border-bottom: 1px solid #e3eaf2; white-space: nowrap; }
.data-table td { padding: 11px 12px; color: #2c3e50; border-bottom: 1px solid #eef3f8; vertical-align: middle; }
.data-row:hover { background: #f7fafd; }
.cell-no { color: #5d87b5; font-family: monospace; font-size: 12px; }
.cell-owner { color: #5d87b5; font-weight: 500; }
.cell-name { color: #2b4a6f; font-weight: 500; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cell-detail { max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #6e83a0; }
.cell-date { color: #5d87b5; white-space: nowrap; font-size: 12px; }
.cell-time { color: #8496a9; white-space: nowrap; font-size: 12px; }
.cell-reviewed { font-size: 12px; color: #a6b4c4; }

.status-tag { display: inline-block; padding: 2px 10px; font-size: 12px; border-radius: 10px; white-space: nowrap; }
.status-tag.is-pending { color: #c99a4b; background: #faf3e6; }
.status-tag.is-done { color: #4d8a6d; background: #e8f4ec; }
.status-tag.is-reject { color: #d66a6a; background: #faecec; }
.status-tag.is-returned { color: #5d87b5; background: #eaf1f8; }

.op-btn { padding: 4px 10px; font-size: 12px; color: #fff; background: #5d87b5; border: none; border-radius: 4px; cursor: pointer; margin-right: 4px; }
.op-btn:hover { background: #4f7aa8; }
.op-btn.is-danger { background: #d66a6a; }
.op-btn.is-danger:hover { background: #b85454; }
.op-btn.is-return { background: #7aa37c; }
.op-btn.is-return:hover { background: #5f8a62; }

.empty-cell { text-align: center; color: #a6b4c4; padding: 30px 0 !important; }

/* 弹窗 */
.modal-mask { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(43, 74, 111, 0.4); z-index: 1000; }
.modal-box { width: 500px; max-width: 92vw; background: #fff; border-radius: 10px; box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25); }
.modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid #eef3f8; }
.modal-title { margin: 0; font-size: 15px; color: #2b4a6f; }
.modal-close { padding: 0; font-size: 14px; color: #a6b4c4; background: none; border: none; cursor: pointer; }
.modal-body { padding: 18px 20px; }
.borrow-info { font-size: 13px; color: #4a5b70; margin-bottom: 14px; line-height: 1.7; }
.borrow-info p { margin: 4px 0; }
.reason-block { padding: 8px 10px; background: #f7fafd; border-left: 3px solid #5d87b5; border-radius: 4px; }
.form-label { display: block; margin-bottom: 6px; font-size: 13px; color: #6e83a0; }
.form-textarea { width: 100%; padding: 8px 10px; font-size: 13px; color: #2c3e50; border: 1px solid #cfdce9; border-radius: 6px; outline: none; resize: vertical; font-family: inherit; line-height: 1.6; box-sizing: border-box; }
.form-textarea:focus { border-color: #5d87b5; }
.form-error { margin: 6px 0 0; font-size: 12px; color: #d66a6a; }
.modal-footer { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 20px; border-top: 1px solid #eef3f8; }
.modal-btn { padding: 7px 20px; font-size: 13px; color: #fff; background: #5d87b5; border: 1px solid #5d87b5; border-radius: 6px; cursor: pointer; }
.modal-btn.is-plain { color: #5d87b5; background: #fff; border-color: #cfdce9; }
.modal-btn.is-reject { color: #d66a6a; background: #fff; border-color: #d66a6a; }
.modal-btn.is-return { background: #7aa37c; border-color: #7aa37c; }
.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.2s; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }
</style>
