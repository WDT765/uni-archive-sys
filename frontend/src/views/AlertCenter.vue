<template>
  <!--
    AlertCenter.vue：预警中心页面
    - 预警数据：来自后端 alert 表，按角色接口隔离
    - 【权限判断位置】行级过滤：
      · admin：看到全部预警，可标记处置
      · user：只看到与自己名下档案相关的预警，只读
    - 面包屑由 Layout 自动展示"首页 / 预警中心"
  -->
  <div class="alert-page">
    <div class="table-card">
      <!-- 顶部标题：admin=全系统预警 / user=我的预警 -->
      <h2 class="page-title">{{ isAdmin ? '全系统预警' : '我的预警' }}</h2>

      <!-- 汇总预警数量：仅基于过滤后的 visibleAlerts 计算，user 只统计自己档案相关预警 -->
      <div class="alert-summary">
        <span class="summary-item">当前共 <b>{{ total }}</b> 条预警</span>
        <span class="summary-item">其中高危 <b class="is-high">{{ levelCounts.high }}</b> 条</span>
        <span class="summary-item">中级 <b class="is-mid">{{ levelCounts.mid }}</b></span>
        <span class="summary-item">低级 <b class="is-low">{{ levelCounts.low }}</b></span>
      </div>

      <div class="toolbar">
        <span class="toolbar-tip">
          {{ isAdmin ? '共 ' + total + ' 条预警（全部档案）' : '共 ' + total + ' 条预警（仅本人档案相关）' }}
        </span>
      </div>

      <!-- 预警列表表格 -->
      <div class="table-wrap" style="overflow-x: auto">
        <table class="alert-table">
          <thead>
            <tr>
              <th>预警时间</th>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>预警类型</th>
              <th>预警内容</th>
              <th>级别</th>
              <!-- 处置列：仅 admin 展示（审批处置权仅管理员） -->
              <th v-if="isAdmin">处置</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in visibleAlerts" :key="a.id" :class="{ 'is-handled': a.handled }">
              <td>{{ a.time }}</td>
              <td>{{ a.archiveNo }}</td>
              <td class="cell-ellipsis" :title="a.archiveName">{{ a.archiveName }}</td>
              <td>{{ a.type }}</td>
              <td class="cell-ellipsis" :title="a.content">{{ a.content }}</td>
              <td>
                <span class="level-tag" :class="levelClass(a.level)">{{ a.level }}</span>
              </td>
              <!-- 处置按钮：仅 admin 可见（user 不可处置他人档案预警） -->
              <td v-if="isAdmin">
                <!-- 已处置的显示状态；未处置的展示"标记处置"按钮 -->
                <span v-if="a.handled" class="handled-text">已处置</span>
                <button v-else class="op-btn" @click="handleDispose(a)">标记处置</button>
                <!-- 跳转处理：管理员直达档案列表处理（学生不可见） -->
                <button class="op-btn is-link" @click="$router.push('/archive')">去处理</button>
              </td>
            </tr>
            <!-- 空状态 -->
            <tr v-if="visibleAlerts.length === 0">
              <td :colspan="isAdmin ? 7 : 6" class="empty-cell">
                <div class="empty-state">
                  <svg class="empty-icon" viewBox="0 0 24 24" width="34" height="34"><path d="M12 2L1 21h22L12 2z" fill="#e3eaf2"/><path d="M12 9v6" stroke="#cfdce9" stroke-width="2" stroke-linecap="round"/></svg>
                  <p class="empty-text">暂无预警，系统运行正常</p>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * AlertCenter.vue 预警中心逻辑（后端联调版）
 * - admin：GET /api/alerts（全系统预警），可标记处置
 * - student：GET /api/alerts/own（仅本人档案相关预警），只读
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { isAdmin as checkAdmin } from '@/utils/permission'
import { showToast } from '../utils/message.js'

const isAdmin = computed(() => checkAdmin())
const visibleAlerts = ref([])

const loadList = async () => {
  try {
    const data = await request.get(isAdmin.value ? '/alerts' : '/alerts/own')
    visibleAlerts.value = data.list || []
  } catch (e) {
    showToast(e.message || '加载预警失败', 'error')
  }
}
onMounted(loadList)

const total = computed(() => visibleAlerts.value.length)
const levelCounts = computed(() => ({
  high: visibleAlerts.value.filter((a) => a.level === '高').length,
  mid: visibleAlerts.value.filter((a) => a.level === '中').length,
  low: visibleAlerts.value.filter((a) => a.level === '低').length
}))

const handleDispose = async (alert) => {
  try {
    await request.post(`/alerts/${alert.id}/dispose`)
    alert.handled = true
    showToast(`预警【${alert.archiveNo}】已标记处置`, 'success')
  } catch (e) {
    showToast(e.message || '处置失败', 'error')
  }
}

const levelClass = (l) => ({ 高: 'is-high', 中: 'is-mid', 低: 'is-low' }[l] || '')
</script>

<style scoped>
.alert-page {
  position: relative;
}

/* 顶部页面标题 */
.page-title {
  margin: 0 0 16px;
  font-size: 18px;
  font-weight: 600;
  color: #2b4a6f;
}

/* 汇总预警数量条（基于过滤后数据） */
.alert-summary {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 14px;
  font-size: 13px;
  color: #8496a9;
}

.summary-item b {
  font-weight: 600;
  color: #5d87b5;
  margin-left: 4px;
}

/* 级别数字配色：高红 / 中黄 / 低蓝灰 */
.summary-item b.is-high {
  color: #d66a6a;
}

.summary-item b.is-mid {
  color: #c99a4b;
}

.summary-item b.is-low {
  color: #8a9bb0;
}

/* 处置按钮 */
.op-btn {
  padding: 4px 12px;
  font-size: 12px;
  border: none;
  border-radius: 4px;
  color: #fff;
  background: #6da287;
  cursor: pointer;
}

.op-btn:hover {
  opacity: 0.85;
}

.handled-text {
  font-size: 12px;
  color: #a6b4c4;
  margin-right: 8px;
}

/* 跳转处理按钮：浅蓝描边 */
.op-btn.is-link {
  background: #fff;
  color: #5d87b5;
  border: 1px solid #cfdce9;
}

/* 已处置行：文字弱化 */
tr.is-handled td {
  color: #a6b4c4;
}

.table-card {
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
  padding: 18px 20px;
}

.toolbar {
  margin-bottom: 14px;
}

.toolbar-tip {
  font-size: 13px;
  color: #6e94bd;
}

/* 表格 */
.alert-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  min-width: 760px;
}

.alert-table th {
  text-align: left;
  padding: 10px 12px;
  background: #f0f5fa;
  color: #8496a9;
  font-weight: 500;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.alert-table td {
  padding: 11px 12px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
  white-space: nowrap;
}

.alert-table tbody tr:hover {
  background: #eef3f8;
}

/* 级别标签 */
.level-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 12px;
  color: #fff;
}

.level-tag.is-high {
  background: #d66a6a;
}

.level-tag.is-mid {
  background: #c99a4b;
}

.level-tag.is-low {
  background: #8a9bb0;
}

/* 空状态 */
.empty-cell {
  padding: 40px 0 !important;
  text-align: center;
  color: #a6b4c4;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.empty-text {
  margin: 0;
  font-size: 13px;
}
</style>
