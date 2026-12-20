<template>
  <!--
    TeacherHome.vue：教师端 → 首页工作台（登录默认首页 /teacher/home）
    - 权限：仅 teacher 角色，所有数据由后端按 taughtClasses 行级过滤
    - 模块：欢迎卡片 / 统计看板 / 待办列表 / 最近通知 / 快捷入口
    - 点击待办项可直接跳转对应业务页面（带 query 预选）
  -->
  <div class="teacher-home">
    <!-- ========== 欢迎卡片 ========== -->
    <div class="welcome-card">
      <div class="welcome-left">
        <div class="avatar">
          <svg viewBox="0 0 24 24" width="36" height="36">
            <circle cx="12" cy="8" r="4" fill="#fff" />
            <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" fill="#fff" />
          </svg>
        </div>
        <div class="welcome-info">
          <p class="welcome-tip">早上好 / 下午好</p>
          <h1 class="welcome-title">
            {{ display(teacher?.teacherName) }} 老师
            <span v-if="teacher?.title" class="welcome-title-sub">· {{ teacher.title }}</span>
          </h1>
          <p class="welcome-meta">
            <span v-if="teacher?.department">🏛️ {{ teacher.department }}</span>
            <span class="meta-dot">·</span>
            <span>🎓 任教班级：{{ taughtClassesText }}</span>
          </p>
        </div>
      </div>
      <div class="welcome-right">
        <div class="date-block">
          <p class="date-day">{{ todayDay }}</p>
          <p class="date-ym">{{ todayYM }}</p>
          <p class="date-week">{{ todayWeek }}</p>
        </div>
      </div>
    </div>

    <!-- ========== 统计看板 ========== -->
    <div class="stats-grid">
      <div class="stat-card" v-for="item in stats" :key="item.key" @click="goStats(item)">
        <div class="stat-icon" :style="{ background: item.bg }">{{ item.icon }}</div>
        <div class="stat-info">
          <p class="stat-value">{{ item.value }}</p>
          <p class="stat-label">{{ item.label }}</p>
        </div>
        <span class="stat-arrow">›</span>
      </div>
    </div>

    <!-- ========== 主内容：待办 + 通知 ========== -->
    <div class="main-row">
      <!-- 待办列表 -->
      <div class="panel panel-todo">
        <div class="panel-head">
          <h2 class="panel-title">待办事项</h2>
          <span class="panel-total">共 {{ totalTodo }} 项</span>
        </div>
        <div class="todo-section" v-if="pendingMaterials.length">
          <p class="section-label">📝 待审补充材料（{{ pendingMaterials.length }}）</p>
          <div
            class="todo-item"
            v-for="m in pendingMaterials"
            :key="'m-' + m.no"
            @click="go('/teacher/material-review')"
          >
            <div class="todo-main">
              <span class="todo-class">{{ display(m.className) }}</span>
              <span class="todo-name">{{ display(m.owner) }} · {{ display(m.name) }}</span>
            </div>
            <span class="todo-sub">{{ display(m.submitTime) }}</span>
          </div>
        </div>
        <div class="todo-section" v-if="pendingAppeals.length">
          <p class="section-label">⚖️ 待处理成绩申诉（{{ pendingAppeals.length }}）</p>
          <div
            class="todo-item"
            v-for="a in pendingAppeals"
            :key="'a-' + a.no"
            @click="go('/teacher/appeals')"
          >
            <div class="todo-main">
              <span class="todo-class">{{ display(a.className) }}</span>
              <span class="todo-name">{{ display(a.owner) }} · {{ display(a.course) }}</span>
            </div>
            <span class="todo-sub">{{ display(a.submitTime) }}</span>
          </div>
        </div>
        <div class="todo-section" v-if="pendingBorrows.length">
          <p class="section-label">📂 待审批档案借阅（{{ pendingBorrows.length }}）</p>
          <div
            class="todo-item"
            v-for="b in pendingBorrows"
            :key="'b-' + b.no"
            @click="go('/teacher/borrow-approve')"
          >
            <div class="todo-main">
              <span class="todo-class">{{ display(b.className) }}</span>
              <span class="todo-name">{{ display(b.owner) }} · {{ display(b.archiveName) }}</span>
            </div>
            <span class="todo-sub">{{ display(b.submitTime) }}</span>
          </div>
        </div>
        <div class="todo-empty" v-if="totalTodo === 0">🎉 没有待办事项，辛苦了！</div>
      </div>

      <!-- 右侧栏 -->
      <div class="side-col">
        <!-- 最近通知 -->
        <div class="panel">
          <div class="panel-head">
            <h2 class="panel-title">最近通知</h2>
            <span class="panel-total">未读 {{ unreadCount }}</span>
          </div>
          <div
            v-if="recentMessages.length"
            class="msg-item"
            v-for="msg in recentMessages"
            :key="msg.id"
            :class="{ 'is-unread': msg.unread }"
            @click="handleMessageClick(msg)"
          >
            <div class="msg-dot" :class="{ 'is-unread': msg.unread }"></div>
            <div class="msg-body">
              <p class="msg-title">{{ display(msg.title) }}</p>
              <p class="msg-time">{{ display(msg.time) }}</p>
            </div>
          </div>
          <div v-else class="todo-empty">暂无通知</div>
        </div>

        <!-- 快捷入口 -->
        <div class="panel">
          <div class="panel-head">
            <h2 class="panel-title">快捷入口</h2>
          </div>
          <div class="quick-grid">
            <button class="quick-btn" type="button" @click="go('/teacher/material-review')">
              <span class="quick-icon">📝</span>
              <span class="quick-label">材料审核</span>
            </button>
            <button class="quick-btn" type="button" @click="go('/teacher/scores')">
              <span class="quick-icon">📊</span>
              <span class="quick-label">成绩查看</span>
            </button>
            <button class="quick-btn" type="button" @click="go('/teacher/archive-list')">
              <span class="quick-icon">📁</span>
              <span class="quick-label">学生档案</span>
            </button>
            <button class="quick-btn" type="button" @click="go('/teacher/messages')">
              <span class="quick-icon">🔔</span>
              <span class="quick-label">消息中心</span>
            </button>
            <button class="quick-btn" type="button" @click="go('/teacher/students')">
              <span class="quick-icon">👥</span>
              <span class="quick-label">班级概览</span>
            </button>
            <button class="quick-btn" type="button" @click="go('/teacher/profile')">
              <span class="quick-icon">👤</span>
              <span class="quick-label">个人中心</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 教师端首页工作台逻辑（后端联调版）
 * - 身份与任教班级：GET /api/auth/profile
 * - 统计看板：GET /api/dashboard/teacher
 * - 待办与通知：/api/materials、/api/appeals、/api/borrow、/api/messages
 */
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import request from '../../utils/request.js'
import { showToast } from '../../utils/message.js'

const router = useRouter()
const display = (v) => (v === undefined || v === null || v === '' ? '—' : v)

const teacher = ref({})
const dashboard = ref({})
const materials = ref([])
const appeals = ref([])
const borrows = ref([])
const messages = ref([])

const taughtClasses = computed(() =>
  teacher.value && Array.isArray(teacher.value.taughtClasses) ? teacher.value.taughtClasses : []
)
const taughtClassesText = computed(() => taughtClasses.value.join('、') || '—')

const loadPage = async () => {
  try {
    const [profile, dash, mat, app, borrow, msg] = await Promise.all([
      request.get('/auth/profile'),
      request.get('/dashboard/teacher'),
      request.get('/materials'),
      request.get('/appeals'),
      request.get('/borrow'),
      request.get('/messages')
    ])
    teacher.value = profile || {}
    dashboard.value = dash || {}
    materials.value = mat.list || []
    appeals.value = app.list || []
    borrows.value = borrow.list || []
    messages.value = (msg.list || []).map((m) => ({ ...m, read: !!m.read }))
  } catch (e) {
    showToast(e.message || '加载首页数据失败', 'error')
  }
}
onMounted(loadPage)

/* ========== 日期 ========== */
const now = new Date()
const todayDay = String(now.getDate()).padStart(2, '0')
const todayYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
const todayWeek = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][now.getDay()]

/* ========== 统计卡片 ========== */
const pendingMaterials = computed(() => materials.value.filter((m) => m.status === '待审核'))
const pendingAppeals = computed(() => appeals.value.filter((a) => a.status === '待处理'))
const pendingBorrows = computed(() => borrows.value.filter((b) => b.status === '待审批'))

const stats = computed(() => [
  {
    key: 'classes',
    label: '任教班级',
    value: taughtClasses.value.length || (dashboard.value.classes || []).length,
    bg: 'linear-gradient(135deg,#6e94bd,#5d87b5)',
    icon: '🏫',
    path: '/teacher/students'
  },
  {
    key: 'students',
    label: '管辖学生',
    value: dashboard.value.studentCount ?? 0,
    bg: 'linear-gradient(135deg,#7aa37c,#5f8a62)',
    icon: '👥',
    path: '/teacher/students'
  },
  {
    key: 'materials',
    label: '待审材料',
    value: dashboard.value.pendingMaterials ?? pendingMaterials.value.length,
    bg: 'linear-gradient(135deg,#d8a86e,#c99a4b)',
    icon: '📝',
    path: '/teacher/material-review'
  },
  {
    key: 'appeals',
    label: '待处理申诉',
    value: dashboard.value.pendingAppeals ?? pendingAppeals.value.length,
    bg: 'linear-gradient(135deg,#9d7ec7,#7d5fb5)',
    icon: '⚖️',
    path: '/teacher/appeals'
  },
  {
    key: 'borrows',
    label: '待审批借阅',
    value: dashboard.value.pendingBorrows ?? pendingBorrows.value.length,
    bg: 'linear-gradient(135deg,#c48b8b,#b06868)',
    icon: '📂',
    path: '/teacher/borrow-approve'
  }
])

const goStats = (item) => {
  if (item.path) router.push(item.path)
}

/* ========== 待办合计 ========== */
const totalTodo = computed(
  () => pendingMaterials.value.length + pendingAppeals.value.length + pendingBorrows.value.length
)

/* ========== 最近通知 ========== */
const unreadCount = computed(() => messages.value.filter((m) => !m.read).length)
const recentMessages = computed(() =>
  [...messages.value].sort((a, b) => (b.time || '').localeCompare(a.time || '')).slice(0, 5)
)

const handleMessageClick = async (msg) => {
  if (msg && msg.id && !msg.read) {
    try {
      await request.put(`/messages/${msg.id}/read`)
      msg.read = true
    } catch (e) {
      showToast(e.message || '标记已读失败', 'error')
    }
  }
  router.push('/teacher/messages')
}

const go = (path) => router.push(path)
</script>

<style scoped>
.teacher-home { display: flex; flex-direction: column; gap: 18px; max-width: 1280px; }

/* === 欢迎卡片 === */
.welcome-card {
  display: flex; align-items: center; justify-content: space-between;
  padding: 26px 32px;
  background: linear-gradient(135deg, #6e94bd 0%, #5d87b5 55%, #4f7aa8 100%);
  border-radius: 12px; color: #fff;
  box-shadow: 0 4px 18px rgba(93, 135, 181, 0.25);
}
.welcome-left { display: flex; align-items: center; gap: 20px; }
.avatar {
  width: 64px; height: 64px; border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  display: flex; align-items: center; justify-content: center;
  border: 2px solid rgba(255, 255, 255, 0.4);
}
.welcome-tip { margin: 0 0 4px; font-size: 13px; opacity: 0.85; }
.welcome-title { margin: 0 0 6px; font-size: 20px; font-weight: 600; }
.welcome-title-sub { font-size: 14px; font-weight: 400; opacity: 0.9; }
.welcome-meta { margin: 0; font-size: 13px; opacity: 0.9; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.meta-dot { opacity: 0.6; }
.welcome-right { text-align: right; }
.date-block {
  background: rgba(255, 255, 255, 0.15);
  padding: 10px 18px; border-radius: 10px;
  backdrop-filter: blur(4px);
}
.date-day { margin: 0; font-size: 32px; font-weight: 600; line-height: 1; }
.date-ym { margin: 4px 0 2px; font-size: 13px; opacity: 0.9; }
.date-week { margin: 0; font-size: 13px; opacity: 0.8; }

/* === 统计看板 === */
.stats-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 14px; }
.stat-card {
  position: relative; cursor: pointer;
  display: flex; align-items: center; gap: 14px;
  padding: 16px 18px; background: #fff;
  border: 1px solid #e3eaf2; border-radius: 10px;
  transition: all 0.2s;
}
.stat-card:hover { transform: translateY(-2px); box-shadow: 0 6px 18px rgba(43, 74, 111, 0.12); border-color: #5d87b5; }
.stat-icon {
  width: 44px; height: 44px; border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-size: 20px; flex-shrink: 0;
}
.stat-info { flex: 1; min-width: 0; }
.stat-value { margin: 0; font-size: 24px; font-weight: 600; color: #2b4a6f; line-height: 1; }
.stat-label { margin: 4px 0 0; font-size: 12px; color: #8496a9; }
.stat-arrow { color: #cfdce9; font-size: 20px; flex-shrink: 0; }

/* === 主内容布局 === */
.main-row { display: grid; grid-template-columns: 1.6fr 1fr; gap: 18px; }

.panel {
  background: #fff; border: 1px solid #e3eaf2; border-radius: 10px; padding: 18px 22px;
}
.panel-todo { min-height: 380px; }
.side-col { display: flex; flex-direction: column; gap: 18px; }

.panel-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.panel-title { margin: 0; font-size: 15px; font-weight: 600; color: #2b4a6f; }
.panel-total { font-size: 12px; color: #8496a9; }

/* === 待办 === */
.todo-section { margin-bottom: 14px; }
.section-label { margin: 0 0 8px; font-size: 12px; color: #6e83a0; font-weight: 500; }
.todo-item {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 12px; background: #f7fafd;
  border-radius: 6px; cursor: pointer; transition: background 0.15s;
  margin-bottom: 6px;
}
.todo-item:hover { background: #eaf1f8; }
.todo-main { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
.todo-class {
  font-size: 11px; color: #5d87b5; background: #eaf1f8;
  padding: 2px 7px; border-radius: 4px; flex-shrink: 0;
}
.todo-name {
  font-size: 13px; color: #2c3e50;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.todo-sub { font-size: 12px; color: #a6b4c4; flex-shrink: 0; margin-left: 10px; }
.todo-empty { text-align: center; color: #a6b4c4; padding: 40px 0; font-size: 13px; }

/* === 通知 === */
.msg-item {
  display: flex; align-items: flex-start; gap: 10px;
  padding: 9px 4px; cursor: pointer; border-bottom: 1px solid #f2f5f9;
  transition: background 0.15s;
}
.msg-item:hover { background: #f7fafd; }
.msg-item:last-child { border-bottom: none; }
.msg-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: #d0d8e0; margin-top: 6px; flex-shrink: 0;
}
.msg-dot.is-unread { background: #5d87b5; box-shadow: 0 0 0 3px rgba(93, 135, 181, 0.15); }
.msg-body { flex: 1; min-width: 0; }
.msg-title {
  margin: 0 0 3px; font-size: 13px; color: #2c3e50;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.msg-item.is-unread .msg-title { color: #2b4a6f; font-weight: 500; }
.msg-time { margin: 0; font-size: 11px; color: #a6b4c4; }

/* === 快捷入口 === */
.quick-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.quick-btn {
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 14px 6px; background: #f7fafd;
  border: 1px solid #e3eaf2; border-radius: 8px; cursor: pointer;
  transition: all 0.15s;
  color: #2c3e50;
}
.quick-btn:hover { background: #eaf1f8; border-color: #5d87b5; transform: translateY(-2px); }
.quick-icon { font-size: 22px; }
.quick-label { font-size: 12px; color: #2b4a6f; }
</style>
