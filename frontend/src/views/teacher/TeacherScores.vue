<template>
  <!--
    TeacherScores.vue：教师端 → 学生成绩查看
    - 权限：仅 teacher 角色，数据严格限定在 currentTeacher.taughtClasses
    - 内容：班级筛选 + 学生筛选 + 成绩表格 + 统计卡 + 导出
    - 支持从 /teacher/students 跳转过来时的 query 预选（studentNo / className）
  -->
  <div class="teacher-scores">
    <!-- ========== 页面标题 ========== -->
    <div class="page-header">
      <h1 class="page-title">学生成绩查看</h1>
      <p class="page-sub">按任教班级隔离展示所有学生成绩（只读，教师无修改权限）</p>
    </div>

    <!-- ========== 筛选区 ========== -->
    <div class="filter-bar">
      <div class="filter-item">
        <label class="filter-label">班级</label>
        <select class="filter-select" v-model="filterClass">
          <option value="">全部班级</option>
          <option v-for="cls in taughtClasses" :key="cls" :value="cls">{{ cls }}</option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">学生</label>
        <select class="filter-select" v-model="filterStudentNo">
          <option value="">全部学生</option>
          <option v-for="stu in classStudents" :key="stu.studentNo" :value="stu.studentNo">
            {{ stu.owner }}（{{ stu.studentNo }}）
          </option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">关键字</label>
        <input
          class="filter-input"
          type="text"
          v-model.trim="keyword"
          placeholder="搜索课程 / 学号"
        />
      </div>
      <button class="reset-btn" type="button" @click="resetFilter">重置筛选</button>
    </div>

    <!-- ========== 统计卡 ========== -->
    <div class="stat-grid">
      <div class="stat-card">
        <p class="stat-label">成绩记录总数</p>
        <p class="stat-value">{{ filteredScores.length }}</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">平均分</p>
        <p class="stat-value">{{ avgScore }}</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">最高分</p>
        <p class="stat-value is-green">{{ maxScore }}</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">不及格（<60）</p>
        <p class="stat-value is-red">{{ failCount }}</p>
      </div>
    </div>

    <!-- ========== 成绩表格 ========== -->
    <div class="table-card">
      <div class="card-head">
        <h2 class="table-title">成绩列表</h2>
        <div class="actions">
          <span class="result-tip">共 {{ filteredScores.length }} 条</span>
          <button class="export-btn" type="button" @click="handleExport">导出成绩单</button>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>学年学期</th>
              <th>班级</th>
              <th>学生</th>
              <th>学号</th>
              <th>课程</th>
              <th>学分</th>
              <th>成绩</th>
              <th>录入时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredScores" :key="row.no" class="data-row">
              <td>{{ display(row.semester) }}</td>
              <td>{{ display(row.className) }}</td>
              <td class="cell-owner">{{ display(row.owner) }}</td>
              <td class="cell-no">{{ display(row.studentNo) }}</td>
              <td>{{ display(row.course) }}</td>
              <td>{{ toNumber(row.credit) }}</td>
              <td class="cell-score" :class="scoreClass(row.score)">{{ toNumber(row.score) }}</td>
              <td class="cell-time">{{ display(row.gradedTime) }}</td>
            </tr>
            <tr v-if="filteredScores.length === 0">
              <td colspan="8" class="empty-cell">暂无成绩记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 教师端成绩查看逻辑
 * - 支持从 /teacher/students 跳转过来时通过 query 预选筛选条件
 * - 数据严格按 taughtClasses 行级隔离
 */
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import request from '../../utils/request.js'
import { showToast } from '../../utils/message.js'

const route = useRoute()

/** 空值兜底 */
const display = (v) => (v === undefined || v === null || v === '' ? '—' : v)
/** 安全转数字 */
const toNumber = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** 当前登录教师 */
const teacher = computed(() => {
  try { return JSON.parse(localStorage.getItem('currentTeacher') || '{}'); } catch (error) { return {}; }
})
/** 任教班级 */
const taughtClasses = computed(() =>
  teacher.value && Array.isArray(teacher.value.taughtClasses) ? teacher.value.taughtClasses : []
)

/** 任教学生与成绩（后端按任教班级过滤） */
const allStudents = ref([])
const allScores = ref([])

const loadList = async () => {
  try {
    const [u, s] = await Promise.all([
      request.get('/user', { params: { role: 'user', size: 1000 } }),
      request.get('/scores')
    ])
    allStudents.value = (u.list || []).filter((x) => taughtClasses.value.includes(x.className))
    allScores.value = s.list || []
  } catch (e) {
    showToast(e.message || '加载成绩失败', 'error')
  }
}
onMounted(loadList)

/** 筛选：班级 */
const filterClass = ref('')
/** 筛选：学号 */
const filterStudentNo = ref('')
/** 筛选：关键字 */
const keyword = ref('')

/** 从 query 初始化筛选（来自 /teacher/students 的跳转） */
watch(
  () => route.query,
  (q) => {
    if (q.className) filterClass.value = String(q.className)
    if (q.studentNo) filterStudentNo.value = String(q.studentNo)
  },
  { immediate: true }
)

/** 当前班级下的学生（联动） */
const classStudents = computed(() => {
  if (!filterClass.value) return allStudents.value
  return allStudents.value.filter((s) => s.className === filterClass.value)
})

/** 过滤后的成绩 */
const filteredScores = computed(() => {
  let list = [...allScores.value]
  if (filterClass.value) list = list.filter((s) => s.className === filterClass.value)
  if (filterStudentNo.value) list = list.filter((s) => s.studentNo === filterStudentNo.value)
  const kw = keyword.value.trim()
  if (kw) {
    list = list.filter(
      (s) =>
        (s.course && s.course.includes(kw)) ||
        (s.studentNo && String(s.studentNo).includes(kw)) ||
        (s.owner && s.owner.includes(kw))
    )
  }
  // 班级 + 学期 + 学生排序，同类成绩聚在一起
  list.sort((a, b) => {
    if ((a.className || '').localeCompare(b.className || '')) return (a.className || '').localeCompare(b.className || '')
    if ((a.semester || '').localeCompare(b.semester || '')) return (a.semester || '').localeCompare(b.semester || '')
    return ((a.studentNo || '').localeCompare(b.studentNo || ''))
  })
  return list
})

/** 统计 */
const avgScore = computed(() => {
  const rows = filteredScores.value
  if (rows.length === 0) return '0.0'
  const total = rows.reduce((sum, r) => sum + toNumber(r.score), 0)
  return (total / rows.length).toFixed(1)
})
const maxScore = computed(() => {
  const rows = filteredScores.value
  if (rows.length === 0) return 0
  return Math.max(...rows.map((r) => toNumber(r.score)))
})
const failCount = computed(() =>
  filteredScores.value.filter((r) => toNumber(r.score) < 60).length
)

/** 成绩颜色类（不及格红 / 及格绿） */
const scoreClass = (score) => {
  const s = toNumber(score)
  if (s < 60) return 'is-red'
  if (s >= 90) return 'is-green'
  return ''
}

/** 重置筛选 */
const resetFilter = () => {
  filterClass.value = ''
  filterStudentNo.value = ''
  keyword.value = ''
}

/** 导出筛选结果 CSV */
const handleExport = () => {
  if (filteredScores.value.length === 0) {
    showToast('暂无可导出的成绩', 'warning')
    return
  }
  const rows = [
    ['高校教学档案管理系统 - 教师端成绩导出'],
    ['导出时间', new Date().toLocaleString('zh-CN')],
    ['任教教师', '李建国 · 计算机学院'],
    [],
    ['学年学期', '班级', '学生', '学号', '课程', '学分', '成绩', '录入时间']
  ]
  filteredScores.value.forEach((r) => {
    rows.push([
      display(r.semester), display(r.className), display(r.owner),
      display(r.studentNo), display(r.course), toNumber(r.credit),
      toNumber(r.score), display(r.gradedTime)
    ])
  })
  const esc = (v) => `"${String(v === undefined || v === null ? '' : v).replace(/"/g, '""')}"`
  const csv = rows.map((row) => row.map(esc).join(',')).join('\r\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `教师端成绩导出_${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
  showToast(`已导出 ${filteredScores.value.length} 条成绩记录`, 'success')
}
</script>

<style scoped>
.teacher-scores {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 1200px;
}

.page-header {
  padding: 20px 24px;
  background: linear-gradient(135deg, #6e94bd 0%, #5d87b5 55%, #4f7aa8 100%);
  border-radius: 10px;
  color: #fff;
}
.page-title { margin: 0 0 6px; font-size: 19px; font-weight: 600; }
.page-sub { margin: 0; font-size: 13px; opacity: 0.9; }

/* 筛选条 */
.filter-bar {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 14px;
  padding: 18px 22px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}
.filter-item { display: flex; flex-direction: column; gap: 4px; }
.filter-label { font-size: 12px; color: #8496a9; }
.filter-select, .filter-input {
  padding: 7px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  min-width: 200px;
}
.filter-input { min-width: 220px; }
.filter-select:focus, .filter-input:focus { border-color: #5d87b5; }
.reset-btn {
  padding: 7px 18px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
}
.reset-btn:hover { color: #fff; background: #5d87b5; border-color: #5d87b5; }

/* 统计卡 */
.stat-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.stat-card {
  padding: 18px 20px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}
.stat-label { margin: 0 0 8px; font-size: 13px; color: #8496a9; }
.stat-value { margin: 0; font-size: 26px; font-weight: 600; color: #5d87b5; }
.stat-value.is-green { color: #4d8a6d; }
.stat-value.is-red { color: #d66a6a; }

/* 表格 */
.table-card { padding: 20px 24px; background: #fff; border: 1px solid #e3eaf2; border-radius: 10px; }
.card-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
.table-title { margin: 0; font-size: 15px; font-weight: 600; color: #2b4a6f; }
.actions { display: flex; align-items: center; gap: 12px; }
.result-tip { font-size: 12px; color: #8496a9; }
.export-btn {
  padding: 6px 16px; font-size: 12px; color: #fff; background: #5d87b5;
  border: none; border-radius: 5px; cursor: pointer;
}
.export-btn:hover { background: #4f7aa8; }

.table-wrap { overflow-x: auto; border: 1px solid #e3eaf2; border-radius: 8px; }
.data-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.data-table th {
  padding: 11px 12px; text-align: left; font-weight: 500; font-size: 12px;
  color: #6e83a0; background: #f2f5f9; border-bottom: 1px solid #e3eaf2; white-space: nowrap;
}
.data-table td { padding: 11px 12px; color: #2c3e50; border-bottom: 1px solid #eef3f8; }
.data-row:hover { background: #f7fafd; }
.cell-owner { color: #5d87b5; font-weight: 500; }
.cell-no { color: #8496a9; font-family: monospace; font-size: 12px; }
.cell-score { font-weight: 600; color: #5d87b5; }
.cell-score.is-green { color: #4d8a6d; }
.cell-score.is-red { color: #d66a6a; }
.cell-time { color: #8496a9; white-space: nowrap; }
.empty-cell { text-align: center; color: #a6b4c4; padding: 30px 0 !important; }

@media (max-width: 900px) {
  .stat-grid { grid-template-columns: repeat(2, 1fr); }
}
</style>
