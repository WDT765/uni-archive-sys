<template>
  <!--
    BorrowManage.vue：档案查询利用 → 借阅管理（后端联调版）
    - 面包屑由 Layout 顶栏自动展示"首页 / 借阅管理"
    - 搜索区一行排列：档案编号 / 借阅人输入框 + 状态下拉 + 申请时间范围 + 查询 / 重置
    - 表格：档案编号 / 档案名称 / 借阅人 / 借阅用途 / 借阅时长 / 申请时间 / 借出时间 / 操作
    - 操作按钮随状态变化：待审核→通过(绿)+驳回(红)；已借出→确认归还(蓝)+延期(橙)
    - 列表与操作均走 /api/borrow 系列接口
  -->
  <div class="borrow-manage">
    <div class="table-card">
      <!-- ========== 搜索区域（一行排列） ========== -->
      <div class="filter-bar">
        <div class="filter-item">
          <label class="filter-label">档案编号</label>
          <input
            class="filter-input"
            v-model.trim="queryNo"
            type="text"
            placeholder="请输入"
            @keyup.enter="handleSearch"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">借阅人</label>
          <input
            class="filter-input"
            v-model.trim="queryUser"
            type="text"
            placeholder="请输入"
            @keyup.enter="handleSearch"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">状态</label>
          <select class="filter-select" v-model="queryStatus" @change="handleSearch">
            <option value="">请选择</option>
            <option v-for="s in statusOptions" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">申请时间</label>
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

      <!-- ========== 表格 ========== -->
      <div class="table-wrap">
        <table class="borrow-table">
          <thead>
            <tr>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>借阅人</th>
              <th>借阅用途</th>
              <th>借阅时长</th>
              <th>申请时间</th>
              <th>借出时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in pageList" :key="row.no" class="borrow-row">
              <td class="cell-no">{{ row.no }}</td>
              <td>《{{ row.name }}》</td>
              <td>{{ row.user }}</td>
              <td>{{ row.purpose }}</td>
              <td>{{ row.duration }}</td>
              <td class="cell-time">{{ row.applyTime }}</td>
              <td class="cell-time">{{ row.lendTime || '—' }}</td>
              <td>
                <!-- 待审核：通过（绿）+ 驳回（红） -->
                <template v-if="row.status === '待审核'">
                  <button class="op-btn is-pass" @click="handlePass(row)">通过</button>
                  <button class="op-btn is-reject" @click="handleReject(row)">驳回</button>
                </template>
                <!-- 已借出：确认归还（蓝）+ 延期（橙） -->
                <template v-else-if="row.status === '已借出'">
                  <button class="op-btn is-return" @click="handleReturn(row)">确认归还</button>
                  <button class="op-btn is-delay" @click="handleDelay(row)">延期</button>
                </template>
                <!-- 已催还：催还（红） -->
                <template v-else-if="row.status === '已催还'">
                  <button class="op-btn is-urge" @click="handleUrge(row)">催还</button>
                </template>
                <!-- 已归还 / 已驳回：无操作按钮，仅状态提示 -->
                <span v-else class="done-tip">已处理</span>
              </td>
            </tr>
            <!-- 空数据提示 -->
            <tr v-if="pageList.length === 0">
              <td colspan="8" class="empty-cell">暂无匹配的借阅记录</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- ========== 底部分页 ========== -->
      <div class="pager">
        <span class="pager-total">共 {{ total }} 条记录</span>
        <div class="pager-btns">
          <button class="pager-btn" :disabled="page === 1" @click="goPage(page - 1)">上一页</button>
          <button
            v-for="p in totalPages"
            :key="p"
            class="pager-btn"
            :class="{ 'is-current': p === page }"
            @click="goPage(p)"
          >{{ p }}</button>
          <button class="pager-btn" :disabled="page === totalPages" @click="goPage(page + 1)">下一页</button>
        </div>
        <span class="pager-info">{{ page }} 页 / 共 {{ totalPages }} 页</span>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 借阅管理页逻辑（后端联调版）
 * - 列表：GET /api/borrow（admin 全量）
 * - 审批/驳回/归还：POST /api/borrow/:no/review
 * - 延期/催还：POST /api/borrow/:no/delay、/api/borrow/:no/urge
 * - 查询条件在本地过滤，保持原页面交互
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const PAGE_SIZE = 9
const statusOptions = ['待审核', '已借出', '已归还', '已驳回']

const borrowList = ref([])

const displayStatus = (status) =>
  ({ 待审批: '待审核', 通过: '已借出', 驳回: '已驳回', 已归还: '已归还' }[status] || status)

const loadList = async () => {
  try {
    const data = await request.get('/borrow')
    borrowList.value = (data.list || []).map((r) => ({
      no: r.no,
      name: r.archiveName,
      user: r.applicantName || r.applicant,
      purpose: r.purpose || r.reason || '—',
      duration: r.dueTime ? `${String(r.dueTime).slice(0, 10)} 前` : '—',
      applyTime: r.applyTime,
      lendTime: r.approveTime ? String(r.approveTime).slice(0, 16) : '',
      status: displayStatus(r.status),
      rawStatus: r.status,
      studentNo: r.studentNo
    }))
  } catch (e) {
    showToast(e.message || '加载借阅列表失败', 'error')
  }
}
onMounted(loadList)

/* ---------- 搜索条件 ---------- */
const queryNo = ref('')
const queryUser = ref('')
const queryStatus = ref('')
const queryDateStart = ref('')
const queryDateEnd = ref('')
const appliedNo = ref('')
const appliedUser = ref('')

const handleSearch = () => {
  appliedNo.value = queryNo.value
  appliedUser.value = queryUser.value
  page.value = 1
}

const handleReset = () => {
  queryNo.value = ''
  queryUser.value = ''
  queryStatus.value = ''
  queryDateStart.value = ''
  queryDateEnd.value = ''
  appliedNo.value = ''
  appliedUser.value = ''
  page.value = 1
}

const filteredList = computed(() =>
  borrowList.value.filter((row) => {
    if (appliedNo.value && !row.no.includes(appliedNo.value) && !row.name.includes(appliedNo.value)) return false
    if (appliedUser.value && !row.user.includes(appliedUser.value)) return false
    if (queryStatus.value && row.status !== queryStatus.value) return false
    const day = String(row.applyTime || '').slice(0, 10)
    if (queryDateStart.value && day < queryDateStart.value) return false
    if (queryDateEnd.value && day > queryDateEnd.value) return false
    return true
  })
)

/* ---------- 分页 ---------- */
const page = ref(1)
const total = computed(() => filteredList.value.length)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const pageList = computed(() =>
  filteredList.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE)
)

const goPage = (p) => {
  if (p < 1 || p > totalPages.value || p === page.value) return
  page.value = p
}

const review = async (row, action, successText, extra = {}) => {
  try {
    await request.post(`/borrow/${row.no}/review`, { action, ...extra })
    showToast(successText, 'success')
    await loadList()
  } catch (e) {
    showToast(e.message || '操作失败', 'error')
  }
}

const handlePass = (row) =>
  review(row, 'approve', `已通过【${row.user}】对《${row.name}》的借阅申请`)

const handleReject = (row) =>
  review(row, 'reject', `已驳回【${row.user}】对《${row.name}》的借阅申请`, { remark: '管理员驳回' })

const handleReturn = (row) =>
  review(row, 'returned', `《${row.name}》已确认归还`)

const handleDelay = async (row) => {
  try {
    const data = await request.post(`/borrow/${row.no}/delay`, { days: 7 })
    showToast(`《${row.name}》借阅已延期 ${data.days} 天`, 'success')
    await loadList()
  } catch (e) {
    showToast(e.message || '延期失败', 'error')
  }
}

const handleUrge = async (row) => {
  try {
    await request.post(`/borrow/${row.no}/urge`)
    showToast(`已向【${row.user}】发送《${row.name}》的催还通知`, 'success')
  } catch (e) {
    showToast(e.message || '催还失败', 'error')
  }
}
</script>

<style scoped>
.borrow-manage {
  max-width: 1080px;
}

/* ========== 搜索区域（一行排列，与档案查询页同风格） ========== */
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

/* 状态下拉 */
.filter-select {
  width: 140px;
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

/* 蓝色查询按钮 */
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

/* 重置按钮：白底描边 */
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

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.borrow-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

/* 表头：灰色背景 */
.borrow-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.borrow-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.borrow-table tr:last-child td {
  border-bottom: none;
}

/* 行 hover 高亮 */
.borrow-row {
  transition: background-color 0.15s;
}

.borrow-row:hover {
  background: #f7fafd;
}

/* 档案编号列：主色 */
.cell-no {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

/* 时间列：弱化灰 */
.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

/* 已处理行的占位提示 */
.done-tip {
  font-size: 12px;
  color: #a6b4c4;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
}

/* ========== 操作按钮（按状态区分颜色） ========== */
.op-btn {
  padding: 4px 12px;
  margin-right: 6px;
  font-size: 12px;
  color: #fff;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s;
  white-space: nowrap;
}

/* 通过：绿色 */
.op-btn.is-pass {
  background: #6da287;
}

.op-btn.is-pass:hover {
  background: #7fb298;
}

/* 驳回：红色 */
.op-btn.is-reject {
  background: #d66a6a;
}

.op-btn.is-reject:hover {
  background: #e07d7d;
}

/* 确认归还：蓝色 */
.op-btn.is-return {
  background: #5d87b5;
}

.op-btn.is-return:hover {
  background: #6e94bd;
}

/* 延期：橙色 */
.op-btn.is-delay {
  background: #c99a4b;
}

.op-btn.is-delay:hover {
  background: #d4a95c;
}

/* 催还：红色 */
.op-btn.is-urge {
  background: #d66a6a;
}

.op-btn.is-urge:hover {
  background: #e07d7d;
}

/* ========== 底部分页（与系统分页同风格） ========== */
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
</style>
