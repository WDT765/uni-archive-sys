<template>
  <!--
    RecycleBin.vue：档案回收站（仅 admin）
    - 数据来源：@/store/recycleBin 共享回收站存储（ArchiveList 删除的档案移入此处）
    - 表格字段：档案编号、档案名称、档案类型、所属学生、删除人、删除时间
    - 操作：还原（确认后回到正式列表，提示【还原成功】）、
            彻底删除（二次确认后永久清除，提示【彻底删除成功】）
    - 批量：勾选后支持批量还原、批量彻底删除
    - 分页：每页 10 条；还原/删除/切页均带 loading
    - 面包屑由 Layout 顶栏自动展示"首页 / 回收站"
    - 仅 admin 可见（菜单与路由均已控制），user 无法进入本页
  -->
  <div class="recycle-bin">
    <!-- 页面 loading -->
    <div v-if="pageLoading" class="page-loading">
      <span class="page-loading-spinner"></span>
      <span class="page-loading-text">加载中…</span>
    </div>

    <template v-else>
      <!-- ========== 工具栏：批量操作 ========== -->
      <div class="table-card toolbar-card">
        <div class="toolbar">
          <span class="toolbar-tip">
            共 {{ total }} 条回收档案，当前第 {{ page }} / {{ totalPages }} 页
            {{ selectedNos.length ? '，已选中 ' + selectedNos.length + ' 条' : '' }}
          </span>
          <div class="toolbar-right">
            <!-- 批量还原：勾选后可用 -->
            <button
              class="batch-btn is-restore"
              :disabled="selectedNos.length === 0"
              @click="handleBatchRestore"
            >
              批量还原
            </button>
            <!-- 批量彻底删除：勾选后可用 -->
            <button
              class="batch-btn is-purge"
              :disabled="selectedNos.length === 0"
              @click="handleBatchPurge"
            >
              批量彻底删除
            </button>
          </div>
        </div>
      </div>

      <!-- ========== 回收站表格 ========== -->
      <div class="table-card">
        <!-- 表格（还原/删除/切页时展示 loading 遮罩） -->
        <div class="table-wrap" style="position: relative">
          <div v-if="tableLoading" class="table-loading">
            <span class="page-loading-spinner"></span>
            <span class="page-loading-text">处理中…</span>
          </div>

          <table class="recycle-table">
            <thead>
              <tr>
                <!-- 全选列 -->
                <th class="col-check">
                  <input
                    type="checkbox"
                    class="row-check"
                    :checked="isPageAllSelected"
                    @change="togglePageSelect"
                  />
                </th>
                <th>档案编号</th>
                <th>档案名称</th>
                <th>档案类型</th>
                <th>所属学生</th>
                <th>删除人</th>
                <th>删除时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in pageList" :key="row.archiveNo">
                <td>
                  <input type="checkbox" class="row-check" :value="row.archiveNo" v-model="selectedNos" />
                </td>
                <td>{{ row.archiveNo }}</td>
                <!-- 长文字省略：悬浮展示完整名称 -->
                <td class="cell-ellipsis" :title="row.archiveName">{{ row.archiveName }}</td>
                <td>{{ row.archiveType }}</td>
                <td>{{ row.owner }}</td>
                <td>{{ row.deletedBy }}</td>
                <td>{{ row.deletedAt }}</td>
                <!-- 操作：还原 / 彻底删除 -->
                <td>
                  <button class="op-btn is-restore" @click="handleRestore(row)">还原</button>
                  <button class="op-btn is-purge" @click="handlePurge(row)">彻底删除</button>
                </td>
              </tr>
              <!-- 空数据提示 -->
              <tr v-if="pageList.length === 0">
                <!-- 空数据：友好提示 + 图标 -->
                <td colspan="8" class="empty-cell">
                  <div class="empty-state">
                    <svg class="empty-icon" viewBox="0 0 24 24" width="34" height="34"><path d="M5 7h14l-1 13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 7z" fill="#e3eaf2"/><path d="M9 4h6a1 1 0 0 1 1 1v1h4v2H4V6h4V5a1 1 0 0 1 1-1z" fill="#cfdce9"/></svg>
                    <p class="empty-text">回收站为空，暂无已删除的档案</p>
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

    <!-- ========== 二次确认弹窗（还原 / 彻底删除共用，淡入淡出过渡） ========== -->
    <Transition name="modal-fade">
    <div v-if="confirmVisible" class="modal-mask" @click.self="cancelConfirm">
      <div class="modal-box confirm-box">
        <div class="modal-header">
          <h3 class="modal-title">操作确认</h3>
          <button class="modal-close" title="关闭" @click="cancelConfirm">✕</button>
        </div>
        <div class="modal-body">
          <p class="confirm-text">{{ confirmText }}</p>
        </div>
        <div class="modal-footer">
          <button class="modal-btn is-plain" @click="cancelConfirm">取消</button>
          <button class="modal-btn" :class="{ 'is-danger': isPurgeConfirm }" @click="doConfirm">
            {{ isPurgeConfirm ? '确定删除' : '确定还原' }}
          </button>
        </div>
      </div>
    </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 回收站页逻辑（仅 admin）
 * - 数据：读取 @/store/recycleBin 共享回收站（ArchiveList 删除时移入）
 * - 还原：从回收站移除并放回正式档案列表（ArchiveList 直接读取运行时列表，
 *   本页通过事件总线式的共享 store 将还原数据回填）——详见 store 内注释
 * - 彻底删除：从回收站永久清除，不留数据
 * - 分页每页 10 条；操作与切页均展示短暂 loading
 */
import { ref, computed, onMounted, watch } from 'vue'
import request from '../utils/request.js'
import { addLog, LOG_TYPES } from '../store/operLog.js'
import { showToast } from '../utils/message.js'

/* ---------- 回收站数据（后端接口提供） ---------- */
const recycleList = ref([])

/* ---------- 页面 loading ---------- */
const pageLoading = ref(true)
onMounted(async () => {
  await loadList()
  pageLoading.value = false
})

/** 从后端加载回收站列表 */
const loadList = async () => {
  tableLoading.value = true
  try {
    const data = await request.get('/recycle-bin', { params: { page: page.value, size: PAGE_SIZE } })
    recycleList.value = data.list || []
    total.value = data.total || 0
  } catch (e) {
    showToast(e.message || '加载回收站失败', 'error')
  } finally {
    tableLoading.value = false
  }
}

/* ---------- 分页 ---------- */
const PAGE_SIZE = 10
const page = ref(1)
const total = ref(0)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const pageList = computed(() => recycleList.value)

/* ---------- 表格 loading（操作/切页时） ---------- */
const tableLoading = ref(false)
let loadingTimer = null
const showTableLoading = () => {
  tableLoading.value = true
  clearTimeout(loadingTimer)
  loadingTimer = setTimeout(() => {
    tableLoading.value = false
  }, 300)
}

/** 切换页码（保留勾选） */
const goPage = (p) => {
  if (p < 1 || p > totalPages.value || p === page.value) return
  page.value = p
  loadList()
}

/* ---------- 批量勾选 ---------- */
const selectedNos = ref([])
// 当前页是否全部选中
const isPageAllSelected = computed(
  () => pageList.value.length > 0 && pageList.value.every((r) => selectedNos.value.includes(r.archiveNo))
)
/** 全选 / 取消全选当前页 */
const togglePageSelect = () => {
  if (isPageAllSelected.value) {
    selectedNos.value = selectedNos.value.filter(
      (no) => !pageList.value.some((r) => r.archiveNo === no)
    )
  } else {
    const set = new Set(selectedNos.value)
    pageList.value.forEach((r) => set.add(r.archiveNo))
    selectedNos.value = [...set]
  }
}
// 分页变化后清理已不在回收站的勾选编号
watch(total, () => {
  const existNos = new Set(recycleList.value.map((r) => r.archiveNo))
  selectedNos.value = selectedNos.value.filter((no) => existNos.has(no))
})

/* ---------- 二次确认弹窗 ---------- */
const confirmVisible = ref(false)
const confirmText = ref('')
const isPurgeConfirm = ref(false) // true=彻底删除（红色按钮），false=还原
let confirmCallback = null

/** 打开确认框 */
const openConfirm = (text, purge, cb) => {
  confirmText.value = text
  isPurgeConfirm.value = purge
  confirmCallback = cb
  confirmVisible.value = true
}

/** 取消 */
const cancelConfirm = () => {
  confirmVisible.value = false
  confirmText.value = ''
  confirmCallback = null
}

/** 确认执行 */
const doConfirm = () => {
  if (confirmCallback) confirmCallback()
  confirmVisible.value = false
  confirmText.value = ''
  confirmCallback = null
}

/* ---------- 单条还原 ---------- */
/**
 * 还原：确认后档案回到正式档案列表，从回收站移除，提示【还原成功】
 */
const handleRestore = (row) => {
  openConfirm(`确定要还原档案【${row.archiveName}】吗？`, false, async () => {
    try {
      await request.post(`/recycle-bin/${row.archiveNo}/restore`)
      showToast('还原成功', 'success')
      addLog(LOG_TYPES.RESTORE, `从回收站还原档案【${row.archiveName}】（编号：${row.archiveNo}）`)
      await loadList()
    } catch (e) {
      showToast(e.message || '还原失败', 'error')
    }
  })
}

/* ---------- 单条彻底删除 ---------- */
/**
 * 彻底删除：二次确认后永久清除这条数据，提示【彻底删除成功】
 */
const handlePurge = (row) => {
  openConfirm(`确定要彻底删除档案【${row.archiveName}】吗？此操作不可恢复！`, true, async () => {
    try {
      await request.delete(`/recycle-bin/${row.archiveNo}`)
      showToast('彻底删除成功', 'success')
      addLog(LOG_TYPES.PURGE, `从回收站彻底删除档案【${row.archiveName}】（编号：${row.archiveNo}）`)
      await loadList()
    } catch (e) {
      showToast(e.message || '彻底删除失败', 'error')
    }
  })
}

/* ---------- 批量还原 ---------- */
/**
 * 批量还原：确认后所有勾选档案回到正式列表，提示【批量还原成功】
 */
const handleBatchRestore = () => {
  if (selectedNos.value.length === 0) return
  const count = selectedNos.value.length
  const nos = [...selectedNos.value]
  openConfirm(`确定要还原选中的 ${count} 条档案吗？`, false, async () => {
    try {
      await request.post('/recycle-bin/restore-batch', { nos })
      selectedNos.value = []
      showToast('批量还原成功', 'success')
      addLog(LOG_TYPES.BATCH, `批量还原 ${count} 条档案，已放回档案列表`)
      await loadList()
    } catch (e) {
      showToast(e.message || '批量还原失败', 'error')
    }
  })
}

/* ---------- 批量彻底删除 ---------- */
/**
 * 批量彻底删除：二次确认后永久清除所有勾选档案，提示【批量彻底删除成功】
 */
const handleBatchPurge = () => {
  if (selectedNos.value.length === 0) return
  const count = selectedNos.value.length
  const nos = [...selectedNos.value]
  openConfirm(`确定要彻底删除选中的 ${count} 条档案吗？此操作不可恢复！`, true, async () => {
    try {
      await request.post('/recycle-bin/purge-batch', { nos })
      selectedNos.value = []
      showToast('批量彻底删除成功', 'success')
      addLog(LOG_TYPES.BATCH, `批量彻底删除 ${count} 条档案`)
      await loadList()
    } catch (e) {
      showToast(e.message || '批量删除失败', 'error')
    }
  })
}
</script>

<style scoped>
.recycle-bin {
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
  gap: 12px;
  flex-wrap: wrap;
}

.toolbar-tip {
  font-size: 13px;
  color: #6e94bd;
}

.toolbar-right {
  display: flex;
  gap: 10px;
  margin-left: auto;
}

/* 批量按钮通用样式 */
.batch-btn {
  padding: 9px 18px;
  font-size: 13px;
  color: #fff;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: opacity 0.2s;
}

.batch-btn:disabled {
  background: #c9cfd6;
  cursor: not-allowed;
}

.batch-btn.is-restore {
  background: #5d87b5; /* 批量还原：低饱和蓝 */
}

.batch-btn.is-purge {
  background: #d66a6a; /* 批量彻底删除：低饱和红 */
}

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
}

.recycle-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  min-width: 760px;
}

.recycle-table th {
  text-align: left;
  padding: 10px 12px;
  color: #8496a9;
  font-weight: 500;
  white-space: nowrap;
  border-bottom: 1px solid #e3eaf2;
}

.recycle-table td {
  padding: 11px 12px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
  white-space: nowrap;
}

.recycle-table tr:last-child td {
  border-bottom: none;
}

/* 勾选列 */
.col-check {
  width: 40px;
}

.row-check {
  accent-color: #6e94bd;
  cursor: pointer;
}

/* 空数据提示 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 40px 0 !important;
}

/* ========== 操作按钮 ========== */
.op-btn {
  padding: 4px 12px;
  margin-right: 6px;
  font-size: 12px;
  border: none;
  border-radius: 4px;
  color: #fff;
  cursor: pointer;
  transition: opacity 0.2s;
}

.op-btn:last-child {
  margin-right: 0;
}

.op-btn:hover {
  opacity: 0.85;
}

.op-btn.is-restore {
  background: #5d87b5; /* 还原：低饱和蓝 */
}

.op-btn.is-purge {
  background: #d66a6a; /* 彻底删除：低饱和红 */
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

/* ========== 二次确认弹窗 ========== */
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(43, 74, 111, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.modal-box {
  width: 420px;
  max-width: calc(100vw - 40px);
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 8px 30px rgba(43, 74, 111, 0.25);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 22px;
  border-bottom: 1px solid #eef3f8;
}

.modal-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.modal-close {
  padding: 2px 8px;
  font-size: 14px;
  color: #8496a9;
  background: transparent;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: color 0.2s, background-color 0.2s;
}

.modal-close:hover {
  color: #d66a6a;
  background: #f7ecec;
}

.modal-body {
  padding: 14px 22px;
}

.confirm-text {
  margin: 4px 0;
  font-size: 14px;
  color: #2c3e50;
  line-height: 1.8;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 22px 18px;
}

.modal-btn {
  padding: 7px 22px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.modal-btn:hover {
  background: #6e94bd;
}

.modal-btn.is-plain {
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
}

.modal-btn.is-plain:hover {
  background: #eef3f8;
}

.modal-btn.is-danger {
  background: #d66a6a;
}

.modal-btn.is-danger:hover {
  background: #e07d7d;
}
</style>
