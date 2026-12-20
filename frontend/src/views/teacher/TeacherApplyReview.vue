<template>
  <!--
    TeacherApplyReview.vue：教师端 → 档案申请审批
    - 权限：仅 teacher 角色，数据严格限定在 taughtClasses（计科2201班 / 计科2403班）
    - 功能：查阅 / 导出 / 在校证明 / 转出 等非借阅类档案申请审批
    - 借阅申请走独立的 TeacherBorrowApprove 页面，数据层与 borrows 表解耦
    - 审批状态变更通过 teacherWorkspace.reviewApplication 写入 localStorage，
      同时同步到 localStorage['studentWorkspace'].applications，学生端档案申请页面可实时看到审批结果
  -->
  <div class="teacher-apply">
    <!-- ========== 页面标题 + 统计卡 ========== -->
    <div class="page-header">
      <div class="header-left">
        <h1 class="page-title">档案申请审批</h1>
        <p class="page-sub">仅展示任教班级（{{ taughtClassesText }}）学生提交的档案查阅/导出/证明申请</p>
      </div>
      <div class="stats-inline">
        <div class="stat-chip is-pending" @click="filterStatus = '待审核'">
          <span class="chip-num">{{ pendingCount }}</span>
          <span class="chip-label">待审核</span>
        </div>
        <div class="stat-chip is-done" @click="filterStatus = '通过'">
          <span class="chip-num">{{ approvedCount }}</span>
          <span class="chip-label">已通过</span>
        </div>
        <div class="stat-chip is-reject" @click="filterStatus = '驳回'">
          <span class="chip-num">{{ rejectedCount }}</span>
          <span class="chip-label">已驳回</span>
        </div>
      </div>
    </div>

    <!-- ========== 筛选 ========== -->
    <div class="filter-bar">
      <div class="filter-item">
        <label class="filter-label">申请类型</label>
        <select class="filter-select" v-model="filterType">
          <option value="">全部类型</option>
          <option v-for="t in APPLY_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">班级</label>
        <select class="filter-select" v-model="filterClass">
          <option value="">全部班级</option>
          <option v-for="cls in taughtClasses" :key="cls" :value="cls">{{ cls }}</option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">审核状态</label>
        <select class="filter-select" v-model="filterStatus">
          <option value="">全部状态</option>
          <option value="待审核">待审核</option>
          <option value="通过">通过</option>
          <option value="驳回">驳回</option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">搜索</label>
        <input class="filter-input" type="text" v-model.trim="keyword" placeholder="学生姓名 / 学号" />
      </div>
      <button class="reset-btn" type="button" @click="resetFilter">重置</button>
    </div>

    <!-- ========== 申请表格 ========== -->
    <div class="table-card">
      <div class="card-head">
        <h2 class="table-title">申请列表</h2>
        <span class="result-tip">共 {{ filteredApplications.length }} 条</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>申请单号</th>
              <th>班级</th>
              <th>学生</th>
              <th>学号</th>
              <th>申请类型</th>
              <th>目标档案</th>
              <th>申请时间</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredApplications" :key="row.no" class="data-row">
              <td class="cell-no">{{ display(row.no) }}</td>
              <td>{{ display(row.className) }}</td>
              <td class="cell-owner">{{ display(row.owner) }}</td>
              <td class="cell-stu">{{ display(row.studentNo) }}</td>
              <td><span class="type-tag">{{ display(row.type) }}</span></td>
              <td class="cell-archive">{{ display(row.archiveName) || '—' }}</td>
              <td class="cell-time">{{ display(row.submitTime) }}</td>
              <td>
                <span class="status-tag" :class="statusClass(row.status)">{{ display(row.status) }}</span>
              </td>
              <td>
                <template v-if="row.status === '待审核'">
                  <button class="op-btn" type="button" @click="openReview(row)">审核</button>
                  <button class="op-btn is-plain" type="button" @click="openDetail(row)">详情</button>
                </template>
                <button v-else class="op-btn is-plain" type="button" @click="openDetail(row)">详情</button>
              </td>
            </tr>
            <tr v-if="filteredApplications.length === 0">
              <td colspan="9" class="empty-cell">暂无档案申请记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 审核弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="reviewModalVisible" class="modal-mask" @click.self="reviewModalVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">审核档案申请</h3>
            <button class="modal-close" title="关闭" @click="reviewModalVisible = false">✕</button>
          </div>
          <div class="modal-body" v-if="currentApplication">
            <div class="app-info">
              <p><strong>学生：</strong>{{ display(currentApplication.owner) }}（{{ display(currentApplication.studentNo) }}）· {{ display(currentApplication.className) }}</p>
              <p><strong>申请类型：</strong><span class="type-tag">{{ display(currentApplication.type) }}</span></p>
              <p><strong>目标档案：</strong>{{ display(currentApplication.archiveName) || '—' }}</p>
              <p><strong>申请时间：</strong>{{ display(currentApplication.submitTime) }}</p>
              <p class="note-block"><strong>申请理由：</strong>{{ display(currentApplication.reason) }}</p>
              <div v-if="currentApplication.attachments && currentApplication.attachments.length" class="attach-block">
                <strong>佐证材料：</strong>
                <button
                  v-for="(att, idx) in currentApplication.attachments"
                  :key="idx"
                  class="preview-btn mini"
                  type="button"
                  @click="openAttachmentPreview(att)"
                >📎 {{ att.name }}</button>
              </div>
            </div>
            <label class="form-label">
              {{ approveMode === 'approve' ? '审核说明（可选）' : '驳回原因（必填）' }}
            </label>
            <textarea
              class="form-textarea"
              v-model.trim="remark"
              rows="3"
              :placeholder="approveMode === 'approve' ? '请填写审核说明（可选）' : '请填写驳回原因，将同步给学生'"
            ></textarea>
            <p v-if="formError" class="form-error">{{ formError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="reviewModalVisible = false">取消</button>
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

    <!-- ========== 详情弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="detailModalVisible" class="modal-mask" @click.self="detailModalVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">申请详情 · {{ display(detailApplication?.no) }}</h3>
            <button class="modal-close" title="关闭" @click="detailModalVisible = false">✕</button>
          </div>
          <div class="modal-body" v-if="detailApplication">
            <div class="detail-list">
              <p class="detail-line"><span>申请单号</span>{{ display(detailApplication.no) }}</p>
              <p class="detail-line"><span>班级</span>{{ display(detailApplication.className) }}</p>
              <p class="detail-line"><span>学生</span>{{ display(detailApplication.owner) }}（{{ display(detailApplication.studentNo) }}）</p>
              <p class="detail-line"><span>申请类型</span>{{ display(detailApplication.type) }}</p>
              <p class="detail-line"><span>目标档案</span>{{ display(detailApplication.archiveName) || '—' }}</p>
              <p class="detail-line"><span>申请时间</span>{{ display(detailApplication.submitTime) }}</p>
              <p class="detail-line">
                <span>当前状态</span>
                <span class="status-tag" :class="statusClass(detailApplication.status)">{{ display(detailApplication.status) }}</span>
              </p>
              <p class="detail-line is-full"><span>申请理由</span>{{ display(detailApplication.reason) }}</p>
              <p v-if="detailApplication.reviewedTime" class="detail-line"><span>审批时间</span>{{ display(detailApplication.reviewedTime) }}</p>
              <p v-if="detailApplication.remark" class="detail-line is-full">
                <span>{{ detailApplication.status === '驳回' ? '驳回理由' : '审批备注' }}</span>{{ display(detailApplication.remark) }}
              </p>
              <div v-if="detailApplication.attachments && detailApplication.attachments.length" class="attach-block">
                <span>佐证材料</span>
                <button
                  v-for="(att, idx) in detailApplication.attachments"
                  :key="idx"
                  class="preview-btn mini"
                  type="button"
                  @click="openAttachmentPreview(att)"
                >📎 {{ att.name }}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== 附件预览弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="previewVisible" class="modal-mask" @click.self="previewVisible = false">
        <div class="modal-box preview-box">
          <div class="modal-header">
            <h3 class="modal-title">附件预览 · {{ display(previewAttachment?.name) }}</h3>
            <button class="modal-close" title="关闭" @click="previewVisible = false">✕</button>
          </div>
          <div class="modal-body preview-body">
            <img
              v-if="previewAttachment?.previewUrl"
              :src="previewAttachment.previewUrl"
              class="preview-img"
            />
            <div v-else class="preview-fallback">
              <p class="fallback-ico">📄</p>
              <p>附件预览暂不支持此文件类型</p>
              <p class="fallback-name">{{ display(previewAttachment?.name) }}</p>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import request from '../../utils/request.js'
import { showToast } from '../../utils/message.js'

const APPLY_TYPES = ['档案查阅', '档案导出', '在校证明', '档案转出']

const display = (v) => (v === undefined || v === null || v === '' ? '—' : v)

const teacher = computed(() => {
  try { return JSON.parse(localStorage.getItem('currentTeacher') || '{}'); } catch (error) { return {}; }
})
const taughtClasses = computed(() => Array.isArray(teacher.value.taughtClasses) ? teacher.value.taughtClasses : [])
const taughtClassesText = computed(() => taughtClasses.value.join('、') || '—')

const applications = ref([])
const loadList = async () => {
  try { applications.value = (await request.get('/applications')).list || []; } catch (e) { showToast(e.message || '加载申请失败', 'error'); }
}
onMounted(loadList)

const pendingCount = computed(() => applications.value.filter((a) => a.status === '待审核').length)
const approvedCount = computed(() => applications.value.filter((a) => a.status === '通过').length)
const rejectedCount = computed(() => applications.value.filter((a) => a.status === '驳回').length)

const filterType = ref('')
const filterClass = ref('')
const filterStatus = ref('')
const keyword = ref('')

const filteredApplications = computed(() => {
  let list = [...applications.value]
  if (filterType.value) list = list.filter((a) => a.type === filterType.value)
  if (filterClass.value) list = list.filter((a) => a.className === filterClass.value)
  if (filterStatus.value) list = list.filter((a) => a.status === filterStatus.value)
  const kw = keyword.value.trim()
  if (kw) list = list.filter((a) =>
    (a.owner && a.owner.includes(kw)) || (a.studentNo && a.studentNo.includes(kw))
  )
  list.sort((a, b) => (b.submitTime || '').localeCompare(a.submitTime || ''))
  return list
})

const resetFilter = () => { filterType.value = ''; filterClass.value = ''; filterStatus.value = ''; keyword.value = '' }

const statusClass = (status) => {
  switch (status) {
    case '待审核': return 'is-pending'
    case '通过': return 'is-done'
    case '驳回': return 'is-reject'
    default: return ''
  }
}

/* ========== 审核弹窗 ========== */
const reviewModalVisible = ref(false)
const currentApplication = ref(null)
const approveMode = ref('approve')
const remark = ref('')
const formError = ref('')

const openReview = (row) => {
  currentApplication.value = row
  approveMode.value = 'approve'
  remark.value = ''
  formError.value = ''
  reviewModalVisible.value = true
}

const submitReview = async (action) => {
  if (action === 'reject' && !remark.value.trim()) {
    formError.value = '请填写驳回原因'
    return
  }
  try {
    await request.put(`/applications/${currentApplication.value.no}/review`, {
      action,
      remark: remark.value.trim()
    })
    showToast(
      `申请已${action === 'approve' ? '通过' : '驳回'}，已同步通知学生`,
      action === 'approve' ? 'success' : 'info'
    )
    reviewModalVisible.value = false
    await loadList()
  } catch (e) {
    formError.value = e.message || '审核失败，申请状态可能已变更'
  }
}

/* ========== 详情弹窗 ========== */
const detailModalVisible = ref(false)
const detailApplication = ref(null)

const openDetail = (row) => {
  detailApplication.value = row
  detailModalVisible.value = true
}

/* ========== 附件预览 ========== */
const previewVisible = ref(false)
const previewAttachment = ref(null)

const openAttachmentPreview = (att) => {
  previewAttachment.value = att
  previewVisible.value = true
}
</script>

<style scoped>
.teacher-apply { display: flex; flex-direction: column; gap: 16px; max-width: 1200px; }

/* === 页面标题 + 统计卡 === */
.page-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 22px 28px; gap: 20px;
  background: linear-gradient(135deg, #6e94bd 0%, #5d87b5 55%, #4f7aa8 100%);
  border-radius: 10px; color: #fff;
  box-shadow: 0 4px 18px rgba(93, 135, 181, 0.25);
}
.header-left { flex: 1; min-width: 0; }
.page-title { margin: 0 0 6px; font-size: 19px; font-weight: 600; }
.page-sub { margin: 0; font-size: 13px; opacity: 0.9; }

.stats-inline { display: flex; gap: 12px; flex-shrink: 0; }
.stat-chip {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 10px 22px; min-width: 90px;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 8px; cursor: pointer;
  backdrop-filter: blur(4px);
  transition: all 0.15s;
}
.stat-chip:hover { background: rgba(255, 255, 255, 0.28); transform: translateY(-1px); }
.chip-num { font-size: 24px; font-weight: 600; line-height: 1; }
.chip-label { font-size: 11px; opacity: 0.9; margin-top: 3px; }
.stat-chip.is-pending { border-color: rgba(255, 235, 190, 0.5); }
.stat-chip.is-done { border-color: rgba(200, 240, 210, 0.5); }
.stat-chip.is-reject { border-color: rgba(255, 200, 200, 0.5); }

/* === 筛选栏 === */
.filter-bar { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 14px; padding: 18px 22px; background: #fff; border: 1px solid #e3eaf2; border-radius: 10px; }
.filter-item { display: flex; flex-direction: column; gap: 4px; }
.filter-label { font-size: 12px; color: #8496a9; }
.filter-select, .filter-input { padding: 7px 10px; font-size: 13px; color: #2c3e50; border: 1px solid #cfdce9; border-radius: 6px; outline: none; min-width: 160px; }
.filter-select:focus, .filter-input:focus { border-color: #5d87b5; }
.reset-btn { padding: 7px 18px; font-size: 13px; color: #5d87b5; background: #fff; border: 1px solid #cfdce9; border-radius: 6px; cursor: pointer; }
.reset-btn:hover { color: #fff; background: #5d87b5; border-color: #5d87b5; }

/* === 表格 === */
.table-card { padding: 20px 24px; background: #fff; border: 1px solid #e3eaf2; border-radius: 10px; }
.card-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.table-title { margin: 0; font-size: 15px; font-weight: 600; color: #2b4a6f; }
.result-tip { font-size: 12px; color: #8496a9; }

.table-wrap { overflow-x: auto; border: 1px solid #e3eaf2; border-radius: 8px; }
.data-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.data-table th { padding: 11px 12px; text-align: left; font-weight: 500; font-size: 12px; color: #6e83a0; background: #f2f5f9; border-bottom: 1px solid #e3eaf2; white-space: nowrap; }
.data-table td { padding: 11px 12px; color: #2c3e50; border-bottom: 1px solid #eef3f8; vertical-align: middle; }
.data-row:hover { background: #f7fafd; }

.cell-no { font-family: monospace; font-size: 12px; color: #6e83a0; }
.cell-owner { color: #5d87b5; font-weight: 500; }
.cell-stu { color: #5d87b5; font-family: monospace; font-size: 12px; }
.cell-archive { color: #2b4a6f; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cell-time { color: #8496a9; white-space: nowrap; font-size: 12px; }

.type-tag { display: inline-block; padding: 2px 8px; font-size: 11px; color: #5d87b5; background: #eaf1f8; border-radius: 4px; }

.status-tag { display: inline-block; padding: 2px 10px; font-size: 12px; border-radius: 10px; white-space: nowrap; }
.status-tag.is-pending { color: #c99a4b; background: #faf3e6; }
.status-tag.is-done { color: #4d8a6d; background: #e8f4ec; }
.status-tag.is-reject { color: #d66a6a; background: #faecec; }

.op-btn { padding: 4px 12px; font-size: 12px; color: #fff; background: #5d87b5; border: none; border-radius: 4px; cursor: pointer; margin-right: 6px; }
.op-btn:hover { background: #4f7aa8; }
.op-btn.is-plain { color: #5d87b5; background: #fff; border: 1px solid #cfdce9; }
.op-btn.is-plain:hover { background: #eaf1f8; border-color: #5d87b5; }

.empty-cell { text-align: center; color: #a6b4c4; padding: 30px 0 !important; }

/* === 通用弹窗 === */
.modal-mask { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(43, 74, 111, 0.4); z-index: 1000; }
.modal-box { width: 560px; max-width: 92vw; background: #fff; border-radius: 10px; box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25); }
.modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid #eef3f8; }
.modal-title { margin: 0; font-size: 15px; color: #2b4a6f; }
.modal-close { padding: 0; font-size: 14px; color: #a6b4c4; background: none; border: none; cursor: pointer; }
.modal-body { padding: 18px 20px; max-height: 65vh; overflow-y: auto; }

.app-info { font-size: 13px; color: #4a5b70; margin-bottom: 14px; line-height: 1.7; }
.app-info p { margin: 4px 0; }
.note-block { padding: 8px 10px; background: #f7fafd; border-left: 3px solid #5d87b5; border-radius: 4px; }

.attach-block { margin-top: 8px; }
.attach-block strong { color: #4a5b70; font-size: 13px; display: block; margin-bottom: 6px; }
.attach-block span { color: #6e83a0; font-size: 13px; margin-right: 10px; }

.preview-btn {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 10px; font-size: 12px; color: #5d87b5;
  background: #eaf1f8; border: 1px solid #d4e2f0; border-radius: 4px;
  cursor: pointer; white-space: nowrap; margin: 3px 6px 3px 0;
}
.preview-btn:hover { background: #5d87b5; color: #fff; border-color: #5d87b5; }
.preview-btn.mini { padding: 3px 8px; font-size: 11px; }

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

/* === 详情列表 === */
.detail-list { display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: 13px; color: #4a5b70; }
.detail-line { margin: 0; }
.detail-line span { display: inline-block; min-width: 70px; color: #8496a9; margin-right: 6px; }
.detail-line.is-full { width: 100%; }

/* === 附件预览弹窗 === */
.preview-box { width: 640px; max-width: 94vw; }
.preview-body { text-align: center; max-height: 70vh; overflow: auto; background: #f7fafd; padding: 16px; }
.preview-img { max-width: 100%; max-height: 60vh; border-radius: 6px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08); }
.preview-fallback { padding: 40px 20px; color: #8496a9; font-size: 13px; }
.fallback-ico { font-size: 48px; margin: 0 0 10px; }
.fallback-name { font-family: monospace; font-size: 12px; margin-top: 6px; }

.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.2s; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }
</style>
