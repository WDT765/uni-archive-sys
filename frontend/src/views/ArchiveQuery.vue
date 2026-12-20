<template>
  <!--
    ArchiveQuery.vue：档案查询利用 → 档案查询（后端联调版）
    - 顶部搜索区：档案编号 / 档案名称输入框 + 档案分类 / 保管期限 / 密级下拉 + 形成时间范围 + 查询 / 重置
    - 表格：档案编号 / 档案名称 / 档案分类 / 形成时间 / 保管期限 / 密级 / 存放位置 / 操作
    - 操作列：【查看详情】弹窗展示档案完整信息
    - 列表与筛选走 /api/archive；样式与借阅管理页一致
  -->
  <div class="archive-query">
    <!-- ========== 档案列表卡片 ========== -->
    <div class="table-card">
      <!-- 顶部搜索区域 -->
      <div class="filter-bar">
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
          <label class="filter-label">档案分类</label>
          <select class="filter-select" v-model="queryCategory" @change="handleSearch">
            <option value="">全部分类</option>
            <option v-for="c in categoryOptions" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">保管期限</label>
          <select class="filter-select" v-model="queryRetention" @change="handleSearch">
            <option value="">全部期限</option>
            <option v-for="r in retentionOptions" :key="r" :value="r">{{ r }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">密级</label>
          <select class="filter-select" v-model="querySecret" @change="handleSearch">
            <option value="">全部密级</option>
            <option v-for="s in secretOptions" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">形成时间</label>
          <div class="filter-date-range">
            <input class="filter-input" v-model="queryDateStart" type="date" @change="handleSearch" />
            <span class="date-sep">至</span>
            <input class="filter-input" v-model="queryDateEnd" type="date" @change="handleSearch" />
          </div>
        </div>
        <!-- 查询 / 重置按钮 -->
        <div class="filter-actions">
          <button class="search-btn" @click="handleSearch">查询</button>
          <button class="reset-btn" @click="handleReset">重置</button>
        </div>
      </div>

      <!-- 列表标题 + 结果统计 -->
      <div class="list-header">
        <h2 class="table-title">档案查询结果</h2>
        <span class="result-tip">共 {{ filteredList.length }} 条记录</span>
      </div>

      <!-- 表格 -->
      <div class="table-wrap">
        <table class="query-table">
          <thead>
            <tr>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>档案分类</th>
              <th>形成时间</th>
              <th>保管期限</th>
              <th>密级</th>
              <th>存放位置</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredList" :key="row.no" class="query-row">
              <td class="cell-no">{{ row.no }}</td>
              <td class="cell-ellipsis" :title="row.name">{{ row.name }}</td>
              <td>
                <span class="type-tag">{{ row.category }}</span>
              </td>
              <td class="cell-time">{{ row.formTime }}</td>
              <td>{{ row.retention }}</td>
              <td>
                <span class="secret-tag" :class="secretClass(row.secret)">{{ row.secret }}</span>
              </td>
              <td>{{ row.location }}</td>
              <td>
                <button class="op-btn is-view" @click="openDetail(row)">查看详情</button>
              </td>
            </tr>
            <!-- 空数据提示 -->
            <tr v-if="filteredList.length === 0">
              <td colspan="8" class="empty-cell">暂无匹配的档案数据</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 查看详情弹窗（淡入淡出） ========== -->
    <Transition name="modal-fade">
      <div v-if="detailVisible" class="modal-mask" @click.self="detailVisible = false">
        <div class="modal-box detail-box">
          <div class="modal-header">
            <h3 class="modal-title">档案详情</h3>
            <button class="modal-close" title="关闭" @click="detailVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <!-- 详情描述列表 -->
            <div class="detail-grid" v-if="currentRow">
              <div class="detail-item">
                <span class="detail-label">档案编号</span>
                <span class="detail-value is-no">{{ currentRow.no }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">档案名称</span>
                <span class="detail-value">{{ currentRow.name }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">档案分类</span>
                <span class="detail-value">{{ currentRow.category }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">形成时间</span>
                <span class="detail-value">{{ currentRow.formTime }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">保管期限</span>
                <span class="detail-value">{{ currentRow.retention }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">密级</span>
                <span class="detail-value">{{ currentRow.secret }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">存放位置</span>
                <span class="detail-value">{{ currentRow.location }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">责任者</span>
                <span class="detail-value">{{ currentRow.owner }}</span>
              </div>
              <div class="detail-item detail-item--full">
                <span class="detail-label">备注说明</span>
                <span class="detail-value">{{ currentRow.remark || '—' }}</span>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="detailVisible = false">关闭</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 档案查询页逻辑（后端联调版）
 * - 列表：GET /api/archive，编号/名称/分类/密级/形成时间由后端过滤
 * - 保管期限：后端暂未支持该筛选项，前端本地过滤
 * - 查看详情：直接使用后端返回的完整档案信息
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

/* ---------- 下拉选项（与数据库字典一致） ---------- */
const categoryOptions = ['学籍档案', '成绩档案', '奖惩档案', '党团档案', '体检档案']
const retentionOptions = ['永久', '30年', '10年']
const secretOptions = ['公开', '内部', '秘密', '机密']

const archiveList = ref([])

const mapRow = (r) => ({
  no: r.archiveNo,
  name: r.archiveName,
  category: r.archiveType,
  formTime: String(r.createTime || '').slice(0, 10),
  retention: r.retention || '—',
  secret: r.secretLevel,
  location: r.warehouseKey || '—',
  owner: r.owner,
  remark: r.remark,
  status: r.status
})

const loadList = async () => {
  try {
    const params = { page: 1, size: 1000 }
    if (appliedNo.value) params.archiveNo = appliedNo.value
    if (appliedName.value) params.archiveName = appliedName.value
    if (queryCategory.value) params.archiveType = queryCategory.value
    if (querySecret.value) params.secretLevel = querySecret.value
    if (queryDateStart.value) params.dateStart = queryDateStart.value
    if (queryDateEnd.value) params.dateEnd = queryDateEnd.value
    const data = await request.get('/archive', { params })
    archiveList.value = (data.list || []).map(mapRow)
  } catch (e) {
    showToast(e.message || '加载档案失败', 'error')
  }
}
onMounted(loadList)

/* ---------- 搜索条件（查询/回车生效） ---------- */
const queryNo = ref('')
const queryName = ref('')
const queryCategory = ref('')
const queryRetention = ref('')
const querySecret = ref('')
const queryDateStart = ref('')
const queryDateEnd = ref('')

const appliedNo = ref('')
const appliedName = ref('')

const handleSearch = () => {
  appliedNo.value = queryNo.value
  appliedName.value = queryName.value
  loadList()
}

const handleReset = () => {
  queryNo.value = ''
  queryName.value = ''
  queryCategory.value = ''
  queryRetention.value = ''
  querySecret.value = ''
  queryDateStart.value = ''
  queryDateEnd.value = ''
  appliedNo.value = ''
  appliedName.value = ''
  loadList()
}

const secretClass = (secret) => {
  if (secret === '机密' || secret === '秘密') return 'is-high'
  if (secret === '内部') return 'is-mid'
  return 'is-low'
}

const filteredList = computed(() =>
  queryRetention.value
    ? archiveList.value.filter((row) => row.retention === queryRetention.value)
    : archiveList.value
)

/* ---------- 查看详情弹窗 ---------- */
const detailVisible = ref(false)
const currentRow = ref(null)

const openDetail = (row) => {
  currentRow.value = row
  detailVisible.value = true
}
</script>

<style scoped>
.archive-query {
  max-width: 1080px;
}

/* ========== 顶部搜索区域（与借阅管理页同风格） ========== */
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
  width: 170px;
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

/* 日期范围：宽度自适应 */
.filter-date-range {
  display: flex;
  align-items: center;
  gap: 6px;
}

.filter-date-range .filter-input {
  width: 140px;
}

.date-sep {
  font-size: 12px;
  color: #a6b4c4;
}

/* 下拉框（与输入框同风格） */
.filter-select {
  width: 130px;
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

/* ========== 列表头 ========== */
.list-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.list-header .table-title {
  margin: 0;
  font-size: 15px;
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

.query-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

/* 表头：灰色背景 */
.query-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.query-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.query-table tr:last-child td {
  border-bottom: none;
}

/* 行 hover 高亮 */
.query-row {
  transition: background-color 0.15s;
}

.query-row:hover {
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

/* 档案分类标签：浅蓝胶囊 */
.type-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #eaf1f8;
  border-radius: 10px;
  white-space: nowrap;
}

/* 密级标签：低/中/高三档配色 */
.secret-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.secret-tag.is-low {
  color: #4d8a6d;
  background: #e8f4ec;
}

.secret-tag.is-mid {
  color: #4a76a8;
  background: #e7eff8;
}

.secret-tag.is-high {
  color: #d66a6a;
  background: #f9e8e8;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
}

/* ========== 操作按钮：查看详情（主色描边，同借阅管理风格） ========== */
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

/* ========== 详情弹窗（与系统弹窗风格统一） ========== */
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
  width: 520px;
  max-width: 92vw;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25);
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
