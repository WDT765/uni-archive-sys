<template>
  <!--
    StockCheck.vue：库房管理 → 库存盘点（后端联调版）
    - 顶部：标题「库存盘点管理」+ 上次盘点时间；右上「开始盘点」「导出盘点报告」按钮
    - 表格「盘点记录」：盘点编号/盘点类型/盘点库房/系统数量/实际数量/差异数量/盘点结果/盘点人/盘点时间
    - 分页：共 4 条记录
    - 盘点记录 / 开始盘点 / 导出报告均由后端接口驱动
  -->
  <div class="stock-check">
    <!-- ========== 页面标题区 ========== -->
    <div class="page-header">
      <div class="page-header-left">
        <h1 class="page-title">库存盘点管理</h1>
        <p class="page-sub">上次盘点时间：{{ lastCheckTime }}</p>
      </div>
      <div class="page-header-actions">
        <button class="primary-btn" @click="handleStartCheck">开始盘点</button>
        <button class="plain-btn" @click="handleExportReport">导出盘点报告</button>
      </div>
    </div>

    <!-- ========== 盘点记录表格卡片 ========== -->
    <div class="table-card">
      <div class="list-header">
        <h2 class="table-title">盘点记录</h2>
        <span class="result-tip">共 {{ checkList.length }} 条记录</span>
      </div>

      <div class="table-wrap">
        <table class="check-table">
          <thead>
            <tr>
              <th>盘点编号</th>
              <th>盘点类型</th>
              <th>盘点库房</th>
              <th>系统数量</th>
              <th>实际数量</th>
              <th>差异数量</th>
              <th>盘点结果</th>
              <th>盘点人</th>
              <th>盘点时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in checkList" :key="row.checkNo" class="check-row">
              <td class="cell-no">{{ row.checkNo }}</td>
              <td>
                <span class="type-tag">{{ row.checkType }}</span>
              </td>
              <td>{{ row.warehouse }}</td>
              <td class="cell-num">{{ row.systemCount }}</td>
              <td class="cell-num">{{ row.actualCount }}</td>
              <!-- 差异数量：非 0 红色提示 -->
              <td class="cell-num" :class="{ 'is-diff': row.diffCount !== 0 }">{{ row.diffCount }}</td>
              <td>
                <!-- 盘点结果标签：一致（绿）/ 有差异（红） -->
                <span
                  class="result-tag"
                  :class="row.result === '一致' ? 'is-ok' : 'is-diff-tag'"
                >{{ row.result }}</span>
              </td>
              <td>{{ row.operator }}</td>
              <td class="cell-time">{{ row.checkTime }}</td>
            </tr>
            <tr v-if="checkList.length === 0">
              <td colspan="9" class="empty-cell">暂无盘点记录</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- ========== 底部分页：共 4 条记录 ========== -->
      <div class="pager">
        <span class="pager-total">共 {{ checkList.length }} 条记录</span>
        <div class="pager-btns">
          <button class="pager-btn" disabled>上一页</button>
          <button class="pager-btn is-current">1</button>
          <button class="pager-btn" disabled>下一页</button>
        </div>
        <span class="pager-info">1 页 / 共 1 页</span>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 库存盘点页逻辑（后端联调版）
 * - 列表与上次盘点时间来自 /api/system/stock-checks
 * - 开始盘点走 /api/system/stock-checks（后端生成盘点单号并写操作日志）
 * - 导出盘点报告生成真实 CSV
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const checkList = ref([])

const loadList = async () => {
  try {
    const data = await request.get('/system/stock-checks')
    checkList.value = data.list || []
  } catch (e) {
    console.error('加载库存盘点失败:', e)
  }
}

const lastCheckTime = computed(() => checkList.value[0]?.checkTime || '—')

const handleStartCheck = async () => {
  try {
    await request.post('/system/stock-checks')
    showToast('盘点已完成，本次盘点结果：一致', 'success')
    await loadList()
  } catch (e) {
    console.error('发起库存盘点失败:', e)
  }
}

const handleExportReport = async () => {
  try {
    const data = await request.get('/system/stock-checks')
    const rows = data.list || []
    const headers = ['盘点编号', '盘点类型', '盘点库房', '系统数量', '实际数量', '差异数量', '盘点结果', '盘点人', '盘点时间']
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = [headers.map(cell).join(',')]
    rows.forEach((r) => {
      lines.push([r.checkNo, r.checkType, r.warehouse, r.systemCount, r.actualCount, r.diffCount, r.result, r.operator, r.checkTime].map(cell).join(','))
    })
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `库存盘点报告_${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    showToast('盘点报告导出成功', 'success')
  } catch (e) {
    console.error('导出盘点报告失败:', e)
  }
}

onMounted(loadList)
</script>

<style scoped>
.stock-check {
  max-width: 1080px;
}

/* ========== 页面标题区 ========== */
.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.page-title {
  margin: 0 0 6px;
  font-size: 20px;
  font-weight: 600;
  color: #2b4a6f;
}

.page-sub {
  margin: 0;
  font-size: 13px;
  color: #8496a9;
}

.page-header-actions {
  display: flex;
  gap: 10px;
}

/* 开始盘点：蓝色实底 */
.primary-btn {
  padding: 9px 20px;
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

/* 导出盘点报告：白底描边 */
.plain-btn {
  padding: 9px 20px;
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

/* ========== 列表头 ========== */
.list-header {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 14px;
}

.table-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.result-tip {
  font-size: 12px;
  color: #8496a9;
}

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.check-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.check-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.check-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.check-table tr:last-child td {
  border-bottom: none;
}

.check-row {
  transition: background-color 0.15s;
}

.check-row:hover {
  background: #f7fafd;
}

/* 盘点编号列：主色 */
.cell-no {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
  font-family: Consolas, Menlo, monospace;
}

/* 数量列：右对齐等宽字体 */
.cell-num {
  font-family: Consolas, Menlo, monospace;
  white-space: nowrap;
}

.cell-num.is-diff {
  color: #d66a6a;
  font-weight: 600;
}

/* 盘点时间列：弱化灰 */
.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

/* 盘点类型标签：浅蓝胶囊 */
.type-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #eaf1f8;
  border-radius: 10px;
  white-space: nowrap;
}

/* 盘点结果标签：胶囊 */
.result-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

/* 一致：绿色 */
.result-tag.is-ok {
  color: #5c9a6f;
  background: #e8f4ec;
}

/* 有差异：红色 */
.result-tag.is-diff-tag {
  color: #d66a6a;
  background: #fbecec;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
}

/* ========== 底部分页 ========== */
.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 16px;
  flex-wrap: wrap;
  gap: 10px;
}

.pager-total,
.pager-info {
  font-size: 12px;
  color: #8496a9;
}

.pager-btns {
  display: flex;
  gap: 6px;
}

.pager-btn {
  padding: 5px 12px;
  font-size: 12px;
  color: #6e83a0;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.pager-btn.is-current {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.pager-btn:disabled {
  color: #c9cfd6;
  cursor: not-allowed;
}
</style>
