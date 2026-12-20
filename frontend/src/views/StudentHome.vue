<template>
  <!--
    StudentHome.vue：学生端首页概览
    - 卡片：待办事项 / 档案统计 / 最近通知 / 快捷入口
    - 数据：身份、档案、材料、申请与公告均来自后端接口
    - 只读展示，仅快捷入口做页面跳转，不修改任何既有页面逻辑
  -->
  <div class="student-home">
    <!-- 欢迎横幅 -->
    <div class="welcome-card">
      <div>
        <h1 class="welcome-title">欢迎回来，{{ currentName }}</h1>
        <p class="welcome-sub">{{ currentClassName }} · {{ currentStudentNo }}</p>
      </div>
      <span class="role-tag">学生用户</span>
    </div>

    <!-- 四张概览卡片 -->
    <div class="home-grid">
      <!-- 待办事项 -->
      <div class="home-card">
        <div class="card-head">
          <h2 class="card-title">待办事项</h2>
          <span class="card-icon icon-todo">待</span>
        </div>
        <div class="todo-item">
          <span class="todo-label">待审核材料</span>
          <span class="todo-value is-warn">{{ pendingMaterials }}</span>
          <span class="todo-unit">份</span>
        </div>
        <div class="todo-item">
          <span class="todo-label">待处理档案申请</span>
          <span class="todo-value is-blue">{{ pendingApplications }}</span>
          <span class="todo-unit">件</span>
        </div>
        <p class="card-foot">数据来自材料提交与档案申请记录</p>
      </div>

      <!-- 档案统计 -->
      <div class="home-card">
        <div class="card-head">
          <h2 class="card-title">档案统计</h2>
          <span class="card-icon icon-archive">档</span>
        </div>
        <div class="archive-stat">
          <span class="stat-value">{{ archivedCount }}</span>
          <span class="stat-unit">份已归档档案</span>
        </div>
        <div class="stat-progress">
          <div class="progress-fill" :style="{ width: archivePercent + '%' }"></div>
        </div>
        <p class="card-foot">共 {{ myArchives.length }} 份本人档案，归档率 {{ archivePercent }}%</p>
      </div>

      <!-- 最近通知 -->
      <div class="home-card">
        <div class="card-head">
          <h2 class="card-title">最近通知</h2>
          <span class="card-icon icon-notice">通</span>
        </div>
        <ul class="notice-list">
          <li v-for="item in recentNotices" :key="item.id" class="notice-item">
            <span class="notice-title">{{ item.title }}</span>
            <span class="notice-time">{{ item.time }}</span>
          </li>
          <li v-if="recentNotices.length === 0" class="notice-empty">暂无最近通知</li>
        </ul>
      </div>

      <!-- 快捷入口 -->
      <div class="home-card">
        <div class="card-head">
          <h2 class="card-title">快捷入口</h2>
          <span class="card-icon icon-quick">捷</span>
        </div>
        <div class="quick-list">
          <button class="quick-btn" @click="go('/student/materials')">
            <span class="quick-name">材料提交</span>
            <span class="quick-arrow">→</span>
          </button>
          <button class="quick-btn" @click="go('/student/applications')">
            <span class="quick-name">档案申请</span>
            <span class="quick-arrow">→</span>
          </button>
        </div>
        <p class="card-foot">常用功能一步直达</p>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 学生端首页概览逻辑（后端联调版）
 * - 身份：GET /api/auth/profile
 * - 统计：GET /api/dashboard/student、/api/archive、/api/materials、/api/applications
 * - 最近通知：GET /api/notices
 */
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const router = useRouter()

const profile = ref({})
const archives = ref([])
const materials = ref([])
const applications = ref([])
const notices = ref([])

const loadPage = async () => {
  try {
    const [p, a, m, app, n] = await Promise.all([
      request.get('/auth/profile'),
      request.get('/archive', { params: { page: 1, size: 1000 } }),
      request.get('/materials'),
      request.get('/applications'),
      request.get('/notices')
    ])
    profile.value = p || {}
    archives.value = a.list || []
    materials.value = m.list || []
    applications.value = app.list || []
    notices.value = n.list || []
  } catch (e) {
    showToast(e.message || '加载首页数据失败', 'error')
  }
}
onMounted(loadPage)

const currentName = computed(() => profile.value.owner || '同学')
const currentStudentNo = computed(() => profile.value.studentNo || '—')
const currentClassName = computed(() => profile.value.className || '—')

const myArchives = computed(() => archives.value)
const archivedCount = computed(() => archives.value.filter((a) => a.status === '已归档').length)
const archivePercent = computed(() => {
  if (!archives.value.length) return 0
  return Math.round((archivedCount.value / archives.value.length) * 100)
})

const pendingMaterials = computed(() =>
  materials.value.filter((m) => m.status === '待审核').length
)
const pendingApplications = computed(() =>
  applications.value.filter((a) => ['待审核', '审核中'].includes(a.status)).length
)

const recentNotices = computed(() =>
  notices.value.slice(0, 3).map((n) => ({ id: n.id, title: n.title, time: n.time }))
)

const go = (path) => router.push(path)
</script>

<style scoped>
.student-home {
  max-width: 1080px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 欢迎横幅 */
.welcome-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 22px 26px;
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

.role-tag {
  padding: 4px 14px;
  font-size: 12px;
  color: #3f6a99;
  background: rgba(255, 255, 255, 0.92);
  border-radius: 12px;
}

/* 卡片网格 */
.home-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.home-card {
  padding: 20px 22px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.card-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.card-icon {
  width: 28px;
  height: 28px;
  line-height: 28px;
  text-align: center;
  font-size: 12px;
  color: #fff;
  border-radius: 8px;
}

.icon-todo { background: #c99a4b; }
.icon-archive { background: #5d87b5; }
.icon-notice { background: #4d8a6d; }
.icon-quick { background: #8496a9; }

/* 待办 */
.todo-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid #eef3f8;
}

.todo-item:last-of-type {
  border-bottom: none;
}

.todo-label {
  flex: 1;
  font-size: 13px;
  color: #6e83a0;
}

.todo-value {
  font-size: 24px;
  font-weight: 600;
}

.todo-value.is-warn { color: #c99a4b; }
.todo-value.is-blue { color: #5d87b5; }

.todo-unit {
  font-size: 12px;
  color: #8496a9;
}

.card-foot {
  margin: 12px 0 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* 档案统计 */
.archive-stat {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 12px;
}

.stat-value {
  font-size: 30px;
  font-weight: 600;
  color: #5d87b5;
}

.stat-unit {
  font-size: 13px;
  color: #8496a9;
}

.stat-progress {
  height: 8px;
  background: #eef3f8;
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: #5d87b5;
  border-radius: 4px;
}

/* 最近通知 */
.notice-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.notice-item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 0;
  border-bottom: 1px solid #eef3f8;
}

.notice-item:last-child {
  border-bottom: none;
}

.notice-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: #2c3e50;
}

.notice-time {
  flex: none;
  font-size: 12px;
  color: #a6b4c4;
}

.notice-empty {
  padding: 20px 0;
  text-align: center;
  font-size: 13px;
  color: #a6b4c4;
}

/* 快捷入口 */
.quick-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.quick-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  font-size: 13px;
  color: #3f6a99;
  background: #f7fafd;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.quick-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.quick-arrow {
  font-size: 16px;
}

@media (max-width: 900px) {
  .home-grid {
    grid-template-columns: 1fr;
  }
}
</style>
