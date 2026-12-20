<template>
  <!--
    StudentDashboard.vue：学生端首页仪表盘（后端联调版）
    - 顶部 4 个统计卡片：公开开放档案总数 / 本人借阅状态统计
    - 下方左侧：ECharts 柱状图「近3个月借阅申请数量」，按后端借阅记录动态聚合
    - 下方右侧：公告列表（来自 /api/notices）
    - 快捷按钮：档案查询 / 提交借阅
    - 仅学生端菜单可见
  -->
  <div class="student-dashboard">
    <!-- ========== 欢迎横幅 + 快捷按钮 ========== -->
    <div class="welcome-banner">
      <div class="welcome-left">
        <h1 class="welcome-title">欢迎回来，{{ userName }}</h1>
        <p class="welcome-sub">今天是 {{ bannerDate }}，祝您学习顺利</p>
      </div>
      <div class="welcome-actions">
        <button class="quick-btn" @click="goArchiveQuery">
          <span class="quick-icon">
            <svg viewBox="0 0 24 24" width="15" height="15"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          </span>
          档案查询
        </button>
        <button class="quick-btn is-primary" @click="goBorrow">
          <span class="quick-icon">
            <svg viewBox="0 0 24 24" width="15" height="15"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
          </span>
          提交借阅
        </button>
      </div>
    </div>

    <!-- ========== 统计卡片：4 张 ========== -->
    <div class="stat-grid">
      <div class="stat-card">
        <p class="stat-label">可借阅档案总数</p>
        <p class="stat-value">{{ stats.available }}</p>
        <p class="stat-desc">当前开放借阅的档案</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">待审批借阅</p>
        <p class="stat-value is-gold">{{ stats.pending }}</p>
        <p class="stat-desc">等待管理员审核</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">已通过借阅</p>
        <p class="stat-value is-green">{{ stats.passed }}</p>
        <p class="stat-desc">审批通过，可按时取档</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">已驳回借阅</p>
        <p class="stat-value is-red">{{ stats.rejected }}</p>
        <p class="stat-desc">可查看驳回原因后重新申请</p>
      </div>
    </div>

    <!-- ========== 图表 + 公告列表 ========== -->
    <div class="content-grid">
      <!-- 左：近3个月借阅申请柱状图 -->
      <div class="chart-card">
        <h3 class="chart-title">近3个月借阅申请数量</h3>
        <div ref="borrowBarRef" class="chart-box"></div>
      </div>

      <!-- 右：公告列表 -->
      <div class="notice-card">
        <div class="notice-head">
          <h3 class="chart-title">公告通知</h3>
          <span class="notice-tip">共 {{ noticeList.length }} 条</span>
        </div>
        <ul class="notice-list">
          <li
            v-for="n in noticeList"
            :key="n.id"
            class="notice-item"
            :class="{ 'is-top': n.isTop }"
          >
            <div class="notice-item-head">
              <span class="notice-tag" :class="n.kind === 'notice' ? 'is-notice' : 'is-guide'">
                {{ n.kind === 'notice' ? '档案馆通知' : '借阅须知' }}
              </span>
              <span v-if="n.isTop" class="notice-top-flag">置顶</span>
            </div>
            <p class="notice-title" :title="n.title">{{ n.title }}</p>
            <p class="notice-time">{{ n.time }}</p>
          </li>
          <!-- 空数据 -->
          <li v-if="noticeList.length === 0" class="notice-empty">暂无公告</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 学生端仪表盘逻辑（后端联调版）
 * - 统计卡片：公开开放档案总数 + 本人借阅状态统计
 * - 柱状图：根据本人借阅申请的 submitTime 动态聚合近 3 个月
 * - 公告列表：GET /api/notices
 */
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const router = useRouter()

const userName = ref(localStorage.getItem('userName') || '同学')

/** 横幅日期（xxxx年xx月xx日 星期x） */
const WEEK_TEXT = ['日', '一', '二', '三', '四', '五', '六']
const now = new Date()
const pad = (n) => String(n).padStart(2, '0')
const bannerDate = `${now.getFullYear()}年${pad(now.getMonth() + 1)}月${pad(now.getDate())}日 星期${WEEK_TEXT[now.getDay()]}`

/* ---------- 统计卡片 ---------- */
const stats = ref({ available: 0, pending: 0, passed: 0, rejected: 0 })
const noticeList = ref([])
const borrows = ref([])

/* ---------- 快捷按钮跳转 ---------- */
const goArchiveQuery = () => router.push('/student/archive-query')
const goBorrow = () => router.push('/student/borrow')

/* ---------- 柱状图 ---------- */
const borrowBarRef = ref(null)
let borrowBarChart = null
const chartLabels = ref([])
const chartValues = ref([])

const monthKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
const recentMonthKeys = () => {
  const keys = []
  for (let i = 2; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    keys.push(monthKey(d))
  }
  return keys
}

const renderBorrowBar = () => {
  if (!borrowBarRef.value) return
  if (!borrowBarChart) borrowBarChart = echarts.init(borrowBarRef.value)
  borrowBarChart.setOption({
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 次申请' },
    grid: { left: 46, right: 20, top: 36, bottom: 28 },
    xAxis: {
      type: 'category',
      data: chartLabels.value,
      axisLine: { lineStyle: { color: '#cfdce9' } },
      axisTick: { show: false },
      axisLabel: { color: '#8496a9', fontSize: 12 }
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLine: { show: false },
      splitLine: { lineStyle: { color: '#eef3f8' } },
      axisLabel: { color: '#8496a9', fontSize: 12 }
    },
    series: [
      {
        name: '借阅申请',
        type: 'bar',
        data: chartValues.value,
        barWidth: 46,
        itemStyle: {
          borderRadius: [6, 6, 0, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#7fa3c9' },
            { offset: 1, color: '#5d87b5' }
          ])
        },
        label: { show: true, position: 'top', color: '#8496a9', fontSize: 12 }
      }
    ]
  })
}

const codeOf = (row) => row.statusCode || row.status

const loadPage = async () => {
  try {
    const [profile, publicArchives, borrowData, noticeData] = await Promise.all([
      request.get('/auth/profile'),
      request.get('/archive/public', { params: { size: 1000 } }),
      request.get('/borrow'),
      request.get('/notices')
    ])
    userName.value = profile.owner || localStorage.getItem('userName') || '同学'
    const list = borrowData.list || []
    borrows.value = list
    stats.value = {
      available: publicArchives.total || 0,
      pending: list.filter((r) => ['pending', '待审批'].includes(codeOf(r))).length,
      passed: list.filter((r) => ['passed', '通过'].includes(codeOf(r))).length,
      rejected: list.filter((r) => ['rejected', '驳回'].includes(codeOf(r))).length
    }
    noticeList.value = (noticeData.list || []).map((n) => ({
      id: n.id,
      kind: n.type === 'guide' ? 'guide' : 'notice',
      title: n.title,
      time: n.time,
      isTop: !!n.isTop
    }))
    const labels = recentMonthKeys()
    chartLabels.value = labels
    chartValues.value = labels.map((key) =>
      list.filter((r) => String(r.submitTime || r.applyTime || '').slice(0, 7) === key).length
    )
    renderBorrowBar()
  } catch (e) {
    showToast(e.message || '加载仪表盘数据失败', 'error')
  }
}

const handleResize = () => {
  borrowBarChart && borrowBarChart.resize()
}

onMounted(() => {
  loadPage()
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  if (borrowBarChart) {
    borrowBarChart.dispose()
    borrowBarChart = null
  }
})
</script>

<style scoped>
.student-dashboard {
  max-width: 1080px;
}

/* ========== 欢迎横幅 + 快捷按钮 ========== */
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

.welcome-actions {
  display: flex;
  gap: 10px;
}

/* 快捷按钮：白色半透明底 */
.quick-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 20px;
  font-size: 13px;
  color: #3f6a99;
  background: rgba(255, 255, 255, 0.92);
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.quick-btn:hover {
  background: #fff;
  transform: translateY(-1px);
}

/* 主按钮（提交借阅）：实底强调 */
.quick-btn.is-primary {
  color: #fff;
  background: rgba(43, 74, 111, 0.55);
}

.quick-btn.is-primary:hover {
  background: rgba(43, 74, 111, 0.75);
}

.quick-icon {
  display: flex;
}

/* ========== 统计卡片：4 列 ========== */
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

/* 卡片数值差异化配色 */
.stat-value.is-gold {
  color: #c99a4b;
}

.stat-value.is-green {
  color: #4d8a6d;
}

.stat-value.is-red {
  color: #d66a6a;
}

.stat-desc {
  margin: 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* ========== 图表 + 公告：左宽右窄 ========== */
.content-grid {
  display: grid;
  grid-template-columns: 1.8fr 1fr;
  gap: 16px;
  align-items: start;
}

/* 图表卡片 */
.chart-card {
  padding: 20px 22px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.chart-title {
  margin: 0 0 14px;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.chart-box {
  width: 100%;
  height: 300px;
}

/* ========== 公告卡片 ========== */
.notice-card {
  padding: 20px 22px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.notice-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 12px;
}

.notice-head .chart-title {
  margin: 0;
}

.notice-tip {
  font-size: 12px;
  color: #a6b4c4;
}

/* 公告列表 */
.notice-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
}

.notice-item {
  padding: 12px 2px;
  border-bottom: 1px solid #eef3f8;
}

.notice-item:last-child {
  border-bottom: none;
}

/* 标签行：类型 + 置顶 */
.notice-item-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

/* 类型标签：档案馆通知蓝 / 借阅须知金 */
.notice-tag {
  display: inline-block;
  padding: 1px 8px;
  font-size: 11px;
  border-radius: 9px;
  white-space: nowrap;
}

.notice-tag.is-notice {
  color: #5d87b5;
  background: #eaf1f8;
}

.notice-tag.is-guide {
  color: #c99a4b;
  background: #faf3e6;
}

/* 置顶标记：红色小字 */
.notice-top-flag {
  font-size: 11px;
  color: #d66a6a;
}

/* 公告标题：单行省略 */
.notice-title {
  margin: 0 0 4px;
  font-size: 13px;
  color: #2c3e50;
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 置顶公告标题强调 */
.notice-item.is-top .notice-title {
  font-weight: 600;
  color: #2b4a6f;
}

/* 发布时间 */
.notice-time {
  margin: 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* 空公告 */
.notice-empty {
  padding: 40px 0;
  text-align: center;
  font-size: 13px;
  color: #a6b4c4;
  list-style: none;
}

/* ========== 响应式 ========== */
@media (max-width: 900px) {
  .stat-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .content-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .stat-grid {
    grid-template-columns: 1fr;
  }
}
</style>
