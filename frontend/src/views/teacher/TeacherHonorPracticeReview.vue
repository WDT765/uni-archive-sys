<template>
  <div class="honor-practice">
    <!-- ========== 页面头部 ========== -->
    <div class="page-header">
      <div class="header-left">
        <h1 class="page-title">荣誉与实践审核</h1>
        <p class="page-sub">审核任教班级学生提交的荣誉申报与实践实习材料 · 只读审核模式</p>
      </div>
      <div class="class-filter-wrap">
        <label class="switch-label">班级</label>
        <select class="switch-select" v-model="filterClass">
          <option value="">全部班级</option>
          <option v-for="c in taughtClasses" :key="c" :value="c">{{ c }}</option>
        </select>
      </div>
    </div>

    <!-- ========== 汇总统计 ========== -->
    <div class="stat-grid">
      <div class="stat-card">
        <p class="stat-label">荣誉已通过</p>
        <p class="stat-value is-green">{{ honorApprovedCount }}</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">荣誉待审核</p>
        <p class="stat-value">{{ honorPendingCount }}</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">实践已通过</p>
        <p class="stat-value is-green">{{ practiceApprovedCount }}</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">实习总时长</p>
        <p class="stat-value">{{ practiceInternshipHours }} <span class="unit">h</span></p>
      </div>
      <div class="stat-card">
        <p class="stat-label">志愿总时长</p>
        <p class="stat-value">{{ practiceVolunteerHours }} <span class="unit">h</span></p>
      </div>
    </div>

    <!-- ========== Tab 切换 ========== -->
    <div class="tab-bar">
      <button
        class="tab-btn"
        :class="{ 'is-active': activeTab === 'honor' }"
        type="button"
        @click="activeTab = 'honor'"
      >🏆 荣誉申报
        <span v-if="honorPendingCount" class="tab-badge">{{ honorPendingCount }}</span>
      </button>
      <button
        class="tab-btn"
        :class="{ 'is-active': activeTab === 'practice' }"
        type="button"
        @click="activeTab = 'practice'"
      >📋 实践实习
        <span v-if="practicePendingCount" class="tab-badge">{{ practicePendingCount }}</span>
      </button>
    </div>

    <!-- ========== Tab 1：荣誉申报 ========== -->
    <div v-if="activeTab === 'honor'" class="tab-panel">
      <div class="filter-bar">
        <select class="filter-select" v-model="honorFilterType">
          <option value="">全部类型</option>
          <option v-for="t in honorTypes" :key="t" :value="t">{{ t }}</option>
        </select>
        <select class="filter-select" v-model="honorFilterStatus">
          <option value="">全部状态</option>
          <option value="待审核">待审核</option>
          <option value="通过">已通过</option>
          <option value="驳回">已驳回</option>
        </select>
        <input class="filter-input" type="text" v-model.trim="honorKeyword" placeholder="学生姓名 / 学号 / 称号" />
        <span class="filter-total">共 {{ filteredHonors.length }} 条</span>
      </div>

      <div class="table-card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>班级</th>
                <th>学生</th>
                <th>荣誉类型</th>
                <th>称号 / 赛事</th>
                <th>颁发机构</th>
                <th>获奖时间</th>
                <th>提交时间</th>
                <th>附件</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="h in filteredHonors" :key="h.no || h.owner + h.title">
                <td>{{ display(h.className) }}</td>
                <td>
                  <b class="cell-owner">{{ display(h.owner) }}</b>
                  <span class="mono">{{ display(h.studentNo) }}</span>
                </td>
                <td><span class="tag-type">{{ display(h.type) }}</span></td>
                <td class="cell-title">{{ display(h.title) }}</td>
                <td>{{ display(h.org) }}</td>
                <td>{{ display(h.awardTime) }}</td>
                <td>{{ display(h.submitTime) }}</td>
                <td>
                  <button
                    v-if="hasAttachments(h)"
                    class="preview-btn"
                    type="button"
                    @click="openPreview(h)"
                  >📎 预览 ({{ safeAttachments(h).length }})</button>
                  <span v-else class="empty-tip">无附件</span>
                </td>
                <td><span class="status-tag" :class="statusClass(h.status)">{{ display(h.status) }}</span></td>
                <td class="cell-op">
                  <template v-if="h.status === '待审核'">
                    <button class="op-btn is-reject" type="button" @click="openReview(h, 'honor', 'reject')">驳回</button>
                    <button class="op-btn" type="button" @click="openReview(h, 'honor', 'approve')">通过</button>
                  </template>
                  <span v-else class="review-info">
                    <span class="muted">审批于</span>
                    <span>{{ display(h.reviewedTime) }}</span>
                  </span>
                </td>
              </tr>
              <tr v-if="filteredHonors.length === 0">
                <td colspan="10" class="empty-cell">暂无荣誉申报记录</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ========== Tab 2：实践实习 ========== -->
    <div v-if="activeTab === 'practice'" class="tab-panel">
      <div class="filter-bar">
        <select class="filter-select" v-model="practiceFilterType">
          <option value="">全部类型</option>
          <option v-for="t in practiceTypes" :key="t" :value="t">{{ t }}</option>
        </select>
        <select class="filter-select" v-model="practiceFilterStatus">
          <option value="">全部状态</option>
          <option value="待审核">待审核</option>
          <option value="通过">已通过</option>
          <option value="驳回">已驳回</option>
        </select>
        <input class="filter-input" type="text" v-model.trim="practiceKeyword" placeholder="学生姓名 / 学号 / 单位" />
        <span class="filter-total">共 {{ filteredPractices.length }} 条</span>
      </div>

      <div class="table-card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>班级</th>
                <th>学生</th>
                <th>类型</th>
                <th>岗位 / 名称</th>
                <th>单位</th>
                <th>时长</th>
                <th>起止时间</th>
                <th>附件</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in filteredPractices" :key="p.no || p.owner + p.title">
                <td>{{ display(p.className) }}</td>
                <td>
                  <b class="cell-owner">{{ display(p.owner) }}</b>
                  <span class="mono">{{ display(p.studentNo) }}</span>
                </td>
                <td><span class="tag-type" :class="practiceTagClass(p.type)">{{ display(p.type) }}</span></td>
                <td class="cell-title">{{ display(p.title) }}</td>
                <td>{{ display(p.company) }}</td>
                <td><b class="hours">{{ display(p.hours) }}</b> <span class="unit">h</span></td>
                <td class="cell-duration">{{ display(p.duration) }}</td>
                <td>
                  <button
                    v-if="hasAttachments(p)"
                    class="preview-btn"
                    type="button"
                    @click="openPreview(p)"
                  >📎 预览 ({{ safeAttachments(p).length }})</button>
                  <span v-else class="empty-tip">无附件</span>
                </td>
                <td><span class="status-tag" :class="statusClass(p.status)">{{ display(p.status) }}</span></td>
                <td class="cell-op">
                  <template v-if="p.status === '待审核'">
                    <button class="op-btn is-reject" type="button" @click="openReview(p, 'practice', 'reject')">驳回</button>
                    <button class="op-btn" type="button" @click="openReview(p, 'practice', 'approve')">通过</button>
                  </template>
                  <span v-else class="review-info">
                    <span class="muted">审批于</span>
                    <span>{{ display(p.reviewedTime) }}</span>
                  </span>
                </td>
              </tr>
              <tr v-if="filteredPractices.length === 0">
                <td colspan="10" class="empty-cell">暂无实践实习记录</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ========== 审批弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="reviewModalVisible" class="modal-mask" @click.self="reviewModalVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">
              {{ reviewTarget.type === 'honor' ? '荣誉申报' : '实践实习' }}
              · {{ reviewAction === 'approve' ? '审批通过' : '驳回' }}
            </h3>
            <button class="modal-close" title="关闭" @click="reviewModalVisible = false">✕</button>
          </div>
          <div class="modal-body" v-if="reviewRecord">
            <div class="review-info-block">
              <p><strong>学生：</strong>{{ display(reviewRecord.owner) }}（{{ display(reviewRecord.studentNo) }}）· {{ display(reviewRecord.className) }}</p>
              <p v-if="reviewTarget.type === 'honor'">
                <strong>荣誉：</strong>{{ display(reviewRecord.title) }}（{{ display(reviewRecord.type) }}）
              </p>
              <p v-else>
                <strong>实践：</strong>{{ display(reviewRecord.title) }} · {{ display(reviewRecord.company) }}
                <span v-if="reviewRecord.hours"> · <b>{{ reviewRecord.hours }}h</b></span>
              </p>
              <p v-if="reviewRecord.reason" class="note-block">
                <strong>申请理由：</strong>{{ reviewRecord.reason }}
              </p>
              <p v-if="reviewRecord.status === '驳回' || reviewRecord.rejectReason" class="note-block is-reject">
                <strong>历史审批备注：</strong>{{ reviewRecord.remark || reviewRecord.rejectReason || '—' }}
              </p>
            </div>
            <label class="form-label">{{ reviewAction === 'approve' ? '审批评语（可选）' : '驳回理由（必填）' }}</label>
            <textarea
              class="form-textarea"
              v-model.trim="reviewRemark"
              rows="3"
              :placeholder="reviewAction === 'approve' ? '请填写审批评语（可选）' : '请填写驳回理由'"
            ></textarea>
            <p v-if="reviewFormError" class="form-error">{{ reviewFormError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="reviewModalVisible = false">取消</button>
            <button
              v-if="reviewAction === 'reject'"
              class="modal-btn is-reject"
              @click="submitReview"
            >确认驳回</button>
            <button v-else class="modal-btn" @click="submitReview">确认通过</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== 附件预览弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="previewModalVisible" class="modal-mask" @click.self="previewModalVisible = false">
        <div class="modal-box preview-box">
          <div class="modal-header">
            <h3 class="modal-title">附件预览</h3>
            <button class="modal-close" title="关闭" @click="previewModalVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <div v-if="previewList.length > 0" class="preview-list">
              <div v-for="(att, idx) in previewList" :key="idx" class="preview-item">
                <div class="preview-head">
                  <span class="preview-name">📄 {{ display(att && att.name) }}</span>
                </div>
                <div class="preview-content">
                  <img
                    v-if="att && att.previewUrl"
                    :src="att.previewUrl"
                    :alt="att.name"
                    class="preview-img"
                    @error="onPreviewImgError($event)"
                  />
                  <div v-else class="preview-fallback">📎 附件文件：{{ display(att && att.name) }}</div>
                </div>
              </div>
            </div>
            <div v-else class="preview-empty">暂无附件</div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 荣誉与实践审核页逻辑（后端联调版）
 * - 教师身份 / 任教班级来自 /api/auth/profile
 * - 荣誉、实践列表来自 /api/honors、/api/practices，由后端按任教班级行级过滤
 * - 审核通过 / 驳回走 PUT /api/honors|practices/:no/review
 */
import { ref, computed, onMounted } from 'vue'
import request from '../../utils/request.js'
import { showToast } from '../../utils/message.js'

/* ========== 空值保护工具 ========== */
const display = (v) => (v === undefined || v === null || v === '' ? '—' : v)
const safeAttachments = (rec) => {
  if (!rec) return []
  const arr = rec.attachments || rec.files || []
  return Array.isArray(arr) ? arr : []
}
const hasAttachments = (rec) => safeAttachments(rec).length > 0

/* ========== 基础数据 ========== */
const teacher = ref({})
const taughtClasses = computed(() => {
  const cls = teacher.value && Array.isArray(teacher.value.taughtClasses)
    ? teacher.value.taughtClasses
    : []
  return cls
})
const allStudents = ref([])
const allHonors = ref([])
const allPractices = ref([])

const loadAll = async () => {
  try {
    const [profile, students, honors, practices] = await Promise.all([
      request.get('/auth/profile'),
      request.get('/user', { params: { role: 'user', size: 1000 } }),
      request.get('/honors'),
      request.get('/practices')
    ])
    teacher.value = profile || {}
    const classes = Array.isArray(profile?.taughtClasses) ? profile.taughtClasses : []
    allStudents.value = (students.list || []).filter((x) => classes.includes(x.className))
    allHonors.value = honors.list || []
    allPractices.value = practices.list || []
  } catch (e) {
    showToast(e.message || '加载审核数据失败', 'error')
  }
}
onMounted(loadAll)

/* ========== 筛选状态 ========== */
const filterClass = ref('')
const activeTab = ref('honor')

const honorFilterType = ref('')
const honorFilterStatus = ref('')
const honorKeyword = ref('')

const practiceFilterType = ref('')
const practiceFilterStatus = ref('')
const practiceKeyword = ref('')

/* ========== 类型提取（从现有数据自动归纳） ========== */
const honorTypes = computed(() => {
  const set = new Set()
  allHonors.value.forEach((h) => { if (h && h.type) set.add(h.type) })
  return [...set]
})
const practiceTypes = computed(() => {
  const set = new Set()
  allPractices.value.forEach((p) => { if (p && p.type) set.add(p.type) })
  return [...set]
})

/* ========== 通用筛选逻辑 ========== */
function applyFilter(list, { class_, type, status, keyword }) {
  if (!Array.isArray(list)) return []
  const kw = (keyword || '').trim().toLowerCase()
  return list.filter((item) => {
    if (class_ && item.className !== class_) return false
    if (type && item.type !== type) return false
    if (status && item.status !== status) return false
    if (kw) {
      const hay = [item.owner, item.studentNo, item.title, item.org, item.company, item.name]
        .filter(Boolean).join(' ').toLowerCase()
      if (!hay.includes(kw)) return false
    }
    return true
  })
}

const filteredHonors = computed(() => applyFilter(allHonors.value, {
  class_: filterClass.value,
  type: honorFilterType.value,
  status: honorFilterStatus.value,
  keyword: honorKeyword.value
}))
const filteredPractices = computed(() => applyFilter(allPractices.value, {
  class_: filterClass.value,
  type: practiceFilterType.value,
  status: practiceFilterStatus.value,
  keyword: practiceKeyword.value
}))

/* ========== 汇总统计 ========== */
const honorApprovedCount = computed(() => allHonors.value.filter((h) => h && h.status === '通过').length)
const honorPendingCount = computed(() => allHonors.value.filter((h) => h && h.status === '待审核').length)
const practiceApprovedCount = computed(() => allPractices.value.filter((p) => p && p.status === '通过').length)
const practicePendingCount = computed(() => allPractices.value.filter((p) => p && p.status === '待审核').length)
const practiceInternshipHours = computed(() => {
  return allPractices.value
    .filter((p) => p && p.status === '通过' && p.type === '企业实习')
    .reduce((sum, p) => sum + (Number(p.hours) || 0), 0)
})
const practiceVolunteerHours = computed(() => {
  return allPractices.value
    .filter((p) => p && p.status === '通过' && p.type === '志愿服务')
    .reduce((sum, p) => sum + (Number(p.hours) || 0), 0)
})

/* ========== 状态样式 ========== */
const statusClass = (s) => {
  if (!s) return 'is-pending'
  if (s === '待审核' || s === '待处理') return 'is-pending'
  if (s === '通过' || s === '已通过' || s === '已回复') return 'is-done'
  if (s === '驳回' || s === '已驳回') return 'is-reject'
  return ''
}
const practiceTagClass = (t) => {
  if (t === '企业实习') return 'is-intern'
  if (t === '志愿服务') return 'is-volunteer'
  if (t === '社会实践') return 'is-social'
  return ''
}

/* ========== 审批弹窗 ========== */
const reviewModalVisible = ref(false)
const reviewRecord = ref(null)
const reviewTarget = ref({ type: 'honor' })
const reviewAction = ref('approve')
const reviewRemark = ref('')
const reviewFormError = ref('')

const openReview = (rec, type, action) => {
  reviewRecord.value = rec
  reviewTarget.value = { type }
  reviewAction.value = action
  reviewRemark.value = ''
  reviewFormError.value = ''
  reviewModalVisible.value = true
}

const submitReview = async () => {
  if (reviewAction.value === 'reject' && !reviewRemark.value.trim()) {
    reviewFormError.value = '请填写驳回理由'
    return
  }
  try {
    const resource = reviewTarget.value.type === 'honor' ? 'honors' : 'practices'
    await request.put(`/${resource}/${reviewRecord.value.no}/review`, {
      action: reviewAction.value,
      remark: reviewRemark.value.trim()
    })
    showToast(
      `${reviewTarget.value.type === 'honor' ? '荣誉申报' : '实践记录'}已${reviewAction.value === 'approve' ? '通过' : '驳回'}`,
      reviewAction.value === 'approve' ? 'success' : 'info'
    )
    reviewModalVisible.value = false
    await loadAll()
  } catch (e) {
    reviewFormError.value = e?.response?.data?.message || e?.message || '审核失败'
  }
}

/* ========== 预览弹窗 ========== */
const previewModalVisible = ref(false)
const previewList = ref([])

const openPreview = (rec) => {
  previewList.value = safeAttachments(rec)
  previewModalVisible.value = true
}
const onPreviewImgError = (e) => {
  if (e && e.target) {
    e.target.style.display = 'none'
  }
}
</script>

<style scoped>
.honor-practice { display: flex; flex-direction: column; gap: 16px; max-width: 1280px; }

/* === 头部 === */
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
.class-filter-wrap { display: flex; align-items: center; gap: 10px; }
.switch-label { font-size: 12px; opacity: 0.9; }
.switch-select {
  padding: 8px 14px; font-size: 13px; color: #2b4a6f;
  background: #fff; border: none; border-radius: 6px; outline: none; font-weight: 500;
}

/* === 统计卡 === */
.stat-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 14px; }
.stat-card {
  padding: 16px 18px; background: #fff;
  border: 1px solid #e3eaf2; border-radius: 10px;
}
.stat-label { margin: 0 0 6px; font-size: 12px; color: #8496a9; }
.stat-value { margin: 0; font-size: 22px; font-weight: 600; color: #5d87b5; }
.stat-value.is-green { color: #4d8a6d; }
.stat-value .unit { font-size: 13px; color: #8496a9; font-weight: 400; margin-left: 2px; }

/* === Tab 切换 === */
.tab-bar { display: flex; gap: 0; border: 1px solid #e3eaf2; border-radius: 10px; overflow: hidden; background: #fff; }
.tab-btn {
  position: relative; padding: 12px 26px; font-size: 14px; font-weight: 500;
  color: #6e83a0; background: #fff; border: none; cursor: pointer;
  transition: all 0.15s;
}
.tab-btn.is-active { color: #fff; background: #5d87b5; }
.tab-btn:hover:not(.is-active) { background: #f2f5f9; color: #5d87b5; }
.tab-badge {
  margin-left: 6px; padding: 1px 7px; font-size: 11px;
  background: #d66a6a; color: #fff; border-radius: 10px; font-weight: 500;
}
.tab-btn.is-active .tab-badge { background: #fff; color: #d66a6a; }

/* === 筛选栏 === */
.filter-bar {
  display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
  padding: 14px 18px; background: #fff; border: 1px solid #e3eaf2; border-radius: 10px;
}
.filter-select, .filter-input {
  padding: 6px 10px; font-size: 13px; color: #2c3e50;
  border: 1px solid #cfdce9; border-radius: 6px; outline: none;
  min-width: 140px;
}
.filter-input { min-width: 220px; }
.filter-select:focus, .filter-input:focus { border-color: #5d87b5; }
.filter-total { margin-left: auto; font-size: 12px; color: #8496a9; }

/* === 表格 === */
.table-card { padding: 2px; background: #fff; border: 1px solid #e3eaf2; border-radius: 10px; overflow: hidden; }
.table-wrap { overflow-x: auto; }
.data-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.data-table th {
  padding: 11px 10px; text-align: left; font-weight: 500; font-size: 12px;
  color: #6e83a0; background: #f2f5f9; border-bottom: 1px solid #e3eaf2; white-space: nowrap;
}
.data-table td {
  padding: 11px 10px; color: #2c3e50; border-bottom: 1px solid #eef3f8; vertical-align: top;
}
.data-table tr:hover td { background: #f7fafd; }
.empty-cell { text-align: center; color: #a6b4c4; padding: 40px 0 !important; }

.cell-owner { color: #5d87b5; font-weight: 500; display: block; }
.mono { font-family: monospace; font-size: 11px; color: #8496a9; display: block; }
.cell-title { max-width: 260px; color: #2c3e50; line-height: 1.5; }
.cell-duration { font-size: 12px; color: #6e83a0; white-space: nowrap; }
.cell-op { white-space: nowrap; text-align: right; }

.tag-type {
  display: inline-block; padding: 1px 8px; font-size: 11px; border-radius: 9px;
  background: #eaf1f7; color: #5d87b5;
}
.tag-type.is-intern { background: #e8f4ec; color: #4d8a6d; }
.tag-type.is-volunteer { background: #faf3e6; color: #c99a4b; }
.tag-type.is-social { background: #f0e8f5; color: #8b6bb0; }

.hours { color: #2b4a6f; font-weight: 600; }
.unit { font-size: 11px; color: #8496a9; }

.status-tag {
  display: inline-block; padding: 2px 10px; font-size: 11px; border-radius: 10px; white-space: nowrap;
}
.status-tag.is-pending { color: #c99a4b; background: #faf3e6; }
.status-tag.is-done { color: #4d8a6d; background: #e8f4ec; }
.status-tag.is-reject { color: #d66a6a; background: #faecec; }

.preview-btn {
  padding: 3px 10px; font-size: 11px; color: #5d87b5; background: #eaf1f7;
  border: 1px solid #d4e1ef; border-radius: 4px; cursor: pointer;
}
.preview-btn:hover { background: #d8e6f3; }
.empty-tip { font-size: 11px; color: #a6b4c4; }

.op-btn {
  padding: 4px 14px; font-size: 12px; color: #fff; background: #5d87b5;
  border: 1px solid #5d87b5; border-radius: 5px; cursor: pointer; margin-left: 6px;
}
.op-btn:hover { background: #4f7aa8; }
.op-btn.is-reject { color: #d66a6a; background: #fff; border-color: #d66a6a; }
.op-btn.is-reject:hover { background: #faecec; }

.review-info { font-size: 11px; color: #a6b4c4; line-height: 1.6; display: inline-block; }
.review-info .muted { margin-right: 3px; }

/* === 弹窗 === */
.modal-mask {
  position: fixed; inset: 0; display: flex; align-items: center; justify-content: center;
  background: rgba(43, 74, 111, 0.4); z-index: 1000;
}
.modal-box {
  width: 560px; max-width: 92vw; max-height: 86vh; overflow: hidden;
  background: #fff; border-radius: 10px;
  box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25); display: flex; flex-direction: column;
}
.modal-box.preview-box { width: 680px; }
.modal-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 20px; border-bottom: 1px solid #eef3f8; flex-shrink: 0;
}
.modal-title { margin: 0; font-size: 15px; color: #2b4a6f; }
.modal-close { padding: 0; font-size: 14px; color: #a6b4c4; background: none; border: none; cursor: pointer; }
.modal-body { padding: 18px 20px; overflow-y: auto; flex: 1; }
.modal-footer {
  display: flex; justify-content: flex-end; gap: 10px;
  padding: 12px 20px; border-top: 1px solid #eef3f8; flex-shrink: 0;
}

.review-info-block { font-size: 13px; color: #4a5b70; margin-bottom: 12px; line-height: 1.8; }
.review-info-block p { margin: 4px 0; }
.note-block {
  padding: 8px 12px; background: #f7fafd; border-left: 3px solid #5d87b5; border-radius: 4px;
}
.note-block.is-reject { border-left-color: #d66a6a; background: #fdf5f5; }

.form-label { display: block; margin-bottom: 6px; font-size: 13px; color: #6e83a0; }
.form-textarea {
  width: 100%; padding: 8px 10px; font-size: 13px; color: #2c3e50;
  border: 1px solid #cfdce9; border-radius: 6px; outline: none;
  resize: vertical; font-family: inherit; line-height: 1.6; box-sizing: border-box;
}
.form-textarea:focus { border-color: #5d87b5; }
.form-error { margin: 6px 0 0; font-size: 12px; color: #d66a6a; }

.modal-btn {
  padding: 7px 20px; font-size: 13px; color: #fff; background: #5d87b5;
  border: 1px solid #5d87b5; border-radius: 6px; cursor: pointer;
}
.modal-btn.is-plain { color: #5d87b5; background: #fff; border-color: #cfdce9; }
.modal-btn.is-reject { color: #d66a6a; background: #fff; border-color: #d66a6a; }

/* === 附件预览 === */
.preview-list { display: flex; flex-direction: column; gap: 14px; }
.preview-item { border: 1px solid #eef3f8; border-radius: 8px; overflow: hidden; }
.preview-head { padding: 8px 12px; background: #f7fafd; border-bottom: 1px solid #eef3f8; }
.preview-name { font-size: 13px; color: #2b4a6f; font-weight: 500; }
.preview-content { padding: 12px; background: #fbfcfd; text-align: center; }
.preview-img {
  max-width: 100%; max-height: 360px; object-fit: contain; border-radius: 4px;
}
.preview-fallback { font-size: 13px; color: #8496a9; padding: 20px 0; }
.preview-empty { font-size: 13px; color: #a6b4c4; padding: 30px 0; text-align: center; }

.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.2s; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }

@media (max-width: 900px) {
  .stat-grid { grid-template-columns: repeat(3, 1fr); }
}
</style>