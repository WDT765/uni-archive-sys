<template>
  <!--
    TeacherDashboard.vue：教师端首页仪表盘（后端联调版）
    - 权限：仅 teacher 角色，数据由后端 /archive 按任教班级行级过滤
    - 内容：欢迎横幅 + 4 张统计卡片 + 任教班级概览 + 最近学生档案表
    - 只读，无系统管理入口；沿用系统蓝色简约风格，不引入新依赖
  -->
  <div class="teacher-dashboard">
    <!-- ========== 欢迎横幅 ========== -->
    <div class="welcome-banner">
      <div class="welcome-left">
        <h1 class="welcome-title">欢迎回来，{{ teacherName }}</h1>
        <p class="welcome-sub">您任教 {{ taughtClasses.length }} 个班级，可查看本班学生档案（只读）</p>
      </div>
      <button class="quick-btn" @click="goArchives">查看学生档案</button>
    </div>

    <!-- ========== 统计卡片 ========== -->
    <div class="stat-grid">
      <div class="stat-card">
        <p class="stat-label">任教班级</p>
        <p class="stat-value">{{ taughtClasses.length }}</p>
        <p class="stat-desc">当前学年任教班级数</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">涉及学生</p>
        <p class="stat-value is-green">{{ studentCount }}</p>
        <p class="stat-desc">任教班级内学生人数</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">学生档案数</p>
        <p class="stat-value">{{ taughtArchives.length }}</p>
        <p class="stat-desc">本人任教班级档案总量</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">待审核档案</p>
        <p class="stat-value is-gold">{{ pendingCount }}</p>
        <p class="stat-desc">等待院系审核登记</p>
      </div>
    </div>

    <!-- ========== 班级概览 + 最近档案 ========== -->
    <div class="content-grid">
      <!-- 任教班级 -->
      <div class="info-card">
        <h3 class="card-title">任教班级概览</h3>
        <ul class="class-list">
          <li v-for="item in classOverview" :key="item.className" class="class-item">
            <div class="class-head">
              <span class="class-name">{{ item.className }}</span>
              <span class="class-count">{{ item.studentCount }} 名学生 · {{ item.archiveCount }} 份档案</span>
            </div>
            <p class="class-major">{{ item.major }}</p>
          </li>
          <li v-if="classOverview.length === 0" class="empty-cell">暂无任教班级数据</li>
        </ul>
      </div>

      <!-- 最近档案 -->
      <div class="info-card">
        <div class="card-head">
          <h3 class="card-title">最近学生档案</h3>
          <button class="link-btn" @click="goArchives">查看全部 →</button>
        </div>
        <table class="mini-table">
          <thead>
            <tr>
              <th>学生姓名</th>
              <th>档案名称</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in recentArchives" :key="row.archiveNo" class="mini-row" @click="goArchives">
              <td class="cell-owner">{{ row.owner }}</td>
              <td class="cell-name" :title="row.archiveName">{{ row.archiveName }}</td>
              <td>
                <span class="status-tag" :class="row.status === '待审核' ? 'is-pending' : 'is-archived'">
                  {{ row.status }}
                </span>
              </td>
            </tr>
            <tr v-if="recentArchives.length === 0">
              <td colspan="3" class="empty-cell">暂无学生档案</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 教师端仪表盘逻辑（后端联调版）
 * - 身份：GET /auth/profile 返回当前教师（teacherName / taughtClasses）
 * - 数据：GET /archive，后端按任教班级行级过滤，前端仅做统计与展示
 * - 只读，无系统管理权限
 */
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import request from '../utils/request.js'

const router = useRouter()

const teacher = ref({})
const teacherName = computed(() => teacher.value?.teacherName || '教师')
const taughtClasses = computed(() =>
  Array.isArray(teacher.value?.taughtClasses) ? teacher.value.taughtClasses : []
)

/** 任教班级内的学生档案（后端已按任教班级行级过滤） */
const taughtArchives = ref([])

const loadData = async () => {
  try {
    const [profile, data] = await Promise.all([
      request.get('/auth/profile'),
      request.get('/archive', { params: { size: 1000 } })
    ])
    teacher.value = profile || {}
    taughtArchives.value = data.list || []
  } catch (e) {
    console.error('加载教师仪表盘数据失败:', e)
  }
}
onMounted(loadData)

/** 涉及学生数（按学号去重） */
const studentCount = computed(
  () => new Set(taughtArchives.value.map((a) => a.studentNo)).size
)

/** 待审核档案数 */
const pendingCount = computed(
  () => taughtArchives.value.filter((a) => a.status === '待审核').length
)

/** 班级概览：每班学生数 / 档案数 / 专业 */
const classOverview = computed(() =>
  taughtClasses.value.map((className) => {
    const rows = taughtArchives.value.filter((a) => a.className === className)
    return {
      className,
      studentCount: new Set(rows.map((a) => a.studentNo)).size,
      archiveCount: rows.length,
      major: rows.length ? rows[0].major : '—'
    }
  })
)

/** 最近 6 条档案（后端按 create_time DESC 返回） */
const recentArchives = computed(() => taughtArchives.value.slice(0, 6))

/** 跳转学生档案页 */
const goArchives = () => router.push('/teacher/archives')
</script>

<style scoped>
.teacher-dashboard {
  max-width: 1080px;
}

/* 欢迎横幅：沿用系统蓝色渐变 */
.welcome-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  padding: 24px 28px;
  margin-bottom: 16px;
  background: linear-gradient(135deg, #6e94bd 0%, #5d87b5 55%, #4f7aa8 100%);
  border-radius: 12px;
  color: #fff;
}

.welcome-title {
  margin: 0 0 6px;
  font-size: 20px;
  font-weight: 600;
}

.welcome-sub {
  margin: 0;
  font-size: 13px;
  opacity: 0.85;
}

.quick-btn {
  padding: 9px 22px;
  font-size: 13px;
  color: #3f6a99;
  background: rgba(255, 255, 255, 0.92);
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.quick-btn:hover {
  background: #fff;
}

/* 统计卡片：4 列 */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 16px;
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

.stat-value.is-green {
  color: #4d8a6d;
}

.stat-value.is-gold {
  color: #c99a4b;
}

.stat-desc {
  margin: 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* 左右内容区 */
.content-grid {
  display: grid;
  grid-template-columns: 1fr 1.3fr;
  gap: 16px;
  align-items: start;
}

.info-card {
  padding: 20px 22px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.card-title {
  margin: 0 0 14px;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.card-head .card-title {
  margin: 0;
}

.link-btn {
  padding: 0;
  font-size: 12px;
  color: #5d87b5;
  background: none;
  border: none;
  cursor: pointer;
}

.link-btn:hover {
  text-decoration: underline;
}

/* 班级列表 */
.class-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.class-item {
  padding: 12px 0;
  border-bottom: 1px solid #eef3f8;
}

.class-item:last-child {
  border-bottom: none;
}

.class-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.class-name {
  font-size: 14px;
  font-weight: 600;
  color: #2b4a6f;
}

.class-count {
  font-size: 12px;
  color: #8496a9;
  white-space: nowrap;
}

.class-major {
  margin: 4px 0 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* 最近档案表 */
.mini-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.mini-table th {
  padding: 10px 12px;
  text-align: left;
  font-weight: 500;
  color: #8496a9;
  background: #f7fafd;
}

.mini-table td {
  padding: 10px 12px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.mini-row {
  cursor: pointer;
  transition: background-color 0.2s;
}

.mini-row:hover {
  background: #f7fafd;
}

.cell-owner {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

.cell-name {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-tag {
  display: inline-block;
  padding: 2px 8px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.status-tag.is-archived {
  color: #4d8a6d;
  background: #e8f4ec;
}

.status-tag.is-pending {
  color: #c99a4b;
  background: #faf3e6;
}

.empty-cell {
  padding: 24px 12px;
  text-align: center;
  color: #a6b4c4;
}

@media (max-width: 900px) {
  .stat-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .content-grid {
    grid-template-columns: 1fr;
  }
}
</style>
