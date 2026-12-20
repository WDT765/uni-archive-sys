<template>
  <!--
    StudentScores.vue：学生端 → 成绩与申诉（单文件容错修复版）
    【修复点】
    1. 不再导入存在语法错误的共享 studentWorkspace，避免 /student/scores 进入时模块解析失败白屏；
       申诉数据改为本页 localStorage 本地 mock，提交/撤回/批复备注查看功能保持不变。
    2. 所有 computed/模板循环均做数组与空值保护，字段缺失显示「—」。
    3. 成绩仅按 currentUser.studentNo 取对应 mock；无记录时显示「暂无成绩记录」。
    4. 保留原课程成绩表、成绩申诉提交弹窗、统计看板、成绩导出与课程备注。
  -->
  <div class="student-scores">
    <!-- ========== 成绩概览 ========== -->
    <div class="overview-card">
      <div>
        <h1 class="page-title">成绩与申诉</h1>
        <p class="page-sub">{{ currentName }} · {{ currentStudentNo }} · 共 {{ scoreList.length }} 门课程</p>
      </div>
      <div class="overview-actions">
        <div class="gpa-box">
          <span class="gpa-label">加权平均绩点</span>
          <span class="gpa-value">{{ gpa }}</span>
        </div>
        <!-- 新增保留：导出个人成绩单（带基本信息） -->
        <button class="export-btn" @click="handleExportTranscript">导出成绩单</button>
      </div>
    </div>

    <!-- 新增保留：成绩统计看板 -->
    <ScoreDashboard :scores="scoreList" />

    <!-- ========== 原有：课程成绩列表（结构保留，仅增加空值保护） ========== -->
    <div class="table-card">
      <div class="list-header">
        <h2 class="table-title">课程成绩</h2>
        <span class="result-tip">仅本人成绩，只读</span>
      </div>
      <div class="table-wrap">
        <table class="score-table">
          <thead>
            <tr>
              <th>学年学期</th>
              <th>课程名称</th>
              <th>学分</th>
              <th>成绩</th>
              <th>绩点</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in scoreList" :key="row.no || row.course" class="score-row">
              <td>{{ display(row.semester) }}</td>
              <td>{{ display(row.course) }}</td>
              <td>{{ display(row.credit) }}</td>
              <td class="cell-score">{{ display(row.score) }}</td>
              <td>{{ formatPoint(row.score) }}</td>
              <td>
                <button class="op-btn" @click="openAppeal(row)">成绩申诉</button>
              </td>
            </tr>
            <!-- 容错：无成绩记录时友好提示，不白屏、不报错 -->
            <tr v-if="scoreList.length === 0">
              <td colspan="6" class="empty-cell">暂无成绩记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 原有：我的申诉记录 ========== -->
    <div class="table-card">
      <div class="card-head">
        <h2 class="table-title">我的申诉记录</h2>
        <span class="result-tip">共 {{ myAppeals.length }} 条</span>
      </div>
      <div class="table-wrap">
        <table class="score-table">
          <thead>
            <tr>
              <th>申诉单号</th>
              <th>课程</th>
              <th>原成绩</th>
              <th>申诉内容</th>
              <th>提交时间</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in myAppeals" :key="row.no" class="score-row">
              <td class="cell-no">{{ display(row.no) }}</td>
              <td>{{ display(row.course) }}</td>
              <td>{{ display(row.score) }}</td>
              <td class="cell-detail" :title="display(row.reason)">{{ display(row.reason) }}</td>
              <td class="cell-time">{{ display(row.time) }}</td>
              <td><span class="status-tag">{{ display(row.status) }}</span></td>
            </tr>
            <tr v-if="myAppeals.length === 0">
              <td colspan="6" class="empty-cell">暂无成绩申诉记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 新增保留：申诉管理（状态区分 / 撤回 / 教师批复备注） -->
    <AppealManagement :appeals="myAppeals" @withdraw="handleWithdrawAppeal" />

    <!-- 新增保留：课程个人备注 -->
    <CourseNotes :scores="scoreList" :user="currentUserInfo" />

    <!-- ========== 原有：申诉提交弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="appealVisible" class="modal-mask" @click.self="appealVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">提交成绩申诉</h3>
            <button class="modal-close" title="关闭" @click="appealVisible = false">✕</button>
          </div>
          <div class="modal-body" v-if="targetScore">
            <p class="tip">课程：{{ display(targetScore.course) }} · 当前成绩：{{ display(targetScore.score) }}</p>
            <label class="form-label">申诉内容</label>
            <textarea
              class="form-textarea"
              v-model.trim="appealReason"
              rows="4"
              placeholder="请说明对成绩的疑问（必填）"
            ></textarea>
            <p v-if="formError" class="form-error">{{ formError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="appealVisible = false">取消</button>
            <button class="modal-btn" @click="handleSubmitAppeal">提交申诉</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 学生端成绩与申诉逻辑（修复版）
 *
 * 【白屏根因与修复】
 * - 原页面 import 的 studentWorkspace.js 存在重复 const statusSet 声明，
 *   Vite/Rollup 解析模块时直接报错，页面组件无法初始化 → 白屏。
 * - 在「只改本页」的约束下，移除对该模块的依赖，申诉记录改由本页 localStorage mock 管理，
 *   页面交互（提交、撤回、状态、教师批复备注）保持不变。
 *
 * 【数据规则】
 * - 身份只取 currentUser；姓名/学号取 owner/studentNo，不用学号顶替姓名。
 * - 成绩 mock 按 studentNo 精确匹配；当前演示学生 2022001001 有 6 条记录。
 * - 任何数组/字段缺失均有兜底，避免出现 undefined.xxx 导致渲染中断。
 */
import { ref, computed, onMounted } from 'vue'
import { readCurrentUser } from '../mock/currentUser'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'
import ScoreDashboard from '../components/student/ScoreDashboard.vue'
import AppealManagement from '../components/student/AppealManagement.vue'
import CourseNotes from '../components/student/CourseNotes.vue'

/** ---------- 通用空值兜底 ---------- */
const display = (value) =>
  value === undefined || value === null || value === '' ? '—' : value

/** 当前登录学生（唯一身份源，读取失败返回 null） */
const currentUserInfo = computed(() => readCurrentUser())

/** 展示姓名：取 currentUser.owner，缺失显示「同学」 */
const currentName = computed(() => {
  const user = currentUserInfo.value
  return user && user.owner ? user.owner : '同学'
})

/** 展示学号：取 currentUser.studentNo */
const currentStudentNo = computed(() => {
  const user = currentUserInfo.value
  return user && user.studentNo ? user.studentNo : '—'
})

/** ---------- 成绩：后端接口 ---------- */

/**
 * 安全数字：非数字字段统一转成 0，避免 NaN 参与绩点计算
 * @param {*} value 待转换值
 * @returns {number} 数字
 */
const toNumber = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

/** 当前学生成绩列表（后端按学号行级过滤） */
const scoreList = ref([])
const loadScores = async () => {
  try {
    const data = await request.get('/scores')
    scoreList.value = (data.list || []).map((row) => ({
      no: display(row.no), semester: display(row.semester), course: display(row.course),
      credit: toNumber(row.credit), score: toNumber(row.score)
    }))
  } catch (e) {
    showToast(e.message || '加载成绩失败', 'error')
  }
}

/**
 * 分数→绩点（前端演示口径，输入容错）
 * @param {*} score 分数
 * @returns {number} 绩点
 */
const gradePoint = (score) => {
  const s = toNumber(score)
  if (s >= 90) return 4
  if (s >= 85) return 3.7
  if (s >= 82) return 3.3
  if (s >= 78) return 3
  if (s >= 75) return 2.7
  if (s >= 72) return 2.3
  if (s >= 68) return 2
  if (s >= 60) return 1
  return 0
}

/** 绩点展示（避免模板中 undefined.toFixed 报错） */
const formatPoint = (score) => gradePoint(score).toFixed(1)

/** 加权平均绩点（无成绩返回 0.00） */
const gpa = computed(() => {
  const rows = scoreList.value
  if (!Array.isArray(rows) || rows.length === 0) return '0.00'
  const totalCredit = rows.reduce((sum, row) => sum + toNumber(row.credit), 0)
  if (!totalCredit) return '0.00'
  const total = rows.reduce(
    (sum, row) => sum + gradePoint(row.score) * toNumber(row.credit),
    0
  )
  return (total / totalCredit).toFixed(2)
})

/** ---------- 申诉：后端接口 ---------- */
const myAppeals = ref([])
const loadAppeals = async () => {
  try {
    myAppeals.value = (await request.get('/appeals')).list || []
  } catch (e) {
    showToast(e.message || '加载申诉失败', 'error')
  }
}
onMounted(() => { loadScores(); loadAppeals(); })

/** 当前时间字符串 */
const nowText = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** 生成申诉编号 */
const makeAppealNo = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
  const index = myAppeals.value.length + 1
  return `SS${stamp}${String(index).padStart(3, '0')}`
}

/* ---------- 申诉提交（原有功能保留） ---------- */
const appealVisible = ref(false)
const targetScore = ref(null)
const appealReason = ref('')
const formError = ref('')

/** 打开申诉弹窗 */
const openAppeal = (row) => {
  targetScore.value = row && typeof row === 'object' ? row : null
  appealReason.value = ''
  formError.value = ''
  appealVisible.value = Boolean(targetScore.value)
}

/** 提交申诉（调用后端接口） */
const handleSubmitAppeal = async () => {
  if (!currentUserInfo.value) { showToast('请先登录', 'error'); return }
  if (!appealReason.value) { formError.value = '请填写申诉内容'; return }
  const target = targetScore.value
  if (!target) { formError.value = '申诉课程不存在，请重新选择'; return }
  try {
    const record = await request.post('/appeals', {
      course: display(target.course),
      score: toNumber(target.score),
      reason: appealReason.value
    })
    showToast(`申诉已提交（${record.no}），状态：待处理`, 'success')
    appealVisible.value = false
    await loadAppeals()
  } catch (e) {
    formError.value = e.message || '提交申诉失败'
  }
}

/**
 * 撤回待处理申诉
 * @param {Object} appeal 待撤回申诉
 */
const handleWithdrawAppeal = async (appeal) => {
  if (!currentUserInfo.value) { showToast('请先登录', 'error'); return }
  if (!appeal || appeal.status !== '待处理') { showToast('该申诉不可撤回', 'error'); return }
  try {
    await request.delete(`/appeals/${appeal.no}`)
    showToast(`申诉【${appeal.no}】已撤回`, 'success')
    await loadAppeals()
  } catch (e) {
    showToast(e.message || '无法撤回申诉', 'error')
  }
}

/** ---------- 成绩单导出（原有功能保留，字段全部兜底） ---------- */
const handleExportTranscript = () => {
  const user = currentUserInfo.value
  if (!user) {
    showToast('请先登录', 'error')
    return
  }
  const rows = [
    ['高校教学档案管理系统 - 个人成绩单'],
    ['姓名', display(user.owner)],
    ['学号', display(user.studentNo)],
    ['性别', display(user.gender)],
    ['院系', display(user.department)],
    ['专业', display(user.major)],
    ['班级', display(user.className)],
    ['加权平均绩点', gpa.value],
    [],
    ['学年学期', '课程名称', '学分', '成绩', '绩点']
  ]
  const list = Array.isArray(scoreList.value) ? scoreList.value : []
  list.forEach((r) => {
    rows.push([
      display(r && r.semester),
      display(r && r.course),
      toNumber(r && r.credit),
      toNumber(r && r.score),
      formatPoint(r && r.score)
    ])
  })
  const escapeCell = (v) => `"${String(v === undefined || v === null ? '' : v).replace(/"/g, '""')}"`
  const csv = rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `个人成绩单_${display(user.owner)}_${display(user.studentNo)}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
  showToast('成绩单已导出', 'success')
}
</script>

<style scoped>
/* 简约蓝色教务风，与其他学生页面保持一致 */
.student-scores {
  max-width: 1080px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.overview-card,
.table-card {
  padding: 20px 24px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.overview-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.page-title {
  margin: 0 0 6px;
  font-size: 19px;
  font-weight: 600;
  color: #2b4a6f;
}

.page-sub {
  margin: 0;
  font-size: 13px;
  color: #8496a9;
}

.overview-actions {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}

.gpa-box {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}

.gpa-label {
  font-size: 12px;
  color: #8496a9;
}

.gpa-value {
  font-size: 26px;
  font-weight: 600;
  color: #5d87b5;
}

.export-btn {
  padding: 8px 18px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.export-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.card-head,
.list-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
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

.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.score-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.score-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.score-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.score-table tr:last-child td {
  border-bottom: none;
}

.score-row:hover {
  background: #f7fafd;
}

.cell-score {
  color: #5d87b5;
  font-weight: 600;
}

.cell-no {
  color: #5d87b5;
  font-weight: 500;
}

.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

.cell-detail {
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #6e83a0;
}

.status-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  color: #c99a4b;
  background: #faf3e6;
  border-radius: 10px;
  white-space: nowrap;
}

.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 30px 0 !important;
}

.op-btn {
  padding: 4px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
}

.op-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 申诉弹窗 */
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

.modal-body {
  padding: 18px 20px;
}

.tip {
  margin: 0 0 12px;
  font-size: 13px;
  color: #4a5b70;
}

.form-label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  color: #6e83a0;
}

.form-textarea {
  width: 100%;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  resize: vertical;
  font-family: inherit;
  line-height: 1.6;
}

.form-textarea:focus {
  border-color: #5d87b5;
}

.form-error {
  margin: 8px 0 0;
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
}

.modal-btn.is-plain {
  color: #5d87b5;
  background: #fff;
  border-color: #cfdce9;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
