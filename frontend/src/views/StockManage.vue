<template>
  <!--
    StockManage.vue：库房管理 → 入库出库（后端联调版）
    - 顶部标签页：入库记录 / 出库记录（切换即过滤记录类型）
    - 搜索区：档案名称 / 档案编号输入框 + 档案类型下拉 + 操作时间起止 + 查询 / 重置
    - 功能按钮：批量入库（弹窗模拟）/ 导出（提示）
    - 表格：复选框列 + 记录编号/档案编号/档案名称/档案类型/当前存放位置/操作人/操作时间/操作
    - 操作列：【详情】弹窗展示记录完整信息；底部分页标注共 156 条记录
    - 出入库记录 / 批量入库 / 导出均由后端接口驱动
  -->
  <div class="stock-manage">
    <div class="table-card">
      <!-- ========== 顶部标签页：入库记录 / 出库记录 ========== -->
      <div class="tab-bar">
        <button
          v-for="t in tabOptions"
          :key="t.value"
          class="tab-btn"
          :class="{ 'is-active': activeTab === t.value }"
          @click="switchTab(t.value)"
        >{{ t.label }}</button>
      </div>

      <!-- ========== 搜索区域 ========== -->
      <div class="filter-bar">
        <div class="filter-item">
          <label class="filter-label">档案名称</label>
          <input
            class="filter-input"
            v-model.trim="queryName"
            type="text"
            placeholder="请输入档案名称"
            @keyup.enter="handleSearch"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">档案编号</label>
          <input
            class="filter-input"
            v-model.trim="queryNo"
            type="text"
            placeholder="请输入档案编号"
            @keyup.enter="handleSearch"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">档案类型</label>
          <select class="filter-select" v-model="queryType" @change="handleSearch">
            <option value="">全部类型</option>
            <option v-for="t in typeOptions" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">操作时间</label>
          <div class="filter-date-range">
            <input class="filter-input" v-model="queryDateStart" type="date" @change="handleSearch" />
            <span class="date-sep">至</span>
            <input class="filter-input" v-model="queryDateEnd" type="date" @change="handleSearch" />
          </div>
        </div>
        <!-- 查询 / 重置 -->
        <div class="filter-actions">
          <button class="search-btn" @click="handleSearch">查询</button>
          <button class="reset-btn" @click="handleReset">重置</button>
        </div>
      </div>

      <!-- ========== 功能按钮行 ========== -->
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">{{ activeTab === 'in' ? '入库记录列表' : '出库记录列表' }}</h2>
          <span class="result-tip">共 {{ totalText }} 条记录</span>
        </div>
        <div class="list-header-actions">
          <!-- 批量入库：弹窗提交，走后端接口 -->
          <button class="batch-in-btn" @click="batchInVisible = true">批量入库</button>
          <!-- 导出：生成真实 CSV -->
          <button class="export-btn" @click="handleExport">导出</button>
        </div>
      </div>

      <!-- ========== 表格 ========== -->
      <div class="table-wrap">
        <table class="stock-table">
          <thead>
            <tr>
              <!-- 复选框列：全选当前筛选结果 -->
              <th class="col-check">
                <input
                  type="checkbox"
                  class="row-check"
                  :checked="isAllSelected"
                  @change="toggleSelectAll"
                />
              </th>
              <th>记录编号</th>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>档案类型</th>
              <th>当前存放位置</th>
              <th>操作人</th>
              <th>操作时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredList" :key="row.recordNo" class="stock-row">
              <td class="col-check">
                <input type="checkbox" class="row-check" :value="row.recordNo" v-model="selectedNos" />
              </td>
              <td class="cell-record">{{ row.recordNo }}</td>
              <td class="cell-no">{{ row.archiveNo }}</td>
              <td class="cell-ellipsis" :title="row.archiveName">{{ row.archiveName }}</td>
              <td>
                <span class="type-tag">{{ row.type }}</span>
              </td>
              <td>{{ row.location }}</td>
              <td>{{ row.operator }}</td>
              <td class="cell-time">{{ row.time }}</td>
              <td>
                <button class="op-btn is-view" @click="openDetail(row)">详情</button>
              </td>
            </tr>
            <!-- 空数据提示 -->
            <tr v-if="filteredList.length === 0">
              <td colspan="9" class="empty-cell">暂无匹配的{{ activeTab === 'in' ? '入库' : '出库' }}记录</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- ========== 底部分页：标注共 156 条记录 ========== -->
      <div class="pager">
        <span class="pager-total">共 {{ totalText }} 条记录</span>
        <div class="pager-btns">
          <button class="pager-btn" :disabled="page === 1" @click="goPage(page - 1)">上一页</button>
          <button
            v-for="p in displayPages"
            :key="p"
            class="pager-btn"
            :class="{ 'is-current': p === page }"
            @click="goPage(p)"
          >{{ p }}</button>
          <button class="pager-btn" :disabled="page === displayPages" @click="goPage(page + 1)">下一页</button>
        </div>
        <span class="pager-info">{{ page }} 页 / 共 {{ displayPages }} 页</span>
      </div>
    </div>

    <!-- ========== 记录详情弹窗（淡入淡出） ========== -->
    <Transition name="modal-fade">
      <div v-if="detailVisible" class="modal-mask" @click.self="detailVisible = false">
        <div class="modal-box detail-box">
          <div class="modal-header">
            <h3 class="modal-title">{{ currentRow && currentRow.kind === 'in' ? '入库' : '出库' }}记录详情</h3>
            <button class="modal-close" title="关闭" @click="detailVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <div class="detail-grid" v-if="currentRow">
              <div class="detail-item">
                <span class="detail-label">记录编号</span>
                <span class="detail-value is-no">{{ currentRow.recordNo }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">档案编号</span>
                <span class="detail-value">{{ currentRow.archiveNo }}</span>
              </div>
              <div class="detail-item detail-item--full">
                <span class="detail-label">档案名称</span>
                <span class="detail-value">{{ currentRow.archiveName }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">档案类型</span>
                <span class="detail-value">{{ currentRow.type }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">当前存放位置</span>
                <span class="detail-value">{{ currentRow.location }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">操作人</span>
                <span class="detail-value">{{ currentRow.operator }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">操作时间</span>
                <span class="detail-value">{{ currentRow.time }}</span>
              </div>
              <div class="detail-item detail-item--full">
                <span class="detail-label">备注说明</span>
                <span class="detail-value">{{ currentRow.remark }}</span>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="detailVisible = false">关闭</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== 批量入库弹窗（模拟，淡入淡出） ========== -->
    <Transition name="modal-fade">
      <div v-if="batchInVisible" class="modal-mask" @click.self="batchInVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">批量入库</h3>
            <button class="modal-close" title="关闭" @click="batchInVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <div class="form-row">
              <label class="form-label">存放位置</label>
              <input class="form-input" v-model.trim="batchForm.location" placeholder="如：A区-04柜-1层（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label">备注说明</label>
              <input class="form-input" v-model.trim="batchForm.remark" placeholder="选填" />
            </div>
            <p v-if="batchError" class="form-error">{{ batchError }}</p>
            <p class="batch-tip">
              已勾选 <b>{{ selectedNos.length }}</b> 条记录，确认后将批量登记入库。
            </p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="batchInVisible = false">取消</button>
            <button class="modal-btn" @click="handleBatchIn">确认入库</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 入库出库页逻辑（后端联调版）
 * - 列表 / 搜索 / 分页来自 /api/system/stock-records
 * - 批量入库走 /api/system/stock-records/batch-in
 * - 导出生成真实 CSV；详情弹窗展示后端返回字段
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

/* ---------- 常量 ---------- */
const tabOptions = [
  { label: '入库记录', value: 'in' },
  { label: '出库记录', value: 'out' }
]
const typeOptions = ['学生档案', '教职工人事档案', '教学档案', '科研档案', '行政公文', '基建档案', '财务档案']

/* ---------- 列表与分页 ---------- */
const stockList = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = 9
const activeTab = ref('in')

/* ---------- 搜索条件 ---------- */
const queryName = ref('')
const queryNo = ref('')
const queryType = ref('')
const queryDateStart = ref('')
const queryDateEnd = ref('')
const appliedName = ref('')
const appliedNo = ref('')

const buildParams = (withPage = true) => {
  const params = { kind: activeTab.value }
  if (appliedName.value) params.archiveName = appliedName.value
  if (appliedNo.value) params.archiveNo = appliedNo.value
  if (queryType.value) params.type = queryType.value
  if (queryDateStart.value) params.dateStart = queryDateStart.value
  if (queryDateEnd.value) params.dateEnd = queryDateEnd.value
  if (withPage) {
    params.page = page.value
    params.pageSize = pageSize
  }
  return params
}

const loadList = async () => {
  try {
    const data = await request.get('/system/stock-records', { params: buildParams() })
    stockList.value = data.list || []
    total.value = data.total || 0
  } catch (e) {
    console.error('加载出入库记录失败:', e)
  }
}

const switchTab = (value) => {
  if (activeTab.value === value) return
  activeTab.value = value
  selectedNos.value = []
  page.value = 1
  loadList()
}

const handleSearch = () => {
  appliedName.value = queryName.value
  appliedNo.value = queryNo.value
  page.value = 1
  loadList()
}

const handleReset = () => {
  queryName.value = ''
  queryNo.value = ''
  queryType.value = ''
  queryDateStart.value = ''
  queryDateEnd.value = ''
  appliedName.value = ''
  appliedNo.value = ''
  page.value = 1
  loadList()
}

const filteredList = computed(() => stockList.value)

/* ---------- 批量选择 ---------- */
const selectedNos = ref([])

const isAllSelected = computed(
  () => filteredList.value.length > 0 &&
    filteredList.value.every((r) => selectedNos.value.includes(r.recordNo))
)

const toggleSelectAll = () => {
  if (isAllSelected.value) {
    const set = new Set(selectedNos.value)
    filteredList.value.forEach((r) => set.delete(r.recordNo))
    selectedNos.value = [...set]
  } else {
    const set = new Set(selectedNos.value)
    filteredList.value.forEach((r) => set.add(r.recordNo))
    selectedNos.value = [...set]
  }
}

/* ---------- 分页 ---------- */
const totalText = computed(() => total.value)
const displayPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))

const goPage = (p) => {
  if (p < 1 || p > displayPages.value || p === page.value) return
  page.value = p
  loadList()
}

/* ---------- 批量入库 ---------- */
const batchInVisible = ref(false)
const batchForm = ref({ location: '', remark: '' })
const batchError = ref('')

const handleBatchIn = async () => {
  if (!batchForm.value.location) {
    batchError.value = '存放位置不能为空'
    return
  }
  if (selectedNos.value.length === 0) {
    batchError.value = '请先勾选需要入库的记录'
    return
  }
  batchError.value = ''
  try {
    const count = selectedNos.value.length
    await request.post('/system/stock-records/batch-in', {
      recordNos: [...selectedNos.value],
      location: batchForm.value.location,
      remark: batchForm.value.remark
    })
    showToast(`已为 ${count} 条记录登记批量入库`, 'success')
    selectedNos.value = []
    batchInVisible.value = false
    batchForm.value = { location: '', remark: '' }
    activeTab.value = 'in'
    page.value = 1
    await loadList()
  } catch (e) {
    batchError.value = e?.response?.data?.message || e?.message || '入库失败'
  }
}

/* ---------- 导出真实 CSV ---------- */
const handleExport = async () => {
  try {
    const data = await request.get('/system/stock-records', {
      params: { ...buildParams(false), page: 1, pageSize: 100 }
    })
    const rows = data.list || []
    const headers = ['记录编号', '档案编号', '档案名称', '档案类型', '存放位置', '操作人', '操作时间', '备注']
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = [headers.map(cell).join(',')]
    rows.forEach((r) => {
      lines.push([r.recordNo, r.archiveNo, r.archiveName, r.type, r.location, r.operator, r.time, r.remark].map(cell).join(','))
    })
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${activeTab.value === 'in' ? '入库' : '出库'}记录_${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    showToast(`已导出 ${rows.length} 条${activeTab.value === 'in' ? '入库' : '出库'}记录`, 'success')
  } catch (e) {
    console.error('导出记录失败:', e)
  }
}

/* ---------- 记录详情弹窗 ---------- */
const detailVisible = ref(false)
const currentRow = ref(null)

const openDetail = (row) => {
  currentRow.value = row
  detailVisible.value = true
}

onMounted(loadList)
</script>

<style scoped>
.stock-manage {
  max-width: 1080px;
}

/* ========== 顶部标签页 ========== */
.tab-bar {
  display: flex;
  gap: 4px;
  margin-bottom: 16px;
  border-bottom: 2px solid #eef3f8;
}

.tab-btn {
  padding: 10px 22px;
  font-size: 14px;
  color: #6e83a0;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s;
}

.tab-btn:hover {
  color: #5d87b5;
}

/* 激活标签：主色文字 + 底部主色横线 */
.tab-btn.is-active {
  color: #3f6a99;
  font-weight: 600;
  border-bottom-color: #5d87b5;
}

/* ========== 搜索区域 ========== */
.filter-bar {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 14px 18px;
  padding-bottom: 14px;
  margin-bottom: 14px;
  border-bottom: 1px solid #eef3f8;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.filter-label {
  flex: none;
  font-size: 13px;
  color: #6e83a0;
  white-space: nowrap;
}

.filter-input {
  width: 180px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

.filter-input:focus {
  border-color: #5d87b5;
}

/* 日期范围 */
.filter-date-range {
  display: flex;
  align-items: center;
  gap: 6px;
}

.filter-date-range .filter-input {
  width: 145px;
}

.date-sep {
  font-size: 12px;
  color: #a6b4c4;
}

/* 类型下拉 */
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

/* 查询 / 重置按钮 */
.filter-actions {
  display: flex;
  gap: 10px;
}

.search-btn {
  padding: 8px 22px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.search-btn:hover {
  background: #6e94bd;
}

.reset-btn {
  padding: 8px 22px;
  font-size: 13px;
  color: #6e83a0;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.reset-btn:hover {
  color: #5d87b5;
  border-color: #5d87b5;
}

/* ========== 列表头：标题 + 功能按钮 ========== */
.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}

.list-header-left {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.list-header-left .table-title {
  margin: 0;
  font-size: 15px;
}

.result-tip {
  font-size: 12px;
  color: #8496a9;
}

.list-header-actions {
  display: flex;
  gap: 10px;
}

/* 批量入库：蓝色实底 */
.batch-in-btn {
  padding: 8px 18px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.batch-in-btn:hover {
  background: #6e94bd;
}

/* 导出：白底描边 */
.export-btn {
  padding: 8px 18px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.export-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.stock-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

/* 表头：灰色背景 */
.stock-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.stock-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.stock-table tr:last-child td {
  border-bottom: none;
}

/* 行 hover 高亮 */
.stock-row {
  transition: background-color 0.15s;
}

.stock-row:hover {
  background: #f7fafd;
}

/* 复选框列 */
.col-check {
  width: 40px;
  text-align: center;
}

.row-check {
  width: 15px;
  height: 15px;
  cursor: pointer;
  accent-color: #5d87b5;
}

/* 记录编号列：弱化灰 */
.cell-record {
  color: #8496a9;
  white-space: nowrap;
}

/* 档案编号列：主色 */
.cell-no {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

/* 操作时间列：弱化灰 */
.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

/* 档案类型标签：浅蓝胶囊 */
.type-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #eaf1f8;
  border-radius: 10px;
  white-space: nowrap;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
}

/* ========== 操作按钮：详情（描边） ========== */
.op-btn.is-view {
  padding: 4px 12px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.op-btn.is-view:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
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
  flex-wrap: wrap;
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

.pager-btn:hover:not(:disabled) {
  color: #5d87b5;
  border-color: #5d87b5;
}

/* 当前页：主色实底 */
.pager-btn.is-current {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.pager-btn:disabled {
  color: #c9cfd6;
  cursor: not-allowed;
}

/* ========== 弹窗（与系统弹窗风格统一） ========== */
.modal-mask {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(43, 74, 111, 0.4);
  z-index: 1000;
}

.modal-box {
  width: 480px;
  max-width: 92vw;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25);
}

.detail-box {
  width: 520px;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid #eef3f8;
}

.modal-title {
  margin: 0;
  font-size: 15px;
  color: #2b4a6f;
}

.modal-close {
  padding: 0;
  font-size: 14px;
  color: #a6b4c4;
  background: none;
  border: none;
  cursor: pointer;
}

.modal-close:hover {
  color: #5d87b5;
}

.modal-body {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.form-label {
  flex: none;
  width: 72px;
  font-size: 13px;
  color: #6e83a0;
  text-align: right;
}

.form-input {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

.form-input:focus {
  border-color: #5d87b5;
}

.form-error {
  margin: 0;
  font-size: 12px;
  color: #d66a6a;
}

.batch-tip {
  margin: 0;
  font-size: 12px;
  color: #8496a9;
}

.batch-tip b {
  color: #3f6a99;
}

/* 详情两列栅格 */
.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 20px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.detail-item--full {
  grid-column: 1 / -1;
}

.detail-label {
  font-size: 12px;
  color: #8496a9;
}

.detail-value {
  font-size: 13px;
  color: #2c3e50;
  word-break: break-all;
}

.detail-value.is-no {
  color: #5d87b5;
  font-weight: 500;
  font-family: Consolas, Menlo, monospace;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid #eef3f8;
}

.modal-btn {
  padding: 8px 20px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: 1px solid #5d87b5;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.modal-btn:hover {
  background: #6e94bd;
  border-color: #6e94bd;
}

.modal-btn.is-plain {
  color: #5d87b5;
  background: #fff;
  border-color: #cfdce9;
}

.modal-btn.is-plain:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 弹窗淡入淡出过渡 */
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
