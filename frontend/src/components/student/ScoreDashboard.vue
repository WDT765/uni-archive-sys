<template>
  <!--
    ScoreDashboard.vue：学生端成绩统计看板（前端 mock 可视化）
    - 各学期绩点趋势：SVG 折线图（无第三方图表依赖）
    - 课程分数分布：CSS 条形图（60/70/80/90 分段）
    - 最高分 / 最低分展示：基于本人成绩真实计算
  -->
  <div class="score-dashboard">
    <div class="dashboard-head">
      <div>
        <h2 class="dashboard-title">成绩统计看板</h2>
        <p class="dashboard-sub">基于本人成绩 mock 数据自动计算，仅作学习参考</p>
      </div>
      <div class="extreme-box">
        <div class="extreme-item">
          <span class="extreme-label">最高分</span>
          <span class="extreme-value is-high">{{ highest }}</span>
          <span class="extreme-course" :title="highestCourse">{{ highestCourse }}</span>
        </div>
        <div class="extreme-divider"></div>
        <div class="extreme-item">
          <span class="extreme-label">最低分</span>
          <span class="extreme-value is-low">{{ lowest }}</span>
          <span class="extreme-course" :title="lowestCourse">{{ lowestCourse }}</span>
        </div>
      </div>
    </div>

    <div class="dashboard-grid">
      <!-- 绩点趋势 -->
      <div class="chart-card">
        <h3 class="chart-title">各学期绩点趋势</h3>
        <svg class="line-chart" viewBox="0 0 420 180" preserveAspectRatio="none" role="img" aria-label="学期绩点趋势图">
          <line v-for="n in 4" :key="n" x1="36" :y1="20 + (n - 1) * 40" x2="410" :y2="20 + (n - 1) * 40" stroke="#eef3f8" stroke-width="1" />
          <polyline :points="trendPoints" fill="none" stroke="#5d87b5" stroke-width="2.5" stroke-linejoin="round" />
          <g v-for="(point, index) in trendPointsArray" :key="index">
            <circle :cx="point.x" :cy="point.y" r="5" fill="#fff" stroke="#5d87b5" stroke-width="2.5" />
            <text :x="point.x" :y="point.y - 12" text-anchor="middle" font-size="11" fill="#5d87b5">{{ point.value }}</text>
            <text :x="point.x" y="172" text-anchor="middle" font-size="11" fill="#8496a9">{{ point.label }}</text>
          </g>
        </svg>
      </div>

      <!-- 分数分布 -->
      <div class="chart-card">
        <h3 class="chart-title">课程分数分布</h3>
        <ul class="bar-list">
          <li v-for="item in distribution" :key="item.label" class="bar-item">
            <span class="bar-label">{{ item.label }}</span>
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: item.percent + '%' }"></div>
            </div>
            <span class="bar-count">{{ item.count }} 门</span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 成绩统计看板逻辑
 * - props.scores：当前登录学生的课程成绩列表（不含他人数据）
 * - 所有统计值均由传入数据实时计算，不写死图表结果
 * - 不使用 ECharts 等重型依赖，SVG + CSS 实现轻量可视化
 */
import { computed } from 'vue'

const props = defineProps({
  scores: { type: Array, default: () => [] }
})

/** 分数→绩点（与成绩页保持同一口径） */
const gradePoint = (score) => {
  if (score >= 90) return 4
  if (score >= 85) return 3.7
  if (score >= 82) return 3.3
  if (score >= 78) return 3
  if (score >= 75) return 2.7
  if (score >= 72) return 2.3
  if (score >= 68) return 2
  if (score >= 60) return 1
  return 0
}

/** 最高分课程 */
const highest = computed(() => {
  const list = props.scores || []
  return list.length ? Math.max(...list.map((r) => r.score)) : '—'
})
const highestCourse = computed(() => {
  const list = props.scores || []
  if (!list.length) return '—'
  const target = list.find((r) => r.score === highest.value)
  return target ? target.course : '—'
})

/** 最低分课程 */
const lowest = computed(() => {
  const list = props.scores || []
  return list.length ? Math.min(...list.map((r) => r.score)) : '—'
})
const lowestCourse = computed(() => {
  const list = props.scores || []
  if (!list.length) return '—'
  const target = list.find((r) => r.score === lowest.value)
  return target ? target.course : '—'
})

/** 按学期汇总绩点 */
const semesterStats = computed(() => {
  const map = new Map()
  ;(props.scores || []).forEach((row) => {
    if (!map.has(row.semester)) map.set(row.semester, { credit: 0, total: 0 })
    const item = map.get(row.semester)
    item.credit += row.credit
    item.total += gradePoint(row.score) * row.credit
  })
  return [...map.entries()].map(([semester, item], index) => ({
    label: `第${index + 1}学期`,
    semester,
    value: item.credit ? Number((item.total / item.credit).toFixed(2)) : 0
  }))
})

/** 折线图点位（y 轴 0~4 映射到 180~20） */
const trendPointsArray = computed(() =>
  semesterStats.value.map((item, index) => {
    const count = semesterStats.value.length || 1
    const x = count === 1 ? 220 : 40 + (index * 370) / (count - 1)
    const y = 180 - (item.value / 4) * 160
    return { x, y, value: item.value, label: item.label }
  })
)
const trendPoints = computed(() =>
  trendPointsArray.value.map((p) => `${p.x},${p.y}`).join(' ')
)

/** 分数分布（60/70/80/90 四段） */
const distribution = computed(() => {
  const ranges = [
    { label: '90-100', min: 90, max: 100 },
    { label: '80-89', min: 80, max: 89 },
    { label: '70-79', min: 70, max: 79 },
    { label: '60-69', min: 60, max: 69 }
  ]
  const list = props.scores || []
  return ranges.map((range) => {
    const count = list.filter((r) => r.score >= range.min && r.score <= range.max).length
    return {
      label: range.label,
      count,
      percent: list.length ? Math.round((count / list.length) * 100) : 0
    }
  })
})
</script>

<style scoped>
.score-dashboard {
  padding: 20px 24px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.dashboard-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.dashboard-title {
  margin: 0 0 4px;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.dashboard-sub {
  margin: 0;
  font-size: 12px;
  color: #8496a9;
}

.extreme-box {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 10px 16px;
  background: #f7fafd;
  border: 1px solid #eaf1f8;
  border-radius: 8px;
}

.extreme-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 80px;
}

.extreme-label {
  font-size: 12px;
  color: #8496a9;
}

.extreme-value {
  font-size: 22px;
  font-weight: 600;
}

.extreme-value.is-high {
  color: #4d8a6d;
}

.extreme-value.is-low {
  color: #d66a6a;
}

.extreme-course {
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: #8496a9;
}

.extreme-divider {
  width: 1px;
  height: 42px;
  background: #e3eaf2;
}

.dashboard-grid {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 16px;
}

.chart-card {
  padding: 16px;
  border: 1px solid #eef3f8;
  border-radius: 8px;
  background: #fcfdff;
}

.chart-title {
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 600;
  color: #2b4a6f;
}

.line-chart {
  width: 100%;
  height: 180px;
}

.bar-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.bar-item {
  display: flex;
  align-items: center;
  gap: 10px;
}

.bar-label {
  flex: none;
  width: 56px;
  font-size: 12px;
  color: #6e83a0;
}

.bar-track {
  flex: 1;
  height: 12px;
  background: #eef3f8;
  border-radius: 6px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  background: #5d87b5;
  border-radius: 6px;
  transition: width 0.3s;
}

.bar-count {
  flex: none;
  width: 38px;
  text-align: right;
  font-size: 12px;
  color: #8496a9;
}

@media (max-width: 900px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
  }
}
</style>
