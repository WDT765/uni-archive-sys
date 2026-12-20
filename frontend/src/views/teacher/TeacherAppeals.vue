<template>
  <!--
    TeacherAppeals.vue：教师端 → 成绩申诉处理
    - 权限：仅 teacher 角色，数据严格限定在 taughtClasses（计科2201班 / 计科2403班）
    - 内容：状态筛选 + 申诉列表 + 审批弹窗（通过 / 驳回 + 批复备注）
    - 审批状态变更通过 teacherWorkspace.reviewAppeal 写入 localStorage，跨页面共享
  -->
  <div class="teacher-appeals">
    <!-- ========== 页面标题 ========== -->
    <div class="page-header">
      <h1 class="page-title">成绩申诉处理</h1>
      <p class="page-sub">共 {{ appeals.length }} 条申诉 · 其中 {{ pendingCount }} 条待处理</p>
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
          <option value="待处理">待处理</option>
          <option value="已回复">已回复</option>
          <option value="驳回">驳回</option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">关键字</label>
        <input class="filter-input" type="text" v-model.trim="keyword" placeholder="学生 / 课程" />
      </div>
      <button class="reset-btn" type="button" @click="resetFilter">重置</button>
    </div>

    <!-- ========== 申诉表格 ========== -->
    <div class="table-card">
      <div class="card-head">
        <h2 class="table-title">申诉列表</h2>
        <span class="result-tip">共 {{ filteredAppeals.length }} 条</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>申诉单号</th>
              <th>班级</th>
              <th>学生</th>
              <th>学号</th>
              <th>课程</th>
              <th>原成绩</th>
              <th>申诉内容</th>
              <th>提交时间</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredAppeals" :key="row.no" class="data-row">
              <td class="cell-no">{{ display(row.no) }}</td>
              <td>{{ display(row.className) }}</td>
              <td class="cell-owner">{{ display(row.owner) }}</td>
              <td class="cell-no">{{ display(row.studentNo) }}</td>
              <td>{{ display(row.course) }}</td>
              <td class="cell-score">{{ display(row.score) }}</td>
              <td class="cell-detail" :title="display(row.reason)">{{ display(row.reason) }}</td>
              <td class="cell-time">{{ display(row.submitTime) }}</td>
              <td>
                <span class="status-tag" :class="statusClass(row.status)">{{ display(row.status) }}</span>
              </td>
              <td>
                <button
                  v-if="row.status === '待处理'"
                  class="op-btn"
                  @click="openApprove(row)"
                >审批</button>
                <span v-else class="cell-reviewed">
                  {{ row.teacherRemark ? '已批复' : '—' }}
                </span>
              </td>
            </tr>
            <tr v-if="filteredAppeals.length === 0">
              <td colspan="10" class="empty-cell">暂无成绩申诉记录</td>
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
            <h3 class="modal-title">审批成绩申诉</h3>
            <button class="modal-close" title="关闭" @click="modalVisible = false">✕</button>
          </div>
          <div class="modal-body" v-if="currentAppeal">
            <div class="appeal-info">
              <p><strong>申诉单号：</strong>{{ display(currentAppeal.no) }}</p>
              <p><strong>学生：</strong>{{ display(currentAppeal.owner) }}（{{ display(currentAppeal.studentNo) }}）· {{ display(currentAppeal.className) }}</p>
              <p><strong>课程 / 原成绩：</strong>{{ display(currentAppeal.course) }} / {{ display(currentAppeal.score) }}</p>
              <p class="reason-block">
                <strong>申诉内容：</strong>{{ display(currentAppeal.reason) }}
              </p>
            </div>
            <label class="form-label">批复备注（必填）</label>
            <textarea
              class="form-textarea"
              v-model.trim="remark"
              rows="3"
              :placeholder="approveMode === 'approve' ? '请填写批复说明（将同步给学生）' : '请填写驳回原因'"
            ></textarea>
            <p v-if="formError" class="form-error">{{ formError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="modalVisible = false">取消</button>
            <button
              class="modal-btn is-reject"
              :disabled="approveMode !== 'reject'"
              @click="submitReview('reject')"
            >驳回</button>
            <button
              class="modal-btn"
              :disabled="approveMode !== 'approve'"
              @click="submitReview('approve')"
            >通过</button>
          </div>
          <!-- 底部两模式切换按钮 -->
          <div class="modal-switch">
            <button
              class="switch-btn"
              :class="{ 'is-active': approveMode === 'approve' }"
              type="button"
              @click="approveMode = 'approve'; formError = ''"
            >✅ 通过</button>
            <button
              class="switch-btn"
              :class="{ 'is-active': approveMode === 'reject' }"
              type="button"
              @click="approveMode = 'reject'; formError = ''"
            >❌ 驳回</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 教师端成绩申诉审批逻辑（后端联调版）
 */
import { ref, computed, onMounted } from 'vue'
import request from '../../utils/request.js'
import { showToast } from '../../utils/message.js'

const display = (v) => (v === undefined || v === null || v === '' ? '—' : v)

/** 当前教师 */
const teacher = computed(() => {
  try { return JSON.parse(localStorage.getItem('currentTeacher') || '{}'); } catch (error) { return {}; }
})
/** 任教班级 */
const taughtClasses = computed(() => Array.isArray(teacher.value.taughtClasses) ? teacher.value.taughtClasses : [])

/** 申诉列表：后端已按任教班级过滤 */
const appeals = ref([])
const loadList = async () => {
  try { appeals.value = (await request.get('/appeals')).list || []; } catch (e) { showToast(e.message || '加载申诉失败', 'error'); }
}
onMounted(loadList)
const pendingCount = computed(() => appeals.value.filter((a) => a.status === '待处理').length)

/** 筛选条件 */
const filterClass = ref('')
const filterStatus = ref('')
const keyword = ref('')

const filteredAppeals = computed(() => {
  let list = [...appeals.value]
  if (filterClass.value) list = list.filter((a) => a.className === filterClass.value)
  if (filterStatus.value) list = list.filter((a) => a.status === filterStatus.value)
  const kw = keyword.value.trim()
  if (kw) list = list.filter((a) => (a.owner && a.owner.includes(kw)) || (a.course && a.course.includes(kw)))
  list.sort((a, b) => (b.submitTime || '').localeCompare(a.submitTime || ''))
  return list
})

const resetFilter = () => { filterClass.value = ''; filterStatus.value = ''; keyword.value = '' }

/** 状态颜色类 */
const statusClass = (status) => {
  switch (status) {
    case '待处理': return 'is-pending'
    case '已回复': return 'is-done'
    case '驳回': return 'is-reject'
    default: return ''
  }
}

/* ========== 审批弹窗 ========== */
const modalVisible = ref(false)
const currentAppeal = ref(null)
const approveMode = ref('approve')
const remark = ref('')
const formError = ref('')

const openApprove = (row) => {
  currentAppeal.value = row
  approveMode.value = 'approve'
  remark.value = ''
  formError.value = ''
  modalVisible.value = true
}

const submitReview = async (action) => {
  if (!remark.value.trim()) {
    formError.value = approveMode.value === 'approve' ? '请填写批复说明' : '请填写驳回原因'
    return
  }
  try {
    await request.put(`/appeals/${currentAppeal.value.no}/review`, {
      action,
      remark: remark.value.trim()
    })
    showToast(
      `申诉已${action === 'approve' ? '通过' : '驳回'}`,
      action === 'approve' ? 'success' : 'info'
    )
    modalVisible.value = false
    await loadList()
  } catch (e) {
    formError.value = e.message || '审批失败，申诉状态可能已变更'
  }
}
</script>

<style scoped>
.teacher-appeals { display: flex; flex-direction: column; gap: 16px; max-width: 1200px; }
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
.cell-score { color: #5d87b5; font-weight: 600; }
.cell-detail { max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #6e83a0; }
.cell-time { color: #8496a9; white-space: nowrap; font-size: 12px; }
.cell-reviewed { font-size: 12px; color: #a6b4c4; }

.status-tag { display: inline-block; padding: 2px 10px; font-size: 12px; border-radius: 10px; white-space: nowrap; }
.status-tag.is-pending { color: #c99a4b; background: #faf3e6; }
.status-tag.is-done { color: #4d8a6d; background: #e8f4ec; }
.status-tag.is-reject { color: #d66a6a; background: #faecec; }

.op-btn { padding: 4px 12px; font-size: 12px; color: #fff; background: #5d87b5; border: none; border-radius: 4px; cursor: pointer; }
.op-btn:hover { background: #4f7aa8; }

.empty-cell { text-align: center; color: #a6b4c4; padding: 30px 0 !important; }

/* 弹窗 */
.modal-mask { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(43, 74, 111, 0.4); z-index: 1000; }
.modal-box { width: 500px; max-width: 92vw; background: #fff; border-radius: 10px; box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25); }
.modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid #eef3f8; }
.modal-title { margin: 0; font-size: 15px; color: #2b4a6f; }
.modal-close { padding: 0; font-size: 14px; color: #a6b4c4; background: none; border: none; cursor: pointer; }
.modal-body { padding: 18px 20px; }
.appeal-info { font-size: 13px; color: #4a5b70; margin-bottom: 14px; line-height: 1.7; }
.appeal-info p { margin: 4px 0; }
.reason-block { padding: 8px 10px; background: #f7fafd; border-left: 3px solid #5d87b5; border-radius: 4px; }
.form-label { display: block; margin-bottom: 6px; font-size: 13px; color: #6e83a0; }
.form-textarea { width: 100%; padding: 8px 10px; font-size: 13px; color: #2c3e50; border: 1px solid #cfdce9; border-radius: 6px; outline: none; resize: vertical; font-family: inherit; line-height: 1.6; box-sizing: border-box; }
.form-textarea:focus { border-color: #5d87b5; }
.form-error { margin: 6px 0 0; font-size: 12px; color: #d66a6a; }
.modal-footer { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 20px; border-top: 1px solid #eef3f8; }
.modal-btn { padding: 7px 20px; font-size: 13px; color: #fff; background: #5d87b5; border: 1px solid #5d87b5; border-radius: 6px; cursor: pointer; }
.modal-btn.is-plain { color: #5d87b5; background: #fff; border-color: #cfdce9; }
.modal-btn.is-reject { color: #d66a6a; background: #fff; border-color: #d66a6a; }
.modal-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.modal-switch { display: flex; gap: 8px; padding: 0 20px 14px; }
.switch-btn { flex: 1; padding: 6px 0; font-size: 12px; background: #f2f5f9; border: 1px solid #e3eaf2; border-radius: 4px; cursor: pointer; color: #6e83a0; }
.switch-btn.is-active { background: #eaf1f8; border-color: #5d87b5; color: #5d87b5; }
.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.2s; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }
</style>
