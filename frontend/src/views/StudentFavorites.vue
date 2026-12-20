<template>
  <!--
    StudentFavorites.vue：学生端 → 我的收藏（后端联调版）
    - 展示当前登录学生在档案查询页收藏的档案（行级过滤，仅本人）
    - 表格：档案编号 / 档案名称 / 类型 / 收藏时间 + 操作列
    - 操作：查看详情（弹窗展示档案简介 / 借阅要求）、取消收藏（二次确认）
    - 仅学生端菜单可见，收藏列表与取消收藏均调用后端接口
  -->
  <div class="student-favorites">
    <div class="table-card">
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">我的收藏</h2>
          <span class="result-tip">共 {{ favoriteList.length }} 条</span>
        </div>
        <p class="perm-tip">仅展示本人收藏的档案</p>
      </div>

      <div class="table-wrap">
        <table class="favorite-table">
          <thead>
            <tr>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>类型</th>
              <th>收藏时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in favoriteList" :key="row.no" class="favorite-row">
              <td class="cell-no">{{ row.no }}</td>
              <td class="cell-name" :title="row.name">{{ row.name }}</td>
              <td>
                <span class="type-tag">{{ row.type }}</span>
              </td>
              <td class="cell-time">{{ row.favoriteTime }}</td>
              <td>
                <button class="op-btn is-view" @click="openDetail(row)">查看详情</button>
                <button class="op-btn is-cancel" @click="handleCancelFavorite(row)">取消收藏</button>
              </td>
            </tr>
            <!-- 空数据提示 -->
            <tr v-if="favoriteList.length === 0">
              <td colspan="5" class="empty-cell">
                暂无收藏档案，<router-link class="empty-link" to="/student/archive-query">去档案查询</router-link>看看吧
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 详情弹窗 ========== -->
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
              <div class="detail-item">
                <span class="detail-label">收藏时间</span>
                <span class="detail-value">{{ currentRow.favoriteTime }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">开放借阅</span>
                <span class="detail-value">{{ currentRow.open ? '是' : '否' }}</span>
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
            <button
              v-if="currentRow && currentRow.open"
              class="modal-btn"
              @click="goBorrow"
            >提交借阅申请</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== 取消收藏二次确认弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="cancelVisible" class="modal-mask" @click.self="cancelVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">取消收藏</h3>
            <button class="modal-close" title="关闭" @click="cancelVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <p class="confirm-text">
              确定取消收藏档案 <b class="is-highlight">{{ cancelTarget && cancelTarget.name }}</b> 吗？
            </p>
            <p class="confirm-sub">取消后可随时在档案查询页重新收藏。</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="cancelVisible = false">取消</button>
            <button class="modal-btn is-danger" @click="handleConfirmCancel">确认取消</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 学生端我的收藏页逻辑（后端联调版）
 * - 数据：GET /favorites 后端接口，按当前登录用户行级过滤，仅本人可见
 * - 详情弹窗：展示档案简介 / 借阅要求等完整信息，可直接跳转我的借阅
 * - 取消收藏：二次确认后从列表移除，写操作日志 + toast
 * - 取消收藏走 DELETE /favorites/{no} 后端接口
 */
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'
import { addLog, LOG_TYPES } from '../store/operLog.js'

const router = useRouter()
const currentUser = localStorage.getItem('userName') || 'student'

/** 我的收藏（后端按学号行级过滤） */
const favoriteList = ref([])
const loadList = async () => {
  try {
    const data = await request.get('/favorites')
    favoriteList.value = (data.list || []).map((r) => ({
      ...r,
      year: r.year || (String(r.createTime || '').slice(0, 4) + ' 学年'),
      intro: r.intro || r.remark || '',
      requirement: r.requirement || '请在线提交申请并注明查阅用途。'
    }))
  } catch (e) {
    showToast(e.message || '加载收藏失败', 'error')
  }
}
onMounted(loadList)

/* ---------- 查看详情 ---------- */
const detailVisible = ref(false)
/** 当前查看的收藏档案 */
const currentRow = ref(null)

/**
 * 打开详情弹窗
 * @param {Object} row 当前行收藏记录
 */
const openDetail = (row) => {
  currentRow.value = row
  detailVisible.value = true
}

/** 详情弹窗内提交借阅 */
const goBorrow = () => {
  detailVisible.value = false
  router.push('/student/borrow')
}

/* ---------- 取消收藏（二次确认） ---------- */
const cancelVisible = ref(false)
/** 待取消收藏的档案 */
const cancelTarget = ref(null)

/**
 * 打开取消收藏确认弹窗
 * @param {Object} row 当前行收藏记录
 */
const handleCancelFavorite = (row) => {
  cancelTarget.value = row
  cancelVisible.value = true
}

/** 确认取消收藏 */
const handleConfirmCancel = async () => {
  if (cancelTarget.value) {
    try {
      await request.delete(`/favorites/${cancelTarget.value.no}`)
      showToast(`已取消收藏【${cancelTarget.value.name}】`, 'success')
      addLog(LOG_TYPES.DELETE, `学生取消收藏档案【${cancelTarget.value.no} / ${cancelTarget.value.name}】`, currentUser, 'user')
      await loadList()
    } catch (e) {
      showToast(e.message || '取消收藏失败', 'error')
    }
  }
  cancelVisible.value = false
  cancelTarget.value = null
}
</script>

<style scoped>
.student-favorites {
  max-width: 1080px;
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

.favorite-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.favorite-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.favorite-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.favorite-table tr:last-child td {
  border-bottom: none;
}

.favorite-row {
  transition: background-color 0.15s;
}

.favorite-row:hover {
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
  max-width: 280px;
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

/* 收藏时间列：弱化灰 */
.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
}

.empty-link {
  color: #5d87b5;
  text-decoration: none;
}

.empty-link:hover {
  text-decoration: underline;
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

.op-btn.is-cancel {
  color: #d66a6a;
  border-color: #f0d3d3;
}

.op-btn.is-cancel:hover {
  color: #fff;
  background: #d66a6a;
  border-color: #d66a6a;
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
  width: 440px;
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
  display: flex;
  flex-direction: column;
  gap: 12px;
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

.detail-value.detail-text {
  padding: 10px 12px;
  line-height: 1.7;
  color: #4a5b70;
  background: #f7fafd;
  border: 1px solid #eef3f8;
  border-radius: 6px;
}

/* 二次确认文案 */
.confirm-text {
  margin: 0;
  font-size: 13px;
  color: #2c3e50;
  line-height: 1.7;
}

.confirm-sub {
  margin: 0;
  font-size: 12px;
  color: #8496a9;
}

.is-highlight {
  color: #3f6a99;
  font-weight: 600;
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

.modal-btn.is-danger {
  background: #d66a6a;
  border-color: #d66a6a;
}

.modal-btn.is-danger:hover {
  background: #e07d7d;
  border-color: #e07d7d;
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
