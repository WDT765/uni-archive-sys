<template>
  <!--
    StudentArchiveQuery.vue：学生端 → 档案查询（后端联调版）
    - 顶部筛选：档案名称 / 档案类型 / 学年 / 学院 + 查询 / 重置
    - 表格：档案编号 / 档案名称 / 档案类型 / 所属学年 / 存放位置 / 是否开放借阅 + 操作列
    - 权限过滤：涉密档案（secret=true）、未开放借阅（open=false）的数据对学生不可见
    - 操作列：查看详情（弹窗展示档案简介 / 借阅要求）、提交借阅申请（模拟提示并跳转我的借阅）
    - 仅学生端菜单可见，档案列表来自后端 /archive/public
  -->
  <div class="student-archive-query">
    <div class="table-card">
      <!-- ========== 顶部筛选栏 ========== -->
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
          <label class="filter-label">档案类型</label>
          <select class="filter-select" v-model="queryType" @change="handleSearch">
            <option value="">全部类型</option>
            <option v-for="t in TYPE_LIST" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">学年</label>
          <select class="filter-select" v-model="queryYear" @change="handleSearch">
            <option value="">全部学年</option>
            <option v-for="y in YEAR_LIST" :key="y" :value="y">{{ y }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">学院</label>
          <select class="filter-select" v-model="queryCollege" @change="handleSearch">
            <option value="">全部学院</option>
            <option v-for="c in COLLEGE_LIST" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>
        <div class="filter-actions">
          <button class="search-btn" @click="handleSearch">查询</button>
          <button class="reset-btn" @click="handleReset">重置</button>
        </div>
      </div>

      <!-- ========== 列表头 ========== -->
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">可借阅档案列表</h2>
          <span class="result-tip">共 {{ filteredList.length }} 条</span>
        </div>
        <p class="perm-tip">涉密档案及未开放借阅的档案不在查询结果中展示</p>
      </div>

      <!-- ========== 表格 ========== -->
      <div class="table-wrap">
        <table class="archive-table">
          <thead>
            <tr>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>档案类型</th>
              <th>所属学年</th>
              <th>存放位置</th>
              <th>是否开放借阅</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredList" :key="row.no" class="archive-row">
              <td class="cell-no">{{ row.no }}</td>
              <td class="cell-name" :title="row.name">{{ row.name }}</td>
              <td>
                <span class="type-tag">{{ row.type }}</span>
              </td>
              <td>{{ row.year }}</td>
              <td>{{ row.location }}</td>
              <td>
                <span class="open-tag" :class="row.open ? 'is-open' : 'is-closed'">
                  {{ row.open ? '开放借阅' : '暂不开放' }}
                </span>
              </td>
              <td>
                <button class="op-btn is-view" @click="openDetail(row)">查看详情</button>
                <button
                  class="op-btn is-borrow"
                  :disabled="!row.open || row.secret"
                  @click="handleApplyBorrow(row)"
                >提交借阅申请</button>
              </td>
            </tr>
            <!-- 空数据提示 -->
            <tr v-if="filteredList.length === 0">
              <td colspan="7" class="empty-cell">暂无符合条件的档案</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 档案详情弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="detailVisible" class="modal-mask" @click.self="detailVisible = false">
        <div class="modal-box detail-box">
          <div class="modal-header">
            <h3 class="modal-title">档案详情</h3>
            <button class="modal-close" title="关闭" @click="detailVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <div class="detail-grid" v-if="currentRow">
              <div class="detail-item">
                <span class="detail-label">档案编号</span>
                <span class="detail-value is-no">{{ currentRow.no }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">档案类型</span>
                <span class="detail-value">{{ currentRow.type }}</span>
              </div>
              <div class="detail-item detail-item--full">
                <span class="detail-label">档案名称</span>
                <span class="detail-value">{{ currentRow.name }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">所属学年</span>
                <span class="detail-value">{{ currentRow.year }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">存放位置</span>
                <span class="detail-value">{{ currentRow.location }}</span>
              </div>
              <div class="detail-item detail-item--full">
                <span class="detail-label">档案简介</span>
                <span class="detail-value detail-text">{{ currentRow.intro }}</span>
              </div>
              <div class="detail-item detail-item--full">
                <span class="detail-label">借阅要求</span>
                <span class="detail-value detail-text">{{ currentRow.requirement }}</span>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="detailVisible = false">关闭</button>
            <button class="modal-btn" @click="applyFromDetail">提交借阅申请</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 学生端档案查询页逻辑（后端联调版）
 * - 数据源：GET /archive/public，后端仅返回公开且开放的档案
 * - 筛选：名称模糊，类型 / 学年 / 学院精确（下拉即时过滤，查询按钮使名称输入生效）
 * - 查看详情：弹窗展示档案简介 + 借阅要求；提交借阅：模拟提示并跳转「我的借阅」
 * - 仅学生端菜单可见，后端联调版
 */
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'
import { addLog, LOG_TYPES } from '../store/operLog.js'

const router = useRouter()

/** 操作人信息（演示取 localStorage） */
const opUser = localStorage.getItem('userName') || 'student'
const opRole = 'user'

/* ---------- 常量 ---------- */
const TYPE_LIST = ['教学档案', '行政档案', '科研档案', '人事档案', '财务档案', '基建档案']
const YEAR_LIST = ['2026 学年', '2025 学年', '2024 学年', '2023 学年']
const COLLEGE_LIST = ['文学院', '教务处', '信息学院', '经管学院', '档案馆']

/* ---------- 可查询档案：后端仅返回公开且开放的档案 ---------- */
const visibleArchives = ref([])
const loadList = async () => {
  try {
    const data = await request.get('/archive/public', {
      params: {
        name: appliedName.value,
        type: queryType.value,
        year: queryYear.value ? String(queryYear.value).slice(0, 4) : '',
        college: queryCollege.value
      }
    })
    visibleArchives.value = (data.list || []).map((r) => ({
      ...r,
      year: String(r.year || '').replace(/[^\d]/g, '') + ' 学年',
      secret: r.secretLevel !== '公开',
      requirement: r.requirement || '请按档案管理规定在线申请查阅。'
    }))
  } catch (e) {
    showToast(e.message || '加载档案失败', 'error')
  }
}
onMounted(loadList)

/* ---------- 筛选条件 ---------- */
const queryName = ref('')      // 档案名称输入
const queryType = ref('')      // 档案类型下拉
const queryYear = ref('')      // 学年下拉
const queryCollege = ref('')   // 学院下拉
/** 已生效的名称条件（点查询 / 回车生效） */
const appliedName = ref('')

/** 触发查询 */
const handleSearch = () => {
  appliedName.value = queryName.value
  loadList()
}

/** 重置：清空全部筛选条件 */
const handleReset = () => {
  queryName.value = ''
  queryType.value = ''
  queryYear.value = ''
  queryCollege.value = ''
  appliedName.value = ''
  loadList()
}

/** 后端已完成筛选与权限过滤 */
const filteredList = computed(() => visibleArchives.value)

/* ---------- 查看详情 ---------- */
const detailVisible = ref(false)
/** 当前查看的档案 */
const currentRow = ref(null)

/**
 * 打开详情弹窗
 * @param {Object} row 当前行档案
 */
const openDetail = (row) => {
  currentRow.value = row
  detailVisible.value = true
}

/* ---------- 提交借阅申请（模拟） ---------- */
/**
 * 提交借阅申请：模拟提示后跳转「我的借阅」页面填写申请
 * @param {Object} row 目标档案
 */
const handleApplyBorrow = (row) => {
  if (!row.open || row.secret) {
    showToast('该档案不开放借阅', 'error')
    return
  }
  showToast(`已选择【${row.name}】，请在「我的借阅」中提交申请`, 'success')
  addLog(LOG_TYPES.ADD, `学生选择档案【${row.no}】准备提交借阅申请`, opUser, opRole)
  detailVisible.value = false
  router.push('/student/borrow')
}

/** 详情弹窗内提交借阅 */
const applyFromDetail = () => {
  if (currentRow.value) handleApplyBorrow(currentRow.value)
}
</script>

<style scoped>
.student-archive-query {
  max-width: 1080px;
}

/* ========== 筛选栏 ========== */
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

/* ========== 列表头 ========== */
.list-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.list-header-left {
  display: flex;
  align-items: baseline;
  gap: 10px;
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

/* 权限提示 */
.perm-tip {
  margin: 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.archive-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.archive-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.archive-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.archive-table tr:last-child td {
  border-bottom: none;
}

.archive-row {
  transition: background-color 0.15s;
}

.archive-row:hover {
  background: #f7fafd;
}

/* 档案编号列：主色 */
.cell-no {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

/* 档案名称列：溢出省略 */
.cell-name {
  max-width: 210px;
  overflow: hidden;
  text-overflow: ellipsis;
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

/* 开放借阅标签：绿 / 灰 */
.open-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.open-tag.is-open {
  color: #4d8a6d;
  background: #e8f4ec;
}

.open-tag.is-closed {
  color: #a6b4c4;
  background: #f1f4f8;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
}

/* ========== 操作按钮 ========== */
.op-btn {
  padding: 4px 10px;
  font-size: 12px;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  margin-right: 6px;
}

.op-btn:last-child {
  margin-right: 0;
}

.op-btn.is-view {
  color: #5d87b5;
}

.op-btn.is-view:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.op-btn.is-borrow {
  color: #4d8a6d;
  border-color: #cfe3d7;
}

.op-btn.is-borrow:hover:not(:disabled) {
  color: #fff;
  background: #4d8a6d;
  border-color: #4d8a6d;
}

.op-btn.is-borrow:disabled {
  color: #c9cfd6;
  background: #f7fafd;
  border-color: #e3eaf2;
  cursor: not-allowed;
}

/* ========== 详情弹窗 ========== */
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
  max-height: 88vh;
  overflow-y: auto;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25);
}

.detail-box {
  width: 560px;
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
}

/* 两列栅格 */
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

/* 简介 / 借阅要求：多行文本 */
.detail-value.detail-text {
  padding: 10px 12px;
  line-height: 1.7;
  color: #4a5b70;
  background: #f7fafd;
  border: 1px solid #eef3f8;
  border-radius: 6px;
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
