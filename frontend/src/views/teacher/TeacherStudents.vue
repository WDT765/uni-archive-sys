<template>
  <!--
    TeacherStudents.vue：教师端 → 任教班级概览
    - 权限：仅 teacher 角色，数据严格限定在 currentTeacher.taughtClasses（计科2201班 / 计科2403班）
    - 内容：班级切换 + 每班统计卡片 + 学生列表表格 + 快速跳转成绩
    - 风格：简约蓝色教务风，与 TeacherDashboard.vue / TeacherArchives.vue 保持一致
    - 所有数组均做空值保护；字段缺失兜底显示「—」
  -->
  <div class="teacher-students">
    <!-- ========== 页面标题栏 ========== -->
    <div class="page-header">
      <h1 class="page-title">任教班级概览</h1>
      <p class="page-sub">
        李建国 · 计算机学院讲师 · 共 {{ taughtClasses.length }} 个班级 / {{ allStudents.length }} 名学生
      </p>
    </div>

    <!-- ========== 班级 Tab 切换 ========== -->
    <div class="class-tabs">
      <button
        v-for="cls in taughtClasses"
        :key="cls"
        class="class-tab"
        :class="{ 'is-active': activeClass === cls }"
        type="button"
        @click="activeClass = cls"
      >
        {{ cls }}
      </button>
    </div>

    <!-- ========== 统计卡片 ========== -->
    <div class="stat-grid">
      <div class="stat-card">
        <p class="stat-label">班级人数</p>
        <p class="stat-value">{{ currentClassStudents.length }}</p>
        <p class="stat-desc">当前班级在册学生数</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">成绩课程数</p>
        <p class="stat-value">{{ currentClassCourses }}</p>
        <p class="stat-desc">当前班级所有学生总课程数</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">待处理申诉</p>
        <p class="stat-value is-gold">{{ currentClassPendingAppeals }}</p>
        <p class="stat-desc">该班级学生提交的成绩申诉</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">待审核材料</p>
        <p class="stat-value">{{ currentClassPendingMaterials }}</p>
        <p class="stat-desc">该班级学生提交的补充材料</p>
      </div>
    </div>

    <!-- ========== 学生列表 ========== -->
    <div class="table-card">
      <div class="card-head">
        <h2 class="table-title">{{ activeClass }} · 学生名单</h2>
        <div class="filter-wrap">
          <input
            class="filter-input"
            type="text"
            v-model.trim="keyword"
            placeholder="搜索姓名 / 学号"
          />
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>序号</th>
              <th>学生姓名</th>
              <th>学号</th>
              <th>性别</th>
              <th>专业</th>
              <th>年级</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, idx) in filteredStudents" :key="row.studentNo" class="data-row">
              <td class="cell-index">{{ idx + 1 }}</td>
              <td class="cell-owner">{{ display(row.owner) }}</td>
              <td class="cell-no">{{ display(row.studentNo) }}</td>
              <td>{{ display(row.gender) }}</td>
              <td>{{ display(row.major) }}</td>
              <td>{{ display(row.grade) }}</td>
              <td>
                <button class="op-btn" @click="goScores(row)">查看成绩</button>
              </td>
            </tr>
            <!-- 空数据兜底 -->
            <tr v-if="filteredStudents.length === 0">
              <td colspan="7" class="empty-cell">暂无该班级学生数据</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 教师端任教班级概览逻辑
 * - 身份：readCurrentTeacher()，未登录兜底显示 null
 * - 数据：全部来自 teacherWorkspace.js，按 taughtClasses 行级隔离
 */
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import request from '../../utils/request.js'
import { showToast } from '../../utils/message.js'

const router = useRouter()

/** 通用空值兜底 */
const display = (value) =>
  value === undefined || value === null || value === '' ? '—' : value

/** 当前登录教师 */
const teacher = computed(() => {
  try { return JSON.parse(localStorage.getItem('currentTeacher') || '{}'); } catch (error) { return {}; }
})

/** 任教班级（来自教师 mock 的 taughtClasses） */
const taughtClasses = computed(() =>
  teacher.value && Array.isArray(teacher.value.taughtClasses) ? teacher.value.taughtClasses : []
)

/** 当前选中的班级（默认取第一个） */
const activeClass = ref((taughtClasses.value || [])[0] || '')

/** 切换教师时同步 activeClass */
import { watch } from 'vue'
watch(
  taughtClasses,
  (val) => {
    if (!val.includes(activeClass.value) && val.length > 0) {
      activeClass.value = val[0]
    }
  },
  { immediate: true }
)

/** 学生 / 成绩 / 申诉 / 材料原始数据（均来自后端） */
const allStudents = ref([])
const scores = ref([])
const appeals = ref([])
const materials = ref([])

const loadList = async () => {
  try {
    const [u, s, a, m] = await Promise.all([
      request.get('/user', { params: { role: 'user', size: 1000 } }),
      request.get('/scores'),
      request.get('/appeals'),
      request.get('/materials')
    ])
    allStudents.value = (u.list || []).filter((x) => taughtClasses.value.includes(x.className))
    scores.value = s.list || []
    appeals.value = a.list || []
    materials.value = m.list || []
  } catch (e) {
    showToast(e.message || '加载数据失败', 'error')
  }
}
onMounted(loadList)

/** 当前班级的学生（空数组兜底） */
const currentClassStudents = computed(() =>
  allStudents.value.filter((s) => s.className === activeClass.value)
)

/** 当前班级所有课程数 */
const currentClassCourses = computed(() =>
  scores.value.filter((s) => s.className === activeClass.value).length
)

/** 当前班级待处理申诉数 */
const currentClassPendingAppeals = computed(() =>
  appeals.value.filter((a) => a.className === activeClass.value && a.status === '待处理').length
)

/** 当前班级待审核材料数 */
const currentClassPendingMaterials = computed(() =>
  materials.value.filter((m) => m.className === activeClass.value && m.status === '待审核').length
)

/** 搜索关键字 */
const keyword = ref('')

/** 过滤后的学生列表（姓名 / 学号模糊匹配） */
const filteredStudents = computed(() => {
  const kw = keyword.value.trim()
  if (!kw) return currentClassStudents.value
  return currentClassStudents.value.filter(
    (s) =>
      (s.owner && s.owner.includes(kw)) ||
      (s.studentNo && String(s.studentNo).includes(kw))
  )
})

/** 跳转到成绩页面（按学号筛选） */
const goScores = (student) => {
  if (!student) return
  // 通过 query 参数传递筛选条件，目标页面读取后应用过滤
  router.push({
    path: '/teacher/scores',
    query: { studentNo: student.studentNo, className: student.className }
  })
}
</script>

<style scoped>
/* ========== 基础布局 ========== */
.teacher-students {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 1120px;
}

.page-header {
  padding: 20px 24px;
  background: linear-gradient(135deg, #6e94bd 0%, #5d87b5 55%, #4f7aa8 100%);
  border-radius: 10px;
  color: #fff;
}

.page-title {
  margin: 0 0 6px;
  font-size: 19px;
  font-weight: 600;
}

.page-sub {
  margin: 0;
  font-size: 13px;
  opacity: 0.9;
}

/* ========== 班级 Tab ========== */
.class-tabs {
  display: flex;
  gap: 8px;
  padding: 4px;
}

.class-tab {
  padding: 9px 22px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 20px;
  cursor: pointer;
  transition: all 0.2s;
}

.class-tab:hover {
  background: #eaf1f8;
}

.class-tab.is-active {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* ========== 统计卡片 ========== */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.stat-card {
  padding: 20px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.stat-label {
  margin: 0 0 10px;
  font-size: 13px;
  color: #8496a9;
}

.stat-value {
  margin: 0 0 8px;
  font-size: 28px;
  font-weight: 600;
  color: #5d87b5;
}

.stat-value.is-gold {
  color: #c99a4b;
}

.stat-desc {
  margin: 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* ========== 表格 ========== */
.table-card {
  padding: 20px 24px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}

.table-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.filter-input {
  padding: 7px 12px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  width: 220px;
  transition: border-color 0.2s;
}

.filter-input:focus {
  border-color: #5d87b5;
}

.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.data-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.data-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.data-row:hover {
  background: #f7fafd;
}

.cell-index {
  color: #a6b4c4;
  width: 50px;
}

.cell-owner {
  color: #5d87b5;
  font-weight: 500;
}

.cell-no {
  color: #8496a9;
  font-family: monospace;
  font-size: 12px;
}

.op-btn {
  padding: 4px 12px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.op-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 30px 0 !important;
}

/* ========== 响应式 ========== */
@media (max-width: 900px) {
  .stat-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
