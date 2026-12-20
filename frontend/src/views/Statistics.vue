<template>
  <!--
    Statistics.vue：统计分析页面（后端数据 + ECharts）
    - 顶部筛选：时间维度 / 档案类型 / 部门下拉 + 查询统计 / 导出报表按钮
    - 第一行 4 张统计卡片：档案总数 / 已归档 / 借阅总量 / 已销毁
    - 第二行：档案类型分布环形饼图 + 部门档案数量排名横向柱状图
    - 第三行：月度趋势折线图（归档/借阅/销毁三条线）+ 档案密级分布饼图
    - 第四行：借阅统计 Top 部门柱状图 + 自定义报表区域
    - 数据来源 GET /api/statistics；导出与自定义报表生成 CSV
  -->
  <div class="statistics-page">
    <!-- ========== 顶部筛选区 ========== -->
    <div class="filter-card">
      <div class="filter-item">
        <label class="filter-label">时间维度</label>
        <select class="filter-select" v-model="filterDimension">
          <option value="year">按年度</option>
          <option value="quarter">按季度</option>
          <option value="month">按月份</option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">档案类型</label>
        <select class="filter-select" v-model="filterType">
          <option value="">全部</option>
          <option v-for="t in TYPE_LIST" :key="t" :value="t">{{ t }}</option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">部门</label>
        <select class="filter-select" v-model="filterDept">
          <option value="">全部</option>
          <option v-for="d in DEPT_LIST" :key="d" :value="d">{{ d }}</option>
        </select>
      </div>
      <div class="filter-actions">
        <button class="primary-btn" @click="handleQuery">查询统计</button>
        <button class="plain-btn" @click="handleExport">导出报表</button>
      </div>
    </div>

    <!-- ========== 第一行：4 张统计卡片 ========== -->
    <div class="stat-grid">
      <div class="stat-card">
        <p class="stat-label">档案总数</p>
        <p class="stat-value">{{ fmt(statsData.total) }}</p>
        <p class="stat-desc is-up">↑ 较去年同期增长 12.5%</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">已归档档案</p>
        <p class="stat-value is-green">{{ fmt(statsData.archived) }}</p>
        <p class="stat-desc is-up">↑ 较上月增长 8.3%</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">借阅总量</p>
        <p class="stat-value is-gold">{{ fmt(statsData.borrowed) }}</p>
        <p class="stat-desc is-up">↑ 较上月增长 15.2%</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">已销毁档案</p>
        <p class="stat-value is-red">{{ fmt(statsData.destroy) }}</p>
        <p class="stat-desc is-warn">需关注处理</p>
      </div>
    </div>

    <!-- ========== 第二行：类型环形饼图 + 部门横向柱状图 ========== -->
    <div class="chart-row">
      <div class="chart-card">
        <h3 class="chart-title">档案类型分布</h3>
        <div ref="typePieRef" class="chart-box"></div>
      </div>
      <div class="chart-card">
        <h3 class="chart-title">部门档案数量排名</h3>
        <div ref="deptBarRef" class="chart-box"></div>
      </div>
    </div>

    <!-- ========== 第三行：月度趋势折线图 + 密级分布饼图 ========== -->
    <div class="chart-row is-line-row">
      <div class="chart-card">
        <h3 class="chart-title">月度趋势</h3>
        <div ref="trendLineRef" class="chart-box is-tall"></div>
      </div>
      <div class="chart-card is-narrow">
        <h3 class="chart-title">档案密级分布</h3>
        <div ref="secretPieRef" class="chart-box is-tall"></div>
      </div>
    </div>

    <!-- ========== 第四行：借阅统计柱状图 + 自定义报表 ========== -->
    <div class="chart-row">
      <div class="chart-card">
        <h3 class="chart-title">借阅统计（本月 Top 部门）</h3>
        <div ref="borrowBarRef" class="chart-box"></div>
      </div>
      <div class="chart-card is-report">
        <h3 class="chart-title">自定义报表</h3>
        <div class="report-body">
          <p class="report-tip">选择报表统计维度，生成对应的自定义报表：</p>
          <div class="report-checks">
            <label v-for="d in REPORT_DIMENSIONS" :key="d" class="report-check">
              <input type="checkbox" :value="d" v-model="reportDims" />
              <span>{{ d }}</span>
            </label>
          </div>
          <p class="report-sub">
            已选 <b>{{ reportDims.length }}</b> 个维度<span v-if="reportDims.length">：{{ reportDims.join(' / ') }}</span>
          </p>
          <button class="primary-btn is-full" @click="handleGenerateReport">生成自定义报表</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Statistics.vue 统计分析逻辑（后端联调版）
 * - 数据：GET /api/statistics，类型/部门筛选下推到后端
 * - 图表：类型分布、部门排名、月度趋势、密级分布、借阅部门统计
 */
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import * as echarts from 'echarts'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const TYPE_LIST = ['学籍档案', '成绩档案', '奖惩档案', '党团档案', '体检档案', '教学档案', '科研档案']
const DEPT_LIST = ['教务处', '学生处', '科研处', '人事处', '财务处', '基建处', '文学院', '计算机学院', '档案馆']
const REPORT_DIMENSIONS = ['按类型', '按部门', '按月份', '按密级']

const filterDimension = ref('year')
const filterType = ref('')
const filterDept = ref('')

const statData = ref({
  stats: { total: 0, archived: 0, borrowed: 0, destroy: 0 },
  typeCounts: [],
  deptCounts: [],
  secretCounts: [],
  borrowDeptCounts: [],
  trend: { labels: [], archive: [], borrow: [], destroy: [] }
})

const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const statsData = computed(() => statData.value.stats || {})

const typePieRef = ref(null)
const deptBarRef = ref(null)
const trendLineRef = ref(null)
const secretPieRef = ref(null)
const borrowBarRef = ref(null)
let typePieChart = null
let deptBarChart = null
let trendLineChart = null
let secretPieChart = null
let borrowBarChart = null

const AXIS_LABEL = { color: '#8496a9', fontSize: 12 }
const SPLIT_LINE = { lineStyle: { color: '#eef3f8' } }
const CHART_COLORS = ['#5d87b5', '#7fa3c9', '#c99a4b', '#8a9bb0', '#6fa8a0', '#a3b8ce', '#d68080']

const withColors = (rows) =>
  (rows || []).map((r, i) => ({ ...r, itemStyle: { color: CHART_COLORS[i % CHART_COLORS.length] } }))

const trendLabels = computed(() => {
  const labels = statData.value.trend?.labels || []
  if (filterDimension.value === 'month') return labels.slice(-6).map((m) => m.slice(5) + '月')
  if (filterDimension.value === 'quarter') {
    return ['Q1', 'Q2', 'Q3', 'Q4']
  }
  return labels.map((m) => m.slice(5) + '月')
})

const trendValues = (key) => {
  const values = statData.value.trend?.[key] || []
  if (filterDimension.value === 'month') return values.slice(-6)
  if (filterDimension.value === 'quarter') {
    return Array.from({ length: 4 }, (_, q) =>
      values.slice(q * 3, q * 3 + 3).reduce((sum, v) => sum + v, 0)
    )
  }
  return values
}

const loadStats = async () => {
  try {
    const params = {}
    if (filterType.value) params.archiveType = filterType.value
    if (filterDept.value) params.department = filterDept.value
    statData.value = await request.get('/statistics', { params })
  } catch (e) {
    showToast(e.message || '加载统计数据失败', 'error')
  }
}

const renderTypePie = () => {
  if (!typePieRef.value) return
  const data = withColors(statData.value.typeCounts)
  const total = data.reduce((s, d) => s + d.value, 0)
  typePieChart = echarts.init(typePieRef.value)
  typePieChart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}：{c} 条（{d}%）' },
    legend: { orient: 'vertical', right: 8, top: 'center', itemWidth: 10, itemHeight: 10, textStyle: { color: '#4a5b70', fontSize: 12 } },
    series: [{
      name: '档案类型', type: 'pie', radius: ['45%', '70%'], center: ['40%', '50%'],
      avoidLabelOverlap: true, itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
      label: { show: false }, data
    }],
    graphic: [{ type: 'text', left: '40%', top: '48%', style: { text: `共 ${fmt(total)} 条`, textAlign: 'center', textVerticalAlign: 'middle', fill: '#5d87b5', fontSize: 14, fontWeight: 600 } }]
  })
}

const renderDeptBar = () => {
  if (!deptBarRef.value) return
  const rows = [...(statData.value.deptCounts || [])].sort((a, b) => b.value - a.value).reverse()
  deptBarChart = echarts.init(deptBarRef.value)
  deptBarChart.setOption({
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 条' },
    grid: { left: 70, right: 40, top: 12, bottom: 24 },
    xAxis: { type: 'value', axisLine: { show: false }, splitLine: SPLIT_LINE, axisLabel: AXIS_LABEL },
    yAxis: { type: 'category', data: rows.map((r) => r.name), axisLine: { lineStyle: { color: '#cfdce9' } }, axisTick: { show: false }, axisLabel: { color: '#4a5b70', fontSize: 12 } },
    series: [{
      name: '档案数量', type: 'bar', data: rows.map((r) => r.value), barWidth: 14,
      itemStyle: { borderRadius: [0, 7, 7, 0], color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [{ offset: 0, color: '#7fa3c9' }, { offset: 1, color: '#5d87b5' }]) },
      label: { show: true, position: 'right', color: '#8496a9', fontSize: 11 }
    }]
  })
}

const renderTrendLine = () => {
  if (!trendLineRef.value) return
  trendLineChart = echarts.init(trendLineRef.value)
  trendLineChart.setOption({
    tooltip: { trigger: 'axis' },
    legend: { top: 0, right: 0, itemWidth: 14, itemHeight: 8, textStyle: { color: '#4a5b70', fontSize: 12 } },
    grid: { left: 50, right: 20, top: 34, bottom: 28 },
    xAxis: { type: 'category', boundaryGap: false, data: trendLabels.value, axisLine: { lineStyle: { color: '#cfdce9' } }, axisTick: { show: false }, axisLabel: AXIS_LABEL },
    yAxis: { type: 'value', axisLine: { show: false }, splitLine: SPLIT_LINE, axisLabel: AXIS_LABEL },
    series: [
      { name: '归档数量', type: 'line', smooth: true, symbol: 'circle', symbolSize: 6, data: trendValues('archive'), lineStyle: { width: 3, color: '#5d87b5' }, itemStyle: { color: '#5d87b5', borderColor: '#fff', borderWidth: 2 } },
      { name: '借阅数量', type: 'line', smooth: true, symbol: 'circle', symbolSize: 6, data: trendValues('borrow'), lineStyle: { width: 3, color: '#5c9a6f' }, itemStyle: { color: '#5c9a6f', borderColor: '#fff', borderWidth: 2 } },
      { name: '销毁数量', type: 'line', smooth: true, symbol: 'circle', symbolSize: 6, data: trendValues('destroy'), lineStyle: { width: 2.5, color: '#d66a6a' }, itemStyle: { color: '#d66a6a', borderColor: '#fff', borderWidth: 2 } }
    ]
  })
}

const renderSecretPie = () => {
  if (!secretPieRef.value) return
  secretPieChart = echarts.init(secretPieRef.value)
  secretPieChart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}：{c} 条（{d}%）' },
    legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: '#4a5b70', fontSize: 12 } },
    series: [{
      name: '密级分布', type: 'pie', radius: ['0%', '62%'], center: ['50%', '44%'],
      itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 2 },
      label: { color: '#4a5b70', fontSize: 12, formatter: '{b}\n{d}%' },
      labelLine: { length: 10, length2: 10, lineStyle: { color: '#cfdce9' } },
      data: withColors(statData.value.secretCounts)
    }]
  })
}

const renderBorrowBar = () => {
  if (!borrowBarRef.value) return
  const rows = statData.value.borrowDeptCounts || []
  borrowBarChart = echarts.init(borrowBarRef.value)
  borrowBarChart.setOption({
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 次' },
    grid: { left: 50, right: 20, top: 20, bottom: 28 },
    xAxis: { type: 'category', data: rows.map((r) => r.name), axisLine: { lineStyle: { color: '#cfdce9' } }, axisTick: { show: false }, axisLabel: { ...AXIS_LABEL, interval: 0, rotate: 32 } },
    yAxis: { type: 'value', axisLine: { show: false }, splitLine: SPLIT_LINE, axisLabel: AXIS_LABEL },
    series: [{
      name: '借阅次数', type: 'bar', data: rows.map((r) => r.value), barWidth: 22,
      itemStyle: { borderRadius: [6, 6, 0, 0], color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#7fa3c9' }, { offset: 1, color: '#5d87b5' }]) },
      label: { show: true, position: 'top', color: '#8496a9', fontSize: 11 }
    }]
  })
}

const refreshCharts = () => {
  ;[typePieChart, deptBarChart, trendLineChart, secretPieChart, borrowBarChart].forEach((c) => c && c.dispose())
  typePieChart = deptBarChart = trendLineChart = secretPieChart = borrowBarChart = null
  renderTypePie()
  renderDeptBar()
  renderTrendLine()
  renderSecretPie()
  renderBorrowBar()
}

const handleQuery = async () => {
  await loadStats()
  await nextTick()
  refreshCharts()
  showToast('已按当前条件完成统计', 'success')
}

const downloadCsv = (filename, header, rows) => {
  const content = '\ufeff' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

const handleExport = () => {
  const rows = (statData.value.typeCounts || []).map((r) => ['档案类型', r.name, r.value])
  downloadCsv('statistics.csv', ['维度', '名称', '数量'], rows)
  showToast('统计报表已导出', 'success')
}

const reportDims = ref(['按类型', '按部门'])

const handleGenerateReport = () => {
  if (!reportDims.value.length) {
    showToast('请至少选择一个统计维度', 'info')
    return
  }
  const rows = []
  if (reportDims.value.includes('按类型')) (statData.value.typeCounts || []).forEach((r) => rows.push(['按类型', r.name, r.value]))
  if (reportDims.value.includes('按部门')) (statData.value.deptCounts || []).forEach((r) => rows.push(['按部门', r.name, r.value]))
  if (reportDims.value.includes('按密级')) (statData.value.secretCounts || []).forEach((r) => rows.push(['按密级', r.name, r.value]))
  if (reportDims.value.includes('按月份')) {
    const labels = statData.value.trend?.labels || []
    const values = statData.value.trend?.archive || []
    labels.forEach((label, i) => rows.push(['按月份', label.slice(0, 7), values[i] || 0]))
  }
  downloadCsv('custom_report.csv', ['维度', '名称', '数量'], rows)
  showToast(`自定义报表已生成：${reportDims.value.join(' / ')}`, 'success')
}

const handleResize = () => {
  typePieChart && typePieChart.resize()
  deptBarChart && deptBarChart.resize()
  trendLineChart && trendLineChart.resize()
  secretPieChart && secretPieChart.resize()
  borrowBarChart && borrowBarChart.resize()
}

onMounted(() => {
  handleQuery()
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  ;[typePieChart, deptBarChart, trendLineChart, secretPieChart, borrowBarChart].forEach((c) => c && c.dispose())
})
</script>

<style scoped>
.statistics-page {
  position: relative;
  max-width: 1080px;
}

/* ========== 顶部筛选区 ========== */
.filter-card {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 14px 18px;
  padding: 16px 20px;
  margin-bottom: 16px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-label {
  flex: none;
  font-size: 13px;
  color: #6e83a0;
  white-space: nowrap;
}

.filter-select {
  width: 150px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  cursor: pointer;
  transition: border-color 0.2s;
}

.filter-select:focus {
  border-color: #5d87b5;
}

.filter-actions {
  display: flex;
  gap: 10px;
  margin-left: auto;
}

/* 查询统计：蓝色实底 */
.primary-btn {
  padding: 8px 20px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.primary-btn:hover {
  background: #6e94bd;
}

/* 导出报表：白底描边 */
.plain-btn {
  padding: 8px 20px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.plain-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.primary-btn.is-full {
  width: 100%;
  padding: 10px 0;
}

/* ========== 统计卡片栅格：4 列 ========== */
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
.stat-value.is-green {
  color: #4d8a6d;
}

.stat-value.is-gold {
  color: #c99a4b;
}

.stat-value.is-red {
  color: #d66a6a;
}

.stat-desc {
  margin: 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* 增长描述：绿色 / 需关注：琥珀色 */
.stat-desc.is-up {
  color: #4d8a6d;
}

.stat-desc.is-warn {
  color: #c99a4b;
}

/* ========== 图表行栅格 ========== */
.chart-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 16px;
}

/* 第三行：折线图占更宽 */
.chart-row.is-line-row {
  grid-template-columns: 1.8fr 1fr;
}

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

/* 图表容器：固定高度，echarts 依赖容器有确定尺寸 */
.chart-box {
  width: 100%;
  height: 300px;
}

.chart-box.is-tall {
  height: 320px;
}

/* ========== 自定义报表卡片 ========== */
.report-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.report-tip {
  margin: 0;
  font-size: 13px;
  color: #6e83a0;
}

/* 复选框选项栅格 */
.report-checks {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 16px;
}

.report-check {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  font-size: 13px;
  color: #2c3e50;
  background: #f7fafd;
  border: 1px solid #e3eaf2;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.report-check:hover {
  border-color: #5d87b5;
}

.report-check input {
  width: 15px;
  height: 15px;
  accent-color: #5d87b5;
  cursor: pointer;
}

/* 已选维度提示 */
.report-sub {
  margin: 0;
  font-size: 12px;
  color: #8496a9;
}

.report-sub b {
  color: #3f6a99;
}

/* ========== 响应式：窄屏堆叠 ========== */
@media (max-width: 900px) {
  .stat-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .chart-row,
  .chart-row.is-line-row {
    grid-template-columns: 1fr;
  }

  .filter-actions {
    margin-left: 0;
  }
}

@media (max-width: 600px) {
  .stat-grid {
    grid-template-columns: 1fr;
  }
}
</style>
