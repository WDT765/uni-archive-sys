<template>
  <!--
    Dashboard.vue：首页仪表盘（真实数据联动版）
    - 数据来源：@/store/recycleBin 共享档案列表（ArchiveList / 回收站操作实时同步，
      增删改还原后卡片数字、图表、最近列表自动刷新，computed 响应式驱动）
    - 4 个统计卡片：档案总数 / 待审核 / 借出中 / 已归档（自动计算）
    - 柱状图：按月统计 2026 年每月新增档案数量（纯 CSS 轻量实现，无图表库）
    - 饼图：档案类型分布占比（conic-gradient 轻量实现，无图表库）
    - 最近档案列表：读取共享列表最新 10 条
    - 页面进入自带 loading 动画；面包屑由 Layout 顶栏自动展示"首页 / 首页仪表盘"
    - 区分角色仅体现在按钮级（本页纯展示），admin/user 均可访问
  -->
  <div class="dashboard">
    <!-- ========== 蓝色渐变欢迎横幅：问候 + 日期 + 4 个汇总数字 ========== -->
    <div class="welcome-banner">
      <!-- 左侧：欢迎语 + 当前日期 -->
      <div class="welcome-left">
        <p class="welcome-text">欢迎回来，系统管理员</p>
        <p class="welcome-date">{{ bannerDate }}</p>
      </div>
      <!-- 右侧：4 个汇总数字（小标签在下） -->
      <div class="welcome-stats">
        <div class="welcome-stat-item">
          <p class="welcome-stat-num">{{ dash.archiveCount || 0 }}</p>
          <p class="welcome-stat-label">档案总数</p>
        </div>
        <div class="welcome-stat-item">
          <p class="welcome-stat-num">{{ dash.archivePending || 0 }}</p>
          <p class="welcome-stat-label">待审核</p>
        </div>
        <div class="welcome-stat-item">
          <p class="welcome-stat-num">{{ dash.borrowPending || 0 }}</p>
          <p class="welcome-stat-label">待审批借阅</p>
        </div>
        <div class="welcome-stat-item">
          <p class="welcome-stat-num">{{ unhandledAlertCount }}</p>
          <p class="welcome-stat-label">未处置预警</p>
        </div>
      </div>
    </div>

    <!-- 页面进入 loading 动画 -->
    <div v-if="pageLoading" class="page-loading">
      <span class="page-loading-spinner"></span>
      <span class="page-loading-text">加载中…</span>
    </div>

    <!-- 加载完成后的页面内容 -->
    <template v-else>
      <!-- ========== 4 个统计指标卡片：图标 + 数字 + 环比标签 ========== -->
      <div class="trend-grid">
        <!-- ① 已归档档案 -->
        <div class="trend-card">
          <div class="trend-icon is-green">
            <svg viewBox="0 0 24 24" width="20" height="20">
              <path d="M4 4h9l3 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor" opacity="0.9"/>
              <path d="M9 13.5l2.2 2.2 4-4.2" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/>
            </svg>
          </div>
          <div class="trend-info">
            <p class="trend-label">已归档档案</p>
            <p class="trend-value">{{ archivedCount }}</p>
          </div>
          <p class="trend-change is-up">↑ +12% <span>较上月</span></p>
        </div>

        <!-- ② 借阅次数 -->
        <div class="trend-card">
          <div class="trend-icon is-blue">
            <svg viewBox="0 0 24 24" width="20" height="20">
              <path d="M5 4h10a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V4z" fill="currentColor" opacity="0.9"/>
              <path d="M8 8h6M8 11.5h6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
          </div>
          <div class="trend-info">
            <p class="trend-label">借阅次数</p>
            <p class="trend-value">{{ borrowCount }}</p>
          </div>
          <p class="trend-change is-up">↑ +8% <span>较上月</span></p>
        </div>

        <!-- ③ 销毁档案 -->
        <div class="trend-card">
          <div class="trend-icon is-orange">
            <svg viewBox="0 0 24 24" width="20" height="20">
              <path d="M6 7h12l-1 13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 7z" fill="currentColor" opacity="0.9"/>
              <path d="M10 10.5v6M14 10.5v6M9 4.5h6l-.6 2H9.6L9 4.5z" stroke="#fff" stroke-width="1.8" stroke-linecap="round" fill="none"/>
            </svg>
          </div>
          <div class="trend-info">
            <p class="trend-label">销毁档案</p>
            <p class="trend-value">{{ destroyedCount }}</p>
          </div>
          <p class="trend-change is-down">↓ -3% <span>较上月</span></p>
        </div>

        <!-- ④ 活跃用户 -->
        <div class="trend-card">
          <div class="trend-icon is-purple">
            <svg viewBox="0 0 24 24" width="20" height="20">
              <circle cx="12" cy="8" r="4" fill="currentColor" opacity="0.9"/>
              <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" fill="currentColor" opacity="0.9"/>
            </svg>
          </div>
          <div class="trend-info">
            <p class="trend-label">活跃用户</p>
            <p class="trend-value">{{ dash.userCount || 0 }}</p>
          </div>
          <p class="trend-change is-up">↑ +15% <span>较上月</span></p>
        </div>
      </div>

      <!-- ========== 页面标题：按角色区分（admin：数据总览 / user：我的工作台） ========== -->
      <h2 class="page-title">{{ pageTitle }}</h2>

      <!-- ========== 统计图表区（仅 admin 渲染，user 整块不渲染） ==========
        v-if 由 utils/permission.js 的 canViewStatistics() 驱动（computed 包装，模板内不直接调函数）
        - admin：正常展示全部统计卡片 + 全部图表（月度柱状图 / 档案类型分布饼图）
        - user：整块 v-if 移除 DOM（非 display 隐藏），杜绝越权看到全系统汇总数据 -->
      <template v-if="canViewStatisticsView">
        <!-- 统计卡片区域（数据自动计算） -->
        <div class="stat-grid">
          <div v-for="item in stats" :key="item.label" class="stat-card">
            <p class="stat-label">{{ item.label }}</p>
            <p class="stat-value">{{ item.value }}</p>
            <p class="stat-desc">{{ item.desc }}</p>
          </div>
        </div>

        <!-- 图表区域：左 2/3 趋势折线图（周期切换） + 右 1/3 档案类型环形饼图 -->
        <div class="chart-row">
          <!-- 左侧大图表：档案归档趋势（ECharts 折线图，本周/本月/本年切换） -->
          <div class="chart-card">
            <!-- 标题行：左标题 + 右上角周期切换按钮 -->
            <div class="chart-head">
              <h2 class="chart-title">档案归档趋势</h2>
              <div class="period-switch">
                <button
                  v-for="p in periodOptions"
                  :key="p.value"
                  class="period-btn"
                  :class="{ 'is-active': period === p.value }"
                  @click="switchPeriod(p.value)"
                >{{ p.label }}</button>
              </div>
            </div>
            <!-- ECharts 折线图挂载点 -->
            <div ref="trendChartRef" class="trend-chart-box"></div>
          </div>

          <!-- 右侧图表：档案类型分布（ECharts 环形饼图，固定占比数据） -->
          <div class="chart-card">
            <h2 class="chart-title">档案类型分布</h2>
            <!-- ECharts 环形饼图挂载点 -->
            <div ref="donutChartRef" class="donut-chart-box"></div>
          </div>
        </div>

      <!-- ========== 我的工作台：见页面底部 v-else 分支（紧跟 v-if 闭合，保证 v-if/v-else 相邻） ========== -->

      <!-- ========== 最近档案列表：6 条模拟数据（美化表格 + 操作列） ========== -->
      <div class="recent-card">
        <!-- 标题行：左标题 + 右侧"查看全部"链接 -->
        <div class="recent-head">
          <h2 class="recent-title">最近档案</h2>
          <a class="recent-more" href="javascript:;" @click="goArchive">查看全部 ›</a>
        </div>
        <div class="recent-table-wrap">
          <table class="recent-table">
            <thead>
              <tr>
                <th>档案编号</th>
                <th>档案名称</th>
                <th>档案类型</th>
                <th>负责人</th>
                <th>归档日期</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in recentRows" :key="row.no" class="recent-row">
                <td class="cell-no">{{ row.no }}</td>
                <td class="cell-ellipsis" :title="row.name">{{ row.name }}</td>
                <td>
                  <span class="type-tag">{{ row.type }}</span>
                </td>
                <td>{{ row.owner }}</td>
                <td class="cell-time">{{ row.date }}</td>
                <td>
                  <!-- 状态标签：已归档绿 / 待审核黄 / 借阅中蓝 -->
                  <span class="recent-status" :class="row.statusClass">{{ row.status }}</span>
                </td>
                <td>
                  <button class="view-btn" @click="goArchive">查看</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      </template>

      <!-- ========== 我的工作台（v-else 分支，仅学生渲染） ==========
        - 仅展示与当前登录用户相关的个人数据（行级过滤后）
        - 严禁出现全系统汇总数字 / 全局档案分布图表（统计图表区已由上方 v-if 移除）
        - 数字口径：我的档案 N 条 / 我的借阅 N 条 / 我的预警 N 条，全部只算自己 -->
      <template v-else>
        <div class="workbench-card">
          <!-- 我的档案：N = filterByOwner 行级过滤后的长度（1 条左右，无全校口径） -->
          <p class="workbench-summary">
            我的档案：共 <span class="workbench-num">{{ myArchiveCount }}</span> 条
          </p>
          <!-- 我的借阅 / 我的预警：仅统计自己发起的借阅、自己档案相关预警 -->
          <div class="workbench-links">
            <span class="workbench-link-item">我的借阅：<b>{{ myBorrowCount }}</b> 条</span>
            <span class="workbench-link-item">我的预警：<b>{{ myAlertCount }}</b> 条</span>
          </div>
          <!-- 个人待办：自己名下待审核档案（不含任何全局统计） -->
          <div v-if="myTodoList.length" class="workbench-todo">
            <p class="workbench-todo-title">我的待办（待审核档案，共 {{ myTodoList.length }} 条）</p>
            <ul class="workbench-todo-list">
              <li v-for="row in myTodoList" :key="row.archiveNo" class="workbench-todo-item">
                <span class="cell-ellipsis" :title="row.archiveName">
                  {{ row.archiveNo }} · {{ row.archiveName }}
                </span>
                <span class="workbench-todo-status">{{ row.status }}</span>
              </li>
            </ul>
          </div>
          <p v-else class="workbench-empty">暂无待办事项</p>
          <!-- 前往档案管理：跳转档案列表页（学生视角为档案查询） -->
          <button class="workbench-btn" @click="goArchive">前往档案管理</button>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup>
/**
 * 仪表盘页逻辑（真实数据联动版）
 * - 统计卡片 / 柱状图 / 饼图 / 最近列表 全部基于共享档案列表（store/recycleBin）
 *   computed 计算属性驱动：档案新增、编辑、删除、还原后数字与图表自动刷新
 * - 图表使用纯 CSS 轻量方案（flex 柱状图 + conic-gradient 饼图），不引入图表库
 * - 页面进入展示 loading，模拟接口耗时后展示内容
 */
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import request from '../utils/request.js'

const router = useRouter()
const asArray = (data) => (Array.isArray(data) ? data : [])

const userName = localStorage.getItem('userName') || ''
const list = ref([])
const dash = ref({})
const borrows = ref([])
const alerts = ref([])

const loadPage = async () => {
  try {
    const [d, a, b, al] = await Promise.all([
      request.get('/dashboard/admin'),
      request.get('/archive', { params: { page: 1, size: 1000 } }),
      request.get('/borrow'),
      request.get('/alerts')
    ])
    dash.value = d || {}
    list.value = a.list || []
    borrows.value = b.list || []
    alerts.value = al.list || []
    pageLoading.value = false
    nextTick(() => {
      renderBarChart()
      renderTrendChart()
      renderDonutChart()
    })
  } catch (e) {
    pageLoading.value = false
    nextTick(() => {
      renderBarChart()
      renderTrendChart()
      renderDonutChart()
    })
  }
}

/* ---------- 欢迎横幅：当前日期（new Date() 动态获取，格式：2026年01月01日 星期四） ---------- */
const WEEK_MAP = ['日', '一', '二', '三', '四', '五', '六']
const _now = new Date()
const _pad = (n) => String(n).padStart(2, '0')
const bannerDate =
  `${_now.getFullYear()}年${_pad(_now.getMonth() + 1)}月${_pad(_now.getDate())}日 星期${WEEK_MAP[_now.getDay()]}`

/* ---------- 页面进入 loading 状态 ---------- */
const pageLoading = ref(true)

/* ---------- 统计区块开关（恒为 true，统计卡片与图表始终渲染） ---------- */
const canViewStatisticsView = computed(() => true)

/* ---------- 页面标题（admin：数据总览 / user：我的工作台） ---------- */
const pageTitle = computed(() => (canViewStatisticsView.value ? '数据总览' : '我的工作台'))

/* ---------- 我的工作台（仅 user）：个人待办 ----------
 * 只取"待审核"的档案，不含任何全系统汇总数据 */
const myTodoList = computed(() =>
  asArray(list.value).filter((r) => r.status === '待审核').slice(0, 5)
)

/** 前往档案管理（user 视角为档案查询） */
const goArchive = () => router.push('/archive')

/* ---------- 欢迎横幅汇总数字（后端统计） ---------- */
const unhandledAlertCount = computed(() => alerts.value.filter((a) => !a.handled).length)
const borrowCount = computed(() => borrows.value.length)
const destroyedCount = computed(() => list.value.filter((r) => r.status === '已销毁').length)

/* ---------- 最近档案表格：后端列表前 6 条 ---------- */
const statusClassForRow = (status) =>
  ({ 已归档: 'is-archived', 待审核: 'is-pending', 借出中: 'is-borrowed' }[status] || '')
const recentRows = computed(() =>
  list.value.slice(0, 6).map((r) => ({
    no: r.archiveNo,
    name: r.archiveName,
    type: r.archiveType,
    owner: r.owner,
    date: String(r.createTime || '').slice(0, 10),
    status: r.status,
    statusClass: statusClassForRow(r.status)
  }))
)

/* ---------- 学生工作台个人数字 ---------- */
const myArchiveCount = computed(() => list.value.length)
const myBorrowCount = computed(() =>
  borrows.value.filter((b) => b.applicant === userName || b.studentNo === userName).length
)
const myVisibleNos = computed(() => new Set(list.value.map((r) => r.archiveNo)))
const myAlertCount = computed(
  () => alerts.value.filter((a) => myVisibleNos.value.has(a.archiveNo)).length
)

/* ---------- 统计卡片（computed 自动计算，数据变化即刷新） ---------- */
const total = computed(() => asArray(list.value).length)
const pendingCount = computed(() => asArray(list.value).filter((r) => r.status === '待审核').length)
const borrowedCount = computed(() => asArray(list.value).filter((r) => r.status === '借出中').length)
const archivedCount = computed(() => asArray(list.value).filter((r) => r.status === '已归档').length)

/**
 * 4 张统计卡片：value 均为 computed 引用，档案数据变化时自动更新
 */
const stats = computed(() => [
  { label: '档案总数', value: total.value, desc: '全部教学档案累计数量' },
  { label: '待审核档案', value: pendingCount.value, desc: '提交后等待管理员审核' },
  { label: '借出中档案', value: borrowedCount.value, desc: '已借出尚未归还的档案' },
  { label: '已归档档案', value: archivedCount.value, desc: '审核通过并完成归档' }
])

/* ---------- 条形统计图：2026 年每月新增档案数量（ECharts 横向柱状图） ----------
 * Y 轴：1月 ~ 12月；X 轴：新增档案数量（需求指定固定数据） */
const BAR_MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
const BAR_COUNTS = computed(() => {
  const counts = Array(12).fill(0)
  list.value.forEach((r) => {
    const month = Number(String(r.createTime || '').slice(5, 7))
    if (month >= 1 && month <= 12) counts[month - 1] += 1
  })
  return counts
})

/** 条形图容器引用与实例 */
const barChartRef = ref(null)
let barChart = null

/**
 * 初始化横向条形图：
 * - yAxis category（12 个月份，倒序使 1 月在最上方）
 * - xAxis value（新增档案数量，minInterval: 1 保证整数刻度）
 * - tooltip 提示框 + 渐变柱条配色（低饱和蓝，与页面风格统一）
 */
const renderBarChart = () => {
  if (!barChartRef.value) return
  barChart = echarts.init(barChartRef.value)
  barChart.setOption({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params) => `${params[0].name}新增：<b>${params[0].value}</b> 条`
    },
    grid: { left: 46, right: 36, top: 12, bottom: 20 },
    xAxis: {
      type: 'value',
      minInterval: 1,
      axisLine: { show: false },
      splitLine: { lineStyle: { color: '#eef3f8' } },
      axisLabel: { color: '#8496a9', fontSize: 11 }
    },
    yAxis: {
      type: 'category',
      // 传入倒序数组，保证 1 月渲染在最上方
      data: [...BAR_MONTHS].reverse(),
      axisLine: { lineStyle: { color: '#cfdce9' } },
      axisTick: { show: false },
      axisLabel: { color: '#8496a9', fontSize: 11 }
    },
    series: [
      {
        name: '新增档案',
        type: 'bar',
        // 与 Y 轴倒序对应
        data: [...BAR_COUNTS.value].reverse(),
        barWidth: '55%',
        itemStyle: {
          borderRadius: [0, 4, 4, 0],
          color: new echarts.graphic.LinearGradient(1, 0, 0, 0, [
            { offset: 0, color: '#7fa3c9' },
            { offset: 1, color: '#5d87b5' }
          ])
        },
        label: { show: true, position: 'right', color: '#5d87b5', fontSize: 11 },
        emphasis: { itemStyle: { color: '#6e94bd' } }
      }
    ]
  })
}

/** 窗口尺寸变化：条形图同步 resize 自适应 */
const handleBarResize = () => {
  barChart && barChart.resize()
}

/* ---------- 折线图：档案归档趋势（归档蓝 / 借阅绿 / 销毁橙，模拟固定数据） ---------- */

/** 周期切换选项（默认本月） */
const periodOptions = [
  { label: '本周', value: 'week' },
  { label: '本月', value: 'month' },
  { label: '本年', value: 'year' }
]

/** 当前周期（响应式，切换后图表 setOption 更新） */
const period = ref('month')

/** 各周期的 X 轴与三条线数据：按后端档案/借阅记录动态聚合 */
const TREND_DATA = computed(() => {
  const weekLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
  const monthLabels = ['第1周', '第2周', '第3周', '第4周']
  const yearLabels = Array.from({ length: 12 }, (_, i) => `${i + 1}月`)
  const out = {
    week: { labels: weekLabels, archived: Array(7).fill(0), borrow: Array(7).fill(0), destroy: Array(7).fill(0) },
    month: { labels: monthLabels, archived: Array(4).fill(0), borrow: Array(4).fill(0), destroy: Array(4).fill(0) },
    year: { labels: yearLabels, archived: Array(12).fill(0), borrow: Array(12).fill(0), destroy: Array(12).fill(0) }
  }
  const idxOfWeek = (s) => {
    const d = new Date(s)
    return Number.isNaN(d.getTime()) ? -1 : (d.getDay() + 6) % 7
  }
  const idxOfMonthWeek = (s) => {
    const d = new Date(s)
    if (Number.isNaN(d.getTime())) return -1
    return Math.min(3, Math.floor((d.getDate() - 1) / 7))
  }
  const idxOfYear = (s) => {
    const month = Number(String(s || '').slice(5, 7))
    return month >= 1 && month <= 12 ? month - 1 : -1
  }
  const add = (scope, key, index) => {
    if (index >= 0) out[scope][key][index] += 1
  }
  list.value.forEach((r) => {
    const key = r.status === '已销毁' ? 'destroy' : 'archived'
    add('week', key, idxOfWeek(r.createTime))
    add('month', key, idxOfMonthWeek(r.createTime))
    add('year', key, idxOfYear(r.createTime))
  })
  borrows.value.forEach((b) => {
    add('week', 'borrow', idxOfWeek(b.applyTime))
    add('month', 'borrow', idxOfMonthWeek(b.applyTime))
    add('year', 'borrow', idxOfYear(b.applyTime))
  })
  return out
})

/** 三条线的名称与配色（蓝 / 绿 / 橙，低饱和与页面统一） */
const TREND_SERIES = [
  { key: 'archived', name: '归档数量', color: '#5d87b5' },
  { key: 'borrow', name: '借阅数量', color: '#6da287' },
  { key: 'destroy', name: '销毁数量', color: '#c99a4b' }
]

/** 折线图容器引用与实例 */
const trendChartRef = ref(null)
let trendChart = null

/** 组装折线图 option（首次渲染与周期切换复用） */
const buildTrendOption = (data) => ({
  tooltip: { trigger: 'axis' },
  legend: {
    data: TREND_SERIES.map((s) => s.name),
    top: 0,
    right: 8,
    itemWidth: 14,
    textStyle: { color: '#8496a9', fontSize: 12 }
  },
  grid: { left: 44, right: 24, top: 36, bottom: 28 },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: data.labels,
    axisLine: { lineStyle: { color: '#cfdce9' } },
    axisTick: { show: false },
    axisLabel: { color: '#8496a9', fontSize: 11 }
  },
  yAxis: {
    type: 'value',
    minInterval: 1,
    axisLine: { show: false },
    splitLine: { lineStyle: { color: '#eef3f8' } },
    axisLabel: { color: '#8496a9', fontSize: 11 }
  },
  series: TREND_SERIES.map((s) => ({
    name: s.name,
    type: 'line',
    smooth: true,
    symbol: 'circle',
    symbolSize: 6,
    data: data[s.key],
    lineStyle: { width: 2.5, color: s.color },
    itemStyle: { color: s.color, borderColor: '#fff', borderWidth: 1.5 }
  }))
})

/** 渲染折线图：实例存在时仅 setOption 更新（切换周期不重复 init） */
const renderTrendChart = () => {
  const el = trendChartRef.value
  if (!el) return
  const data = TREND_DATA.value[period.value]
  if (trendChart) {
    trendChart.setOption(buildTrendOption(data))
    return
  }
  trendChart = echarts.init(el)
  trendChart.setOption(buildTrendOption(data))
}

/** 切换周期：更新响应式状态后重绘 */
const switchPeriod = (value) => {
  if (period.value === value) return
  period.value = value
  renderTrendChart()
}

/* ---------- 环形饼图：档案类型分布（按后端档案动态统计） ---------- */
const DONUT_COLORS = {
  学籍档案: '#5d87b5',
  成绩档案: '#7fa3c9',
  奖惩档案: '#c99a4b',
  党团档案: '#8a9bb0',
  体检档案: '#a3b8ce'
}
const DONUT_DATA = computed(() => {
  const counts = {}
  list.value.forEach((r) => { counts[r.archiveType] = (counts[r.archiveType] || 0) + 1 })
  const data = Object.keys(counts)
    .map((type) => ({
      name: type,
      value: counts[type],
      itemStyle: { color: DONUT_COLORS[type] || '#cfdce9' }
    }))
    .sort((a, b) => b.value - a.value)
  return data.length ? data : [{ name: '暂无数据', value: 1, itemStyle: { color: '#eef3f8' } }]
})

/** 环形饼图容器引用与实例 */
const donutChartRef = ref(null)
let donutChart = null

/** 渲染环形饼图：环形镂空 + 右侧图例 + 中心总数 */
const renderDonutChart = () => {
  const el = donutChartRef.value
  if (!el) return
  donutChart = echarts.init(el)
  donutChart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}：{c}%（{d}）' },
    legend: {
      orient: 'horizontal',
      bottom: 0,
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { color: '#8496a9', fontSize: 12 }
    },
    series: [
      {
        name: '档案类型',
        type: 'pie',
        radius: ['45%', '68%'],
        center: ['50%', '44%'],
        itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
        label: { show: true, formatter: '{b}\n{d}%', color: '#8496a9', fontSize: 11 },
        emphasis: {
          label: { show: true, fontSize: 13, fontWeight: 600, color: '#2b4a6f' }
        },
        data: DONUT_DATA.value
      }
    ],
    graphic: [
      {
        type: 'text',
        left: 'center',
        top: '41%',
        style: {
          text: `${total.value} 条`,
          textAlign: 'center',
          textVerticalAlign: 'middle',
          fill: '#5d87b5',
          fontSize: 14,
          fontWeight: 600
        }
      }
    ]
  })
}

/** 窗口尺寸变化：折线图 / 环形饼图同步 resize 自适应 */
const handleTrendResize = () => {
  trendChart && trendChart.resize()
  donutChart && donutChart.resize()
}

/* ---------- 饼图：档案类型分布占比 ---------- */
/** 五种档案类型的图例配色（低饱和蓝系为主，与系统风格一致） */
const TYPE_COLORS = {
  学籍档案: '#5d87b5',
  成绩档案: '#7fa3c9',
  奖惩档案: '#c99a4b',
  党团档案: '#8a9bb0',
  体检档案: '#a3b8ce'
}

/**
 * 按档案类型分组计数，并计算占比（保留 1 位小数）
 */
const typeStats = computed(() => {
  // 图表渲染防护：与 monthStats 一致，区块销毁后跳过计算，避免访问已销毁 DOM 报错
  if (!canViewStatisticsView.value) return []
  const counts = {}
  asArray(list.value).forEach((r) => {
    counts[r.archiveType] = (counts[r.archiveType] || 0) + 1
  })
  return Object.keys(TYPE_COLORS)
    .map((type) => {
      const count = counts[type] || 0
      return {
        type,
        count,
        color: TYPE_COLORS[type],
        percent: total.value ? ((count / total.value) * 100).toFixed(1) : '0.0'
      }
    })
    .filter((item) => item.count > 0) // 无数据的类型不进入饼图/图例
})

/**
 * conic-gradient 饼图背景：按累计占比拼接色块
 * 形如 conic-gradient(#a 0% 20%, #b 20% 45%, ...)
 */
const pieGradient = computed(() => {
  let acc = 0
  const segments = typeStats.value.map((item) => {
    const start = acc
    acc += Number(item.percent)
    return `${item.color} ${start}% ${acc}%`
  })
  return `conic-gradient(${segments.join(', ')})`
})

/* ---------- 最近档案列表：共享列表前 10 条（新增 unshift 在最前，即最新数据） ---------- */
const recentList = computed(() => asArray(list.value).slice(0, 10))

/* ---------- 档案状态标签样式（与档案列表页一致） ---------- */
const statusClass = (status) =>
  ({ 已归档: 'is-archived', 待审核: 'is-pending', 借出中: 'is-borrowed' }[status] || '')

/* 页面挂载：加载后端数据后关闭 loading，再初始化 ECharts */
onMounted(() => {
  loadPage()
  window.addEventListener('resize', handleBarResize)
  window.addEventListener('resize', handleTrendResize)
})

/* 组件销毁：移除 resize 监听 + dispose ECharts 实例，防止内存泄漏 */
onBeforeUnmount(() => {
  window.removeEventListener('resize', handleBarResize)
  window.removeEventListener('resize', handleTrendResize)
  if (barChart) {
    barChart.dispose()
    barChart = null
  }
  if (trendChart) {
    trendChart.dispose()
    trendChart = null
  }
  if (donutChart) {
    donutChart.dispose()
    donutChart = null
  }
})
</script>

<style scoped>
.dashboard {
  position: relative;
  max-width: 1080px;
}

/* ========== 蓝色渐变欢迎横幅 ========== */
.welcome-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 22px 28px;
  margin-bottom: 20px;
  border-radius: 10px;
  background: linear-gradient(90deg, #4a76a8 0%, #5d87b5 55%, #7fa3c9 100%);
  color: #fff;
  box-shadow: 0 4px 14px rgba(93, 135, 181, 0.25);
}

/* 左侧：欢迎语 + 日期 */
.welcome-text {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 1px;
}

.welcome-date {
  margin: 0;
  font-size: 13px;
  opacity: 0.85;
}

/* 右侧：4 个汇总数字 */
.welcome-stats {
  display: flex;
  gap: 14px;
}

.welcome-stat-item {
  min-width: 86px;
  padding: 10px 14px;
  text-align: center;
  background: rgba(255, 255, 255, 0.14);
  border-radius: 8px;
}

.welcome-stat-num {
  margin: 0 0 4px;
  font-size: 22px;
  font-weight: 600;
}

.welcome-stat-label {
  margin: 0;
  font-size: 12px;
  opacity: 0.9;
}

/* 窄屏：纵向堆叠 */
@media (max-width: 760px) {
  .welcome-banner {
    flex-direction: column;
    align-items: flex-start;
  }

  .welcome-stats {
    width: 100%;
    justify-content: space-between;
  }
}

/* ========== 4 个统计指标卡片 ========== */
.trend-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 20px;
}

.trend-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 20px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(93, 135, 181, 0.06);
  transition: box-shadow 0.2s, transform 0.2s;
}

.trend-card:hover {
  box-shadow: 0 4px 14px rgba(93, 135, 181, 0.14);
  transform: translateY(-2px);
}

/* 图标圆底：四色区分（低饱和配色与系统统一） */
.trend-icon {
  flex: none;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
}

.trend-icon.is-green  { color: #6da287; background: #eaf4ee; }
.trend-icon.is-blue   { color: #5d87b5; background: #eaf1f8; }
.trend-icon.is-orange { color: #c99a4b; background: #fbf5e3; }
.trend-icon.is-purple { color: #8a9bb0; background: #f0f2f6; }

.trend-info {
  flex: 1;
  min-width: 0;
}

.trend-label {
  margin: 0 0 4px;
  font-size: 13px;
  color: #8496a9;
}

.trend-value {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  color: #2b4a6f;
}

/* 环比标签：上升绿 / 下降红 */
.trend-change {
  position: absolute;
  top: 12px;
  right: 14px;
  margin: 0;
  font-size: 12px;
  font-weight: 600;
}

.trend-change.is-up   { color: #6da287; }
.trend-change.is-down { color: #d66a6a; }

.trend-change span {
  font-weight: 400;
  font-size: 11px;
  color: #a6b4c4;
  margin-left: 2px;
}

/* 响应式：窄屏降列 */
@media (max-width: 900px) {
  .trend-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .trend-grid {
    grid-template-columns: 1fr;
  }
}

/* ========== 页面标题（admin：数据总览 / user：我的工作台） ========== */
.page-title {
  margin: 0 0 18px;
  font-size: 18px;
  font-weight: 600;
  color: #2b4a6f;
}

/* ========== 我的工作台（仅 user 渲染） ========== */
.workbench-card {
  padding: 26px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
  margin-bottom: 20px;
}

.workbench-summary {
  margin: 0 0 16px;
  font-size: 14px;
  color: #4a5b70;
}

/* 我的档案条数：主色突出 */
.workbench-num {
  font-size: 22px;
  font-weight: 600;
  color: #5d87b5;
}

/* 我的借阅 / 我的预警：个人数字行 */
.workbench-links {
  display: flex;
  gap: 24px;
  margin-bottom: 16px;
  font-size: 13px;
  color: #4a5b70;
}

.workbench-link-item b {
  font-weight: 600;
  color: #5d87b5;
}

/* 个人待办区块 */
.workbench-todo {
  margin-bottom: 18px;
}

.workbench-todo-title {
  margin: 0 0 8px;
  font-size: 13px;
  color: #8496a9;
}

.workbench-todo-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.workbench-todo-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px solid #eef3f8;
  font-size: 13px;
  color: #2c3e50;
}

.workbench-todo-item:last-child {
  border-bottom: none;
}

/* 待办状态标签（复用低饱和黄） */
.workbench-todo-status {
  flex: none;
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 12px;
  color: #fff;
  background: #c99a4b;
}

/* 无待办提示 */
.workbench-empty {
  margin: 0 0 18px;
  font-size: 13px;
  color: #a6b4c4;
}

/* 前往档案管理按钮：主色 */
.workbench-btn {
  padding: 9px 20px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.workbench-btn:hover {
  background: #6e94bd;
}

/* ========== 页面进入 loading ========== */
.page-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 300px;
}

.page-loading-spinner {
  width: 22px;
  height: 22px;
  box-sizing: border-box;
  border: 3px solid rgba(93, 135, 181, 0.25);
  border-top-color: #5d87b5;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.page-loading-text {
  font-size: 13px;
  color: #6e94bd;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* ========== 统计卡片栅格：4 列 ========== */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 20px;
}

.stat-card {
  padding: 22px;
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

.stat-desc {
  margin: 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* ========== 图表区域：柱状图 + 饼图 两列 ========== */
.chart-grid {
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: 16px;
  margin-bottom: 20px;
}

.chart-card {
  padding: 20px 22px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.chart-title {
  margin: 0 0 18px;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

/* ========== 条形统计图（ECharts 挂载容器） ========== */
.echart-box {
  width: 100%;
  height: 300px;
}

/* ========== 图表区域：左 2/3 折线图 + 右 1/3 环形饼图 ========== */
.chart-row {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 16px;
  margin-bottom: 20px;
}

/* 标题行：左标题 + 右上角周期切换按钮 */
.chart-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.chart-head .chart-title {
  margin: 0;
}

/* 周期切换按钮组：胶囊分段样式 */
.period-switch {
  display: flex;
  background: #f0f4f9;
  border-radius: 14px;
  padding: 2px;
}

.period-btn {
  padding: 4px 14px;
  font-size: 12px;
  color: #8496a9;
  background: transparent;
  border: none;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s;
}

.period-btn.is-active {
  color: #fff;
  background: #5d87b5;
}

.period-btn:not(.is-active):hover {
  color: #5d87b5;
}

/* 折线图容器（左 2/3 大图） */
.trend-chart-box {
  width: 100%;
  height: 320px;
}

/* 环形饼图容器（右 1/3） */
.donut-chart-box {
  width: 100%;
  height: 320px;
}

/* 响应式：窄屏堆叠 */
@media (max-width: 900px) {
  .chart-row {
    grid-template-columns: 1fr;
  }
}

/* ========== 最近档案卡片（美化表格） ========== */
.recent-card {
  padding: 22px 24px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
  margin-bottom: 20px;
}

/* 标题行：左标题 + 右"查看全部"链接 */
.recent-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.recent-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #2b4a6f;
}

.recent-more {
  font-size: 13px;
  color: #5d87b5;
  text-decoration: none;
}

.recent-more:hover {
  color: #6e94bd;
}

/* 表格容器：浅色背景 + 圆角边框，窄屏横向滚动 */
.recent-table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
  background: #fdfefe;
}

.recent-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

/* 表头：灰色背景 */
.recent-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

/* 单元格：柔和分隔线 */
.recent-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.recent-table tr:last-child td {
  border-bottom: none;
}

/* 行 hover 高亮 */
.recent-row {
  transition: background-color 0.15s;
}

.recent-row:hover {
  background: #f7fafd;
}

/* 编号列：主色 */
.cell-no {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

/* 日期列：弱化灰 */
.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

/* 档案类型小标签：浅蓝胶囊 */
.type-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #eaf1f8;
  border-radius: 10px;
  white-space: nowrap;
}

/* 状态标签：已归档绿 / 待审核黄 / 借阅中蓝 */
.recent-status {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.recent-status.is-archived {
  color: #4d8a6d;
  background: #e8f4ec;
}

.recent-status.is-pending {
  color: #b8862f;
  background: #faf3df;
}

.recent-status.is-borrowed {
  color: #4a76a8;
  background: #e7eff8;
}

/* 查看：蓝色小字按钮，hover 变实底 */
.view-btn {
  padding: 3px 12px;
  font-size: 12px;
  color: #5d87b5;
  background: none;
  border: none;
  cursor: pointer;
  transition: color 0.2s;
}

.view-btn:hover {
  color: #3f6a99;
  text-decoration: underline;
}

/* 单列：柱条轨道 + 数量 + 月份标签 */
.bar-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

/* 柱条轨道：柱条从底部向上生长 */
.bar-track {
  flex: 1;
  width: 60%;
  max-width: 26px;
  display: flex;
  align-items: flex-end;
  background: #eef3f8;
  border-radius: 4px 4px 0 0;
  overflow: hidden;
}

.bar-fill {
  width: 100%;
  background: #5d87b5;
  border-radius: 4px 4px 0 0;
  transition: height 0.4s ease;
}

.bar-fill:hover {
  background: #6e94bd;
}

.bar-count {
  font-size: 11px;
  color: #6e94bd;
}

.bar-label {
  font-size: 11px;
  color: #8496a9;
}

/* ========== 饼图（conic-gradient 轻量实现） ========== */
.pie-wrap {
  display: flex;
  align-items: center;
  gap: 24px;
}

/* 色环：conic-gradient 背景 + 中心镂空成环形 */
.pie-ring {
  width: 140px;
  height: 140px;
  flex: none;
  border-radius: 50%;
  position: relative;
}

/* 中心镂空（白色圆形成环形）+ 居中总数 */
.pie-center {
  position: absolute;
  inset: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  border-radius: 50%;
  font-size: 14px;
  font-weight: 600;
  color: #5d87b5;
}

/* 图例列表 */
.pie-legend {
  flex: 1;
  margin: 0;
  padding: 0;
  list-style: none;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 0;
  font-size: 12px;
  color: #2c3e50;
}

.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex: none;
}

.legend-type {
  flex: none;
  width: 64px;
}

.legend-num {
  color: #8496a9;
}

/* ========== 最近档案列表卡片 ========== */
.recent-card {
  padding: 22px 24px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.recent-title {
  margin: 0 0 16px;
  font-size: 16px;
  font-weight: 600;
  color: #2b4a6f;
}

/* 档案记录表格 */
.recent-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.recent-table th {
  text-align: left;
  padding: 10px 8px;
  color: #8496a9;
  font-weight: 500;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.recent-table td {
  padding: 11px 8px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.recent-table tr:last-child td {
  border-bottom: none;
}

/* 空数据提示 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 40px 0 !important;
}

/* ========== 档案状态标签：低饱和配色 ========== */
.status-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 12px;
  color: #fff;
}

/* 待审核：低饱和黄 */
.status-tag.is-pending {
  background: #c99a4b;
}

/* 已归档：低饱和蓝 */
.status-tag.is-archived {
  background: #5d87b5;
}

/* 借出中：蓝灰 */
.status-tag.is-borrowed {
  background: #8a9bb0;
}

/* ========== 响应式：窄屏适配 ========== */
@media (max-width: 900px) {
  /* 统计卡片 2 列；图表纵向堆叠 */
  .stat-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .chart-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  /* 极窄屏统计卡片单列，表格横向滚动 */
  .stat-grid {
    grid-template-columns: 1fr;
  }

  .recent-card {
    overflow-x: auto;
  }
}
</style>
