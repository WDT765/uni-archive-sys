<template>
  <!--
    TeacherClassScore.vue：教师端 → 班级成绩管理（班主任视角）
    - 权限：仅 teacher 角色，数据严格限定在 taughtClasses（计科2201班 / 计科2403班）
    - 定位：按"班级"聚合的成绩总览，与 TeacherScores（明细视图）互补
    - 功能：班级切换 + Tab（成绩总览 / 申诉处理）+ 统计卡 + 简易柱状图 + 学生聚合列表 + CSV 导出
    - 只读审核：成绩不可直接修改，申诉通过后可批复但不改原始分
  -->
  <div class="class-score">
    <!-- ========== 页面头部 + 班级切换 ========== -->
    <div class="page-header">
      <div class="header-left">
        <h1 class="page-title">班级成绩管理</h1>
        <p class="page-sub">选择班级查看聚合成绩、统计分布与申诉情况 · 只读审核模式</p>
      </div>
      <div class="class-switch">
        <label class="switch-label">当前班级</label>
        <select class="switch-select" v-model="activeClass">
          <option v-for="cls in taughtClasses" :key="cls" :value="cls">{{ cls }}</option>
        </select>
      </div>
    </div>

    <!-- ========== Tab 切换 ========== -->
    <div class="tab-bar">
      <button
        class="tab-btn"
        :class="{ 'is-active': activeTab === 'scores' }"
        type="button"
        @click="activeTab = 'scores'"
      >📊 成绩总览</button>
      <button
        class="tab-btn"
        :class="{ 'is-active': activeTab === 'appeals' }"
        type="button"
        @click="activeTab = 'appeals'"
      >📝 申诉处理
        <span v-if="classPendingAppeals.length" class="tab-badge">{{ classPendingAppeals.length }}</span>
      </button>
    </div>

    <!-- ========== Tab 1：成绩总览 ========== -->
    <div v-if="activeTab === 'scores'" class="tab-panel">
      <!-- 统计卡 -->
      <div class="stat-grid">
        <div class="stat-card">
          <p class="stat-label">班级人数</p>
          <p class="stat-value">{{ classStudents.length }}</p>
        </div>
        <div class="stat-card">
          <p class="stat-label">班级平均分</p>
          <p class="stat-value">{{ classStats.avg }}</p>
        </div>
        <div class="stat-card">
          <p class="stat-label">最高分</p>
          <p class="stat-value is-green">{{ classStats.max }}</p>
        </div>
        <div class="stat-card">
          <p class="stat-label">最低分</p>
          <p class="stat-value is-red">{{ classStats.min }}</p>
        </div>
        <div class="stat-card">
          <p class="stat-label">不及格人数</p>
          <p class="stat-value is-red">{{ classStats.failStudents }}</p>
        </div>
        <div class="stat-card">
          <p class="stat-label">平均分（不含不及格）</p>
          <p class="stat-value is-green">{{ classStats.passAvg }}</p>
        </div>
      </div>

      <!-- 简易图表 -->
      <div class="chart-row">
        <div class="chart-card">
          <h3 class="chart-title">分数段分布（人数）</h3>
          <div class="bar-chart">
            <div v-for="seg in segmentData" :key="seg.label" class="bar-row">
              <span class="bar-label">{{ seg.label }}</span>
              <div class="bar-track">
                <div
                  class="bar-fill"
                  :class="seg.color"
                  :style="{ width: seg.width + '%' }"
                ></div>
              </div>
              <span class="bar-value">{{ seg.count }} 人</span>
            </div>
          </div>
        </div>
        <div class="chart-card">
          <h3 class="chart-title">各科平均分</h3>
          <div class="bar-chart">
            <div v-for="course in courseAvgData" :key="course.name" class="bar-row">
              <span class="bar-label">{{ course.name }}</span>
              <div class="bar-track">
                <div
                  class="bar-fill is-course"
                  :style="{ width: course.width + '%' }"
                ></div>
              </div>
              <span class="bar-value">{{ course.avg }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 学生聚合成绩表 -->
      <div class="table-card">
        <div class="card-head">
          <h2 class="table-title">{{ activeClass }} · 学生成绩汇总</h2>
          <div class="actions">
            <span class="result-tip">共 {{ aggregatedStudents.length }} 人</span>
            <button class="export-btn" type="button" @click="handleExport">⬇ 导出本班成绩单</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>学号</th>
                <th>姓名</th>
                <th v-for="course in courseList" :key="course" class="th-course">{{ shortName(course) }}</th>
                <th>平均分</th>
                <th>绩点</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="stu in aggregatedStudents" :key="stu.studentNo" class="data-row">
                <td class="cell-no">{{ stu.studentNo }}</td>
                <td class="cell-owner">{{ stu.owner }}</td>
                <td v-for="course in courseList" :key="course" class="cell-score" :class="scoreClass(stu.courseScores[course])">
                  {{ stu.courseScores[course] ?? '—' }}
                </td>
                <td class="cell-avg">{{ stu.avg }}</td>
                <td class="cell-gpa">{{ stu.gpa }}</td>
                <td>
                  <span class="status-tag" :class="stu.hasFail ? 'is-red' : 'is-green'">
                    {{ stu.hasFail ? '有不及格' : '全部及格' }}
                  </span>
                </td>
              </tr>
              <tr v-if="aggregatedStudents.length === 0">
                <td :colspan="courseList.length + 5" class="empty-cell">暂无成绩数据</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="note-tip">💡 成绩数据为只读展示，若需修改请通过申诉审批流程操作</p>
      </div>
    </div>

    <!-- ========== Tab 2：申诉处理 ========== -->
    <div v-if="activeTab === 'appeals'" class="tab-panel">
      <div v-if="classAppeals.length === 0" class="empty-block">
        <p class="empty-ico">🎉</p>
        <p>本班暂无成绩申诉</p>
      </div>
      <div v-else>
        <div class="appeal-filter">
          <div class="filter-item">
            <label class="filter-label">状态</label>
            <select class="filter-select" v-model="appealFilterStatus">
              <option value="">全部</option>
              <option value="待处理">待处理</option>
              <option value="已回复">已回复</option>
              <option value="驳回">驳回</option>
            </select>
          </div>
          <div class="filter-item">
            <label class="filter-label">关键字</label>
            <input class="filter-input" type="text" v-model.trim="appealKeyword" placeholder="学生 / 课程" />
          </div>
          <div class="filter-summary">
            共 {{ classAppeals.length }} 条 · 待处理 <b>{{ classPendingAppeals.length }}</b> 条
          </div>
        </div>

        <div class="appeal-list">
          <div v-for="row in filteredAppeals" :key="row.no" class="appeal-card">
            <div class="appeal-head">
              <div class="appeal-meta">
                <span class="appeal-no">{{ row.no }}</span>
                <span class="appeal-status" :class="appealStatusClass(row.status)">{{ row.status }}</span>
              </div>
              <div class="appeal-student">
                <b>{{ row.owner }}</b>
                <span class="sep">·</span>
                <span class="mono">{{ row.studentNo }}</span>
                <span class="sep">·</span>
                <span>{{ row.course }}</span>
                <span class="sep">·</span>
                <span class="orig-score">原成绩 <b>{{ row.score }}</b> 分</span>
              </div>
            </div>
            <div class="appeal-body">
              <div class="appeal-reason">
                <label>申诉理由</label>
                <p>{{ row.reason }}</p>
                <span class="appeal-time">提交于 {{ row.submitTime }}</span>
              </div>
              <div v-if="row.status !== '待处理'" class="appeal-feedback">
                <label>{{ row.status === '驳回' ? '驳回理由' : '教师批复' }}</label>
                <p>{{ row.teacherRemark || '—' }}</p>
                <span v-if="row.reviewedTime" class="appeal-time">批复于 {{ row.reviewedTime }}</span>
              </div>
            </div>
            <div v-if="row.status === '待处理'" class="appeal-actions">
              <button class="op-btn is-reject" type="button" @click="openAppealApprove(row, 'reject')">驳回</button>
              <button class="op-btn" type="button" @click="openAppealApprove(row, 'approve')">同意并批复</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ========== 申诉审批弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="appealModalVisible" class="modal-mask" @click.self="appealModalVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">批复成绩申诉</h3>
            <button class="modal-close" title="关闭" @click="appealModalVisible = false">✕</button>
          </div>
          <div class="modal-body" v-if="currentAppeal">
            <div class="appeal-info">
              <p><strong>学生：</strong>{{ currentAppeal.owner }}（{{ currentAppeal.studentNo }}）· {{ currentAppeal.className }}</p>
              <p><strong>课程：</strong>{{ currentAppeal.course }} · 原成绩 <b>{{ currentAppeal.score }}</b></p>
              <p class="note-block"><strong>申诉理由：</strong>{{ currentAppeal.reason }}</p>
            </div>
            <label class="form-label">{{ approveAction === 'approve' ? '批复意见（可选）' : '驳回理由（必填）' }}</label>
            <textarea
              class="form-textarea"
              v-model.trim="appealRemark"
              rows="3"
              :placeholder="approveAction === 'approve' ? '请填写批复意见（可选）' : '请填写驳回理由'"
            ></textarea>
            <p v-if="appealFormError" class="form-error">{{ appealFormError }}</p>
            <p class="warn-tip">⚠ 审批为只读审核，不支持直接修改原始成绩；若申诉通过，将通知学生并建议线下修改流程。</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="appealModalVisible = false">取消</button>
            <button
              v-if="approveAction === 'reject'"
              class="modal-btn is-reject"
              @click="submitAppealReview"
            >确认驳回</button>
            <button
              v-else
              class="modal-btn"
              @click="submitAppealReview"
            >同意并批复</button>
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

const display = (v) => (v === undefined || v === null || v === '' ? '—' : v)
const toNumber = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

const teacher = computed(() => {
  try { return JSON.parse(localStorage.getItem('currentTeacher') || '{}'); } catch (error) { return {}; }
})
const taughtClasses = computed(() =>
  teacher.value && Array.isArray(teacher.value.taughtClasses) ? teacher.value.taughtClasses : []
)

const allStudents = ref([])
const allScores = ref([])
const allAppeals = ref([])

const loadList = async () => {
  try {
    const [u, s, a] = await Promise.all([
      request.get('/user', { params: { role: 'user', size: 1000 } }),
      request.get('/scores'),
      request.get('/appeals')
    ])
    allStudents.value = (u.list || []).filter((x) => taughtClasses.value.includes(x.className))
    allScores.value = s.list || []
    allAppeals.value = a.list || []
  } catch (e) {
    showToast(e.message || '加载班级成绩失败', 'error')
  }
}
onMounted(loadList)

const activeClass = ref(taughtClasses.value[0] || '')
const activeTab = ref('scores')

const classStudents = computed(() =>
  allStudents.value.filter((s) => s.className === activeClass.value)
)
const classScores = computed(() =>
  allScores.value.filter((s) => s.className === activeClass.value)
)
const classAppeals = computed(() =>
  allAppeals.value.filter((a) => a.className === activeClass.value)
)
const classPendingAppeals = computed(() =>
  classAppeals.value.filter((a) => a.status === '待处理')
)

/* ========== 聚合：课程列表 ========== */
const courseList = computed(() => {
  const set = new Set()
  classScores.value.forEach((s) => set.add(s.course))
  return [...set]
})

/* ========== 聚合：学生成绩 ========== */
const aggregatedStudents = computed(() => {
  const map = new Map()
  classScores.value.forEach((s) => {
    const key = s.studentNo
    if (!map.has(key)) {
      const stu = classStudents.value.find((c) => c.studentNo === key)
      map.set(key, {
        studentNo: s.studentNo,
        owner: s.owner,
        className: s.className,
        courseScores: {}
      })
    }
    const item = map.get(key)
    item.courseScores[s.course] = toNumber(s.score)
  })
  // 保证有成绩的学生出现在列表里（兼容扩展名单）
  const merged = classStudents.value.map((stu) => {
    const item = map.get(stu.studentNo) || {
      studentNo: stu.studentNo, owner: stu.owner, className: stu.className, courseScores: {}
    }
    const scores = Object.values(item.courseScores).filter((v) => typeof v === 'number')
    const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '—'
    const gpa = scores.length ? calcGPA(scores.reduce((a, b) => a + b, 0) / scores.length) : '—'
    const hasFail = scores.some((v) => v < 60)
    return { ...item, avg, gpa, hasFail }
  })
  merged.sort((a, b) => String(a.studentNo).localeCompare(String(b.studentNo)))
  return merged
})

function calcGPA(avg) {
  // 标准 4.0 制：90→4.0, 80→3.0, 70→2.0, 60→1.0, <60→0
  if (avg >= 90) return 4.0
  if (avg >= 85) return 3.7
  if (avg >= 82) return 3.3
  if (avg >= 78) return 3.0
  if (avg >= 75) return 2.7
  if (avg >= 72) return 2.3
  if (avg >= 68) return 2.0
  if (avg >= 64) return 1.5
  if (avg >= 60) return 1.0
  return 0
}

/* ========== 班级统计 ========== */
const classStats = computed(() => {
  const all = classScores.value.map((s) => toNumber(s.score))
  if (all.length === 0) return { avg: '—', max: '—', min: '—', failStudents: 0, passAvg: '—' }
  const avg = (all.reduce((a, b) => a + b, 0) / all.length).toFixed(1)
  const max = Math.max(...all)
  const min = Math.min(...all)
  // 不及格学生数（per-student 维度：平均分<60 或 有单科<60 算）
  const failStudents = new Set(
    aggregatedStudents.value.filter((s) => s.hasFail).map((s) => s.studentNo)
  ).size
  const passScores = all.filter((v) => v >= 60)
  const passAvg = passScores.length ? (passScores.reduce((a, b) => a + b, 0) / passScores.length).toFixed(1) : '—'
  return { avg, max, min, failStudents, passAvg }
})

/* ========== 分数段分布 ========== */
const segmentData = computed(() => {
  const all = classScores.value.map((s) => toNumber(s.score))
  const segs = [
    { label: '90-100', min: 90, max: 100, color: 'is-green' },
    { label: '80-89', min: 80, max: 89, color: 'is-green' },
    { label: '70-79', min: 70, max: 79, color: 'is-blue' },
    { label: '60-69', min: 60, max: 69, color: 'is-yellow' },
    { label: '0-59', min: 0, max: 59, color: 'is-red' }
  ]
  const counts = segs.map((seg) => ({
    ...seg,
    count: all.filter((v) => v >= seg.min && v <= seg.max).length
  }))
  const max = Math.max(...counts.map((c) => c.count), 1)
  return counts.map((c) => ({ ...c, width: (c.count / max) * 100 }))
})

/* ========== 各科平均分 ========== */
const courseAvgData = computed(() => {
  const data = courseList.value.map((name) => {
    const scores = classScores.value.filter((s) => s.course === name).map((s) => toNumber(s.score))
    const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '0'
    return { name, avg: Number(avg) }
  })
  const max = Math.max(...data.map((d) => d.avg), 100)
  return data.map((d) => ({ ...d, width: (d.avg / max) * 100 }))
})

/* ========== 申诉筛选 ========== */
const appealFilterStatus = ref('')
const appealKeyword = ref('')
const filteredAppeals = computed(() => {
  let list = [...classAppeals.value]
  if (appealFilterStatus.value) list = list.filter((a) => a.status === appealFilterStatus.value)
  const kw = appealKeyword.value.trim()
  if (kw) list = list.filter((a) =>
    (a.owner && a.owner.includes(kw)) || (a.course && a.course.includes(kw))
  )
  list.sort((a, b) => {
    if ((a.status || '').localeCompare(b.status || '')) return (a.status || '').localeCompare(b.status || '')
    return (b.submitTime || '').localeCompare(a.submitTime || '')
  })
  return list
})

const appealStatusClass = (status) => {
  if (status === '待处理') return 'is-pending'
  if (status === '已回复') return 'is-done'
  if (status === '驳回') return 'is-reject'
  return ''
}

/* ========== 申诉审批弹窗 ========== */
const appealModalVisible = ref(false)
const currentAppeal = ref(null)
const approveAction = ref('approve')
const appealRemark = ref('')
const appealFormError = ref('')

const openAppealApprove = (row, action) => {
  currentAppeal.value = row
  approveAction.value = action
  appealRemark.value = ''
  appealFormError.value = ''
  appealModalVisible.value = true
}

const submitAppealReview = async () => {
  if (!currentAppeal.value) return
  if (approveAction.value === 'reject' && !appealRemark.value.trim()) {
    appealFormError.value = '请填写驳回理由'
    return
  }
  try {
    await request.put(`/appeals/${currentAppeal.value.no}/review`, {
      action: approveAction.value,
      remark: appealRemark.value.trim()
    })
    showToast(
      `申诉已${approveAction.value === 'approve' ? '批复' : '驳回'}`,
      approveAction.value === 'approve' ? 'success' : 'info'
    )
    appealModalVisible.value = false
    allAppeals.value = (await request.get('/appeals')).list || []
  } catch (e) {
    appealFormError.value = e.message || '审批失败，申诉状态可能已变更'
  }
}

/* ========== 工具函数 ========== */
const scoreClass = (score) => {
  if (score === null || score === undefined) return ''
  const s = toNumber(score)
  if (s < 60) return 'is-red'
  if (s >= 90) return 'is-green'
  return ''
}
const shortName = (name) => (name.length > 8 ? name.slice(0, 7) + '…' : name)

/* ========== CSV 导出 ========== */
const handleExport = () => {
  if (aggregatedStudents.value.length === 0) {
    showToast('暂无可导出的成绩', 'warning')
    return
  }
  const header = ['学号', '姓名', ...courseList.value, '平均分', '绩点', '状态']
  const rows = [
    ['高校教学档案管理系统 - 班级成绩单导出'],
    ['导出时间', new Date().toLocaleString('zh-CN')],
    ['任教班级', activeClass.value],
    ['任教教师', `${teacher.value.teacherName || teacher.value.username || '教师'} · ${teacher.value.department || ''}`],
    [''],
    header
  ]
  aggregatedStudents.value.forEach((stu) => {
    rows.push([
      stu.studentNo, stu.owner,
      ...courseList.value.map((c) => stu.courseScores[c] ?? ''),
      stu.avg, stu.gpa,
      stu.hasFail ? '有不及格' : '全部及格'
    ])
  })
  const esc = (v) => `"${String(v === undefined || v === null ? '' : v).replace(/"/g, '""')}"`
  const csv = rows.map((row) => row.map(esc).join(',')).join('\r\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${activeClass.value}_班级成绩单_${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
  showToast(`已导出 ${aggregatedStudents.value.length} 人成绩单`, 'success')
}
</script>

<style scoped>
.class-score { display: flex; flex-direction: column; gap: 16px; max-width: 1280px; }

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
.class-switch { display: flex; align-items: center; gap: 10px; }
.switch-label { font-size: 12px; opacity: 0.9; }
.switch-select {
  padding: 8px 14px; font-size: 13px; color: #2b4a6f;
  background: #fff; border: none; border-radius: 6px; outline: none;
  font-weight: 500;
}

/* === Tab 切换 === */
.tab-bar { display: flex; gap: 0; border: 1px solid #e3eaf2; border-radius: 10px; overflow: hidden; background: #fff; }
.tab-btn {
  position: relative; padding: 12px 26px; font-size: 14px; font-weight: 500;
  color: #6e83a0; background: #fff; border: none; cursor: pointer;
  transition: all 0.15s; flex: 0 0 auto;
}
.tab-btn.is-active { color: #fff; background: #5d87b5; }
.tab-btn:hover:not(.is-active) { background: #f2f5f9; color: #5d87b5; }
.tab-badge {
  margin-left: 6px; padding: 1px 7px; font-size: 11px;
  background: #d66a6a; color: #fff; border-radius: 10px; font-weight: 500;
}
.tab-btn.is-active .tab-badge { background: #fff; color: #d66a6a; }

/* === 统计卡 === */
.stat-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 14px; }
.stat-card {
  padding: 18px 20px; background: #fff;
  border: 1px solid #e3eaf2; border-radius: 10px;
}
.stat-label { margin: 0 0 8px; font-size: 12px; color: #8496a9; }
.stat-value { margin: 0; font-size: 24px; font-weight: 600; color: #5d87b5; }
.stat-value.is-green { color: #4d8a6d; }
.stat-value.is-red { color: #d66a6a; }

/* === 图表行 === */
.chart-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.chart-card {
  padding: 18px 22px; background: #fff;
  border: 1px solid #e3eaf2; border-radius: 10px;
}
.chart-title { margin: 0 0 16px; font-size: 14px; font-weight: 600; color: #2b4a6f; }

.bar-chart { display: flex; flex-direction: column; gap: 10px; }
.bar-row { display: flex; align-items: center; gap: 10px; font-size: 12px; }
.bar-label { min-width: 64px; color: #6e83a0; flex-shrink: 0; }
.bar-track { flex: 1; height: 18px; background: #f2f5f9; border-radius: 3px; overflow: hidden; }
.bar-fill {
  height: 100%; background: linear-gradient(90deg, #6e94bd, #5d87b5);
  border-radius: 3px; transition: width 0.4s; min-width: 0;
}
.bar-fill.is-green { background: linear-gradient(90deg, #6baf8b, #4d8a6d); }
.bar-fill.is-blue { background: linear-gradient(90deg, #6e94bd, #5d87b5); }
.bar-fill.is-yellow { background: linear-gradient(90deg, #e0be7a, #c99a4b); }
.bar-fill.is-red { background: linear-gradient(90deg, #e09090, #d66a6a); }
.bar-fill.is-course { background: linear-gradient(90deg, #6e94bd, #4f7aa8); }
.bar-value { min-width: 52px; color: #4a5b70; text-align: right; font-weight: 500; }

/* === 表格 === */
.table-card { padding: 20px 24px; background: #fff; border: 1px solid #e3eaf2; border-radius: 10px; }
.card-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.table-title { margin: 0; font-size: 15px; font-weight: 600; color: #2b4a6f; }
.actions { display: flex; align-items: center; gap: 12px; }
.result-tip { font-size: 12px; color: #8496a9; }
.export-btn { padding: 6px 16px; font-size: 12px; color: #fff; background: #5d87b5; border: none; border-radius: 5px; cursor: pointer; }
.export-btn:hover { background: #4f7aa8; }

.table-wrap { overflow-x: auto; border: 1px solid #e3eaf2; border-radius: 8px; }
.data-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.data-table th { padding: 11px 10px; text-align: center; font-weight: 500; font-size: 12px; color: #6e83a0; background: #f2f5f9; border-bottom: 1px solid #e3eaf2; white-space: nowrap; }
.data-table th.th-course { min-width: 90px; }
.data-table td { padding: 10px; text-align: center; color: #2c3e50; border-bottom: 1px solid #eef3f8; }
.data-row:hover { background: #f7fafd; }

.cell-no { font-family: monospace; font-size: 12px; color: #6e83a0; }
.cell-owner { color: #5d87b5; font-weight: 500; text-align: left !important; }
.cell-score { font-weight: 600; color: #5d87b5; }
.cell-score.is-green { color: #4d8a6d; }
.cell-score.is-red { color: #d66a6a; background: #fdf5f5; }
.cell-avg { color: #2b4a6f; font-weight: 600; }
.cell-gpa { color: #5d87b5; font-weight: 600; font-family: monospace; }

.status-tag { display: inline-block; padding: 2px 10px; font-size: 11px; border-radius: 10px; white-space: nowrap; }
.status-tag.is-green { color: #4d8a6d; background: #e8f4ec; }
.status-tag.is-red { color: #d66a6a; background: #faecec; }
.status-tag.is-pending { color: #c99a4b; background: #faf3e6; }
.status-tag.is-done { color: #4d8a6d; background: #e8f4ec; }
.status-tag.is-reject { color: #d66a6a; background: #faecec; }

.empty-cell { text-align: center; color: #a6b4c4; padding: 30px 0 !important; }
.note-tip { margin: 12px 0 0; font-size: 12px; color: #8496a9; }

/* === 申诉列表 === */
.empty-block { text-align: center; padding: 50px 20px; background: #fff; border: 1px dashed #e3eaf2; border-radius: 10px; color: #8496a9; font-size: 14px; }
.empty-ico { font-size: 40px; margin: 0 0 10px; }

.appeal-filter {
  display: flex; align-items: flex-end; flex-wrap: wrap; gap: 14px;
  padding: 16px 20px; background: #fff; border: 1px solid #e3eaf2; border-radius: 10px; margin-bottom: 16px;
}
.filter-item { display: flex; flex-direction: column; gap: 4px; }
.filter-label { font-size: 12px; color: #8496a9; }
.filter-select, .filter-input { padding: 6px 10px; font-size: 13px; color: #2c3e50; border: 1px solid #cfdce9; border-radius: 6px; outline: none; min-width: 150px; }
.filter-select:focus, .filter-input:focus { border-color: #5d87b5; }
.appeal-filter .filter-input { min-width: 200px; }
.filter-summary { margin-left: auto; font-size: 13px; color: #6e83a0; }
.filter-summary b { color: #d66a6a; font-weight: 600; }

.appeal-list { display: flex; flex-direction: column; gap: 12px; }
.appeal-card {
  padding: 16px 20px; background: #fff;
  border: 1px solid #e3eaf2; border-radius: 10px;
}
.appeal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 14px; flex-wrap: wrap; }
.appeal-meta { display: flex; align-items: center; gap: 10px; }
.appeal-no { font-family: monospace; font-size: 12px; color: #6e83a0; }
.appeal-status { padding: 2px 10px; font-size: 11px; border-radius: 10px; }
.appeal-student { font-size: 13px; color: #4a5b70; }
.appeal-student b { color: #5d87b5; font-weight: 500; }
.appeal-student .sep { margin: 0 6px; color: #c7d2de; }
.appeal-student .mono { font-family: monospace; font-size: 12px; }
.appeal-student .orig-score { color: #8496a9; }
.appeal-student .orig-score b { color: #d66a6a; font-weight: 600; }

.appeal-body { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; font-size: 13px; color: #4a5b70; margin-bottom: 10px; }
.appeal-body label { display: block; font-size: 12px; color: #8496a9; margin-bottom: 4px; }
.appeal-reason p, .appeal-feedback p { margin: 0; line-height: 1.6; }
.appeal-feedback { padding-left: 14px; border-left: 3px solid #5d87b5; }
.appeal-time { font-size: 11px; color: #a6b4c4; }

.appeal-actions { display: flex; justify-content: flex-end; gap: 10px; padding-top: 10px; border-top: 1px solid #eef3f8; }
.op-btn { padding: 5px 16px; font-size: 12px; color: #fff; background: #5d87b5; border: none; border-radius: 5px; cursor: pointer; }
.op-btn:hover { background: #4f7aa8; }
.op-btn.is-reject { background: #fff; color: #d66a6a; border: 1px solid #d66a6a; }
.op-btn.is-reject:hover { background: #faecec; }

/* === 弹窗 === */
.modal-mask { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(43, 74, 111, 0.4); z-index: 1000; }
.modal-box { width: 520px; max-width: 92vw; background: #fff; border-radius: 10px; box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25); }
.modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid #eef3f8; }
.modal-title { margin: 0; font-size: 15px; color: #2b4a6f; }
.modal-close { padding: 0; font-size: 14px; color: #a6b4c4; background: none; border: none; cursor: pointer; }
.modal-body { padding: 18px 20px; }
.appeal-info { font-size: 13px; color: #4a5b70; margin-bottom: 14px; line-height: 1.7; }
.appeal-info p { margin: 4px 0; }
.note-block { padding: 8px 10px; background: #f7fafd; border-left: 3px solid #5d87b5; border-radius: 4px; }
.form-label { display: block; margin-bottom: 6px; font-size: 13px; color: #6e83a0; }
.form-textarea { width: 100%; padding: 8px 10px; font-size: 13px; color: #2c3e50; border: 1px solid #cfdce9; border-radius: 6px; outline: none; resize: vertical; font-family: inherit; line-height: 1.6; box-sizing: border-box; }
.form-textarea:focus { border-color: #5d87b5; }
.form-error { margin: 6px 0 0; font-size: 12px; color: #d66a6a; }
.warn-tip { margin: 10px 0 0; font-size: 12px; color: #c99a4b; background: #faf3e6; padding: 8px 12px; border-radius: 5px; }
.modal-footer { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 20px; border-top: 1px solid #eef3f8; }
.modal-btn { padding: 7px 20px; font-size: 13px; color: #fff; background: #5d87b5; border: 1px solid #5d87b5; border-radius: 6px; cursor: pointer; }
.modal-btn.is-plain { color: #5d87b5; background: #fff; border-color: #cfdce9; }
.modal-btn.is-reject { color: #d66a6a; background: #fff; border-color: #d66a6a; }

.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.2s; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }

@media (max-width: 900px) {
  .stat-grid { grid-template-columns: repeat(3, 1fr); }
  .chart-row { grid-template-columns: 1fr; }
  .appeal-body { grid-template-columns: 1fr; }
}
</style>
