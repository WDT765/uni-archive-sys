<template>
  <!--
    Log.vue：操作日志页面（仅 admin）
    - 数据来源：后端 operation_log 表，GET /api/operation-logs
    - 表格字段：操作时间、操作人、操作角色、操作类型、操作内容、IP
    - 筛选：操作时间范围（起止日期）+ 操作人（模糊匹配），可组合
    - 分页：每页 10 条；筛选/切页带 loading
    - 日志只读：仅展示，无编辑/删除按钮
    - 面包屑由 Layout 顶栏自动展示"首页 / 操作日志"
    - 仅 admin 可见（菜单与路由均已控制）
  -->
  <div class="log-page">
    <!-- 页面 loading -->
    <div v-if="pageLoading" class="page-loading">
      <span class="page-loading-spinner"></span>
      <span class="page-loading-text">加载中…</span>
    </div>

    <template v-else>
      <!-- ========== 工具栏：时间范围 + 操作人筛选 ========== -->
      <div class="table-card toolbar-card">
        <div class="toolbar">
          <!-- 操作时间范围：起始日期 -->
          <label class="filter-label">时间范围</label>
          <input class="filter-input" type="date" v-model="filterStart" @change="handleFilter" />
          <span class="filter-sep">至</span>
          <!-- 操作时间范围：截止日期 -->
          <input class="filter-input" type="date" v-model="filterEnd" @change="handleFilter" />
          <!-- 操作人：模糊搜索 -->
          <input
            class="filter-input user-input"
            type="text"
            v-model.trim="filterUser"
            placeholder="操作人"
            @keyup.enter="handleFilter"
          />
          <button class="filter-btn" @click="handleFilter">筛选</button>
          <!-- 重置：清空筛选条件 -->
          <button class="filter-btn is-plain" @click="handleReset">重置</button>
        </div>
      </div>

      <!-- ========== 日志表格 ========== -->
      <div class="table-card">
        <div class="table-header">
          <h2 class="table-title">操作日志</h2>
          <span class="table-tip">共 {{ total }} 条日志，第 {{ page }} / {{ totalPages }} 页（只读）</span>
        </div>

        <!-- 表格（筛选/切页时展示 loading 遮罩） -->
        <div class="table-wrap" style="position: relative">
          <div v-if="tableLoading" class="table-loading">
            <span class="page-loading-spinner"></span>
            <span class="page-loading-text">加载中…</span>
          </div>

          <table class="log-table">
            <thead>
              <tr>
                <th>操作时间</th>
                <th>操作人</th>
                <th>操作角色</th>
                <th>操作类型</th>
                <th>操作内容</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(log, idx) in pageList" :key="log.time + '-' + idx">
                <td>{{ log.time }}</td>
                <td>{{ log.user }}</td>
                <td>
                  <!-- 角色标签：admin 蓝 / user 灰 -->
                  <span class="role-tag" :class="log.role === 'admin' ? 'is-admin' : 'is-user'">
                    {{ log.role === 'admin' ? '管理员' : '普通用户' }}
                  </span>
                </td>
                <td>
                  <!-- 操作类型标签 -->
                  <span class="type-tag">{{ log.type }}</span>
                </td>
                <!-- 长文字省略：悬浮展示完整内容 -->
                <td class="cell-ellipsis" :title="log.content">{{ log.content }}</td>
                <td>{{ log.ip }}</td>
              </tr>
              <!-- 空数据提示 -->
              <tr v-if="pageList.length === 0">
                <!-- 空数据：友好提示 + 图标 -->
                <td colspan="6" class="empty-cell">
                  <div class="empty-state">
                    <svg class="empty-icon" viewBox="0 0 24 24" width="34" height="34"><path d="M6 3h9l4 4v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="#e3eaf2"/><rect x="8" y="11" width="8" height="2" rx="1" fill="#cfdce9"/><rect x="8" y="15" width="8" height="2" rx="1" fill="#cfdce9"/></svg>
                    <p class="empty-text">暂无匹配的操作日志</p>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- 分页条 -->
        <div class="pager">
          <button class="pager-btn" :disabled="page === 1" @click="goPage(page - 1)">上一页</button>
          <span
            v-for="p in totalPages"
            :key="p"
            class="pager-num"
            :class="{ 'is-active': p === page }"
            @click="goPage(p)"
          >{{ p }}</span>
          <button class="pager-btn" :disabled="page === totalPages" @click="goPage(page + 1)">下一页</button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
/**
 * 操作日志页逻辑（仅 admin，只读）
 * - 数据：GET /api/operation-logs，支持时间范围与操作人筛选
 * - 分页：每页 10 条；筛选与切页展示短暂 loading
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const logList = ref([])
const pageLoading = ref(true)
const tableLoading = ref(false)

const filterStart = ref('')
const filterEnd = ref('')
const filterUser = ref('')

const loadList = async () => {
  tableLoading.value = true
  try {
    const params = { page: 1, size: 1000 }
    if (filterStart.value) params.start = filterStart.value
    if (filterEnd.value) params.end = filterEnd.value
    if (filterUser.value) params.user = filterUser.value
    const data = await request.get('/operation-logs', { params })
    logList.value = data.list || []
  } catch (e) {
    showToast(e.message || '加载操作日志失败', 'error')
  } finally {
    tableLoading.value = false
    pageLoading.value = false
  }
}
onMounted(loadList)

const handleFilter = () => {
  page.value = 1
  loadList()
}

const handleReset = () => {
  filterStart.value = ''
  filterEnd.value = ''
  filterUser.value = ''
  page.value = 1
  loadList()
}

const filteredList = computed(() => logList.value)

/* ---------- 分页 ---------- */
const PAGE_SIZE = 10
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
</script>

<style scoped>
.log-page {
  position: relative;
}

/* ========== 页面 loading ========== */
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

/* ========== 卡片 ========== */
.table-card {
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
  margin-bottom: 16px;
}

/* ========== 工具栏 ========== */
.toolbar-card {
  padding: 16px 20px;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.filter-label {
  font-size: 13px;
  color: #4a5b70;
}

.filter-input {
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

.filter-input:focus {
  border-color: #6e94bd;
}

.user-input {
  width: 140px;
}

.filter-sep {
  font-size: 13px;
  color: #8496a9;
}

/* 筛选/重置按钮 */
.filter-btn {
  padding: 8px 18px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.filter-btn:hover {
  background: #6e94bd;
}

.filter-btn.is-plain {
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
}

.filter-btn.is-plain:hover {
  background: #eef3f8;
}

/* ========== 表头区 ========== */
.table-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 24px 12px;
}

.table-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #2b4a6f;
}

.table-tip {
  font-size: 12px;
  color: #a6b4c4;
}

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
}

.log-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  min-width: 760px;
}

.log-table th {
  text-align: left;
  padding: 10px 12px;
  color: #8496a9;
  font-weight: 500;
  white-space: nowrap;
  border-bottom: 1px solid #e3eaf2;
}

.log-table td {
  padding: 11px 12px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
  white-space: nowrap;
}

.log-table tr:last-child td {
  border-bottom: none;
}

/* 操作内容列允许换行展示完整描述 */
.content-cell {
  white-space: normal !important;
  word-break: break-all;
}

/* 空数据提示 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 40px 0 !important;
}

/* ========== 角色标签 ========== */
.role-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 12px;
  color: #fff;
}

.role-tag.is-admin {
  background: #5d87b5; /* 管理员：低饱和蓝 */
}

.role-tag.is-user {
  background: #8a9bb0; /* 普通用户：蓝灰 */
}

/* ========== 操作类型标签 ========== */
.type-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 12px;
  color: #4a5b70;
  background: #eef3f8;
}

/* ========== 表格 loading 遮罩 ========== */
.table-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: rgba(255, 255, 255, 0.75);
  z-index: 5;
  min-height: 120px;
}

/* ========== 分页 ========== */
.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 16px;
}

.pager-btn {
  padding: 6px 14px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.pager-btn:hover:not(:disabled) {
  background: #eef3f8;
}

.pager-btn:disabled {
  color: #c0ccdb;
  cursor: not-allowed;
}

.pager-num {
  min-width: 28px;
  padding: 5px 0;
  text-align: center;
  font-size: 12px;
  color: #5a6b80;
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
}

.pager-num.is-active {
  color: #fff;
  background: #5d87b5;
}
</style>
