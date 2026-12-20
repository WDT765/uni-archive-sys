<template>
  <!--
    StudentAlerts.vue：学生端 → 消息预警（后端联调版）
    - 消息分类标签：全部 / 审批通知 / 到期提醒 / 逾期预警 / 系统公告
    - 列表：消息标题 / 消息内容 / 发送时间 / 已读状态 + 操作（标记已读）
    - 只展示当前登录学生相关的消息（行级过滤），后端数据涵盖已读/未读
    - 仅学生端菜单可见，消息读写均调用后端接口
  -->
  <div class="student-alerts">
    <div class="table-card">
      <!-- ========== 消息分类标签 ========== -->
      <div class="tab-bar">
        <button
          v-for="t in TABS"
          :key="t.value"
          class="tab-btn"
          :class="{ 'is-active': activeTab === t.value }"
          @click="switchTab(t.value)"
        >
          {{ t.label }}
          <span v-if="t.value !== 'all' && unreadCount(t.value)" class="tab-badge">
            {{ unreadCount(t.value) }}
          </span>
        </button>
      </div>

      <!-- ========== 列表头 ========== -->
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">消息中心</h2>
          <span class="result-tip">共 {{ filteredList.length }} 条，未读 {{ unreadTotal }} 条</span>
        </div>
        <div class="header-actions">
          <button class="header-btn" :disabled="unreadTotal === 0" @click="handleReadAll">一键全部已读</button>
          <p class="perm-tip">仅展示与本人相关的消息</p>
        </div>
      </div>

      <!-- ========== 消息表格 ========== -->
      <div class="table-wrap">
        <table class="alert-table">
          <thead>
            <tr>
              <th>消息标题</th>
              <th>消息内容</th>
              <th>发送时间</th>
              <th>已读状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in filteredList"
              :key="row.id"
              class="alert-row"
              :class="{ 'is-unread': !row.read }"
            >
              <td class="cell-title">
                <span v-if="!row.read" class="unread-dot"></span>
                <span class="category-tag" :class="categoryClass(row.category)">{{ categoryText(row.category) }}</span>
                <span v-if="row.important" class="important-tag">重要</span>
                {{ row.title }}
              </td>
              <td class="cell-content" :title="row.content">{{ row.content }}</td>
              <td class="cell-time">{{ row.time }}</td>
              <td>
                <span class="read-tag" :class="row.read ? 'is-read' : 'is-unread'">
                  {{ row.read ? '已读' : '未读' }}
                </span>
              </td>
              <td>
                <button
                  v-if="!row.read"
                  class="op-btn is-mark"
                  @click="handleMarkRead(row)"
                >标记已读</button>
                <button
                  v-else
                  class="op-btn is-unread-btn"
                  @click="handleMarkUnread(row)"
                >标记未读</button>
              </td>
            </tr>
            <!-- 空数据 -->
            <tr v-if="filteredList.length === 0">
              <td colspan="5" class="empty-cell">暂无此类消息</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 新增：重要消息弹窗提醒 -->
    <Transition name="modal-fade">
      <div v-if="importantVisible && importantMessage" class="modal-mask" @click.self="importantVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">重要消息提醒</h3>
            <button class="modal-close" title="关闭" @click="importantVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <p class="important-title">{{ importantMessage.title }}</p>
            <p class="important-content">{{ importantMessage.content }}</p>
            <p class="important-time">{{ importantMessage.time }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="importantVisible = false">稍后处理</button>
            <button class="modal-btn" @click="markImportantRead">标记已读</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 学生端消息中心逻辑（后端联调版）
 * - 消息分类：审核反馈 / 申请批复 / 公告通知 + 原有到期提醒 / 逾期预警（含「全部」）
 * - 数据来源：GET /messages 后端接口
 * - 行级权限：只展示当前登录学生本人的消息（owner + studentNo 过滤）
 * - 标记已读：点击后更新状态并写操作日志 + toast；标签角标实时联动
 * - 标记已读/未读/全部已读均走后端接口
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'
import { addLog, LOG_TYPES } from '../store/operLog.js'
import { getMessageEnabled } from '../store/studentProfileExtras'

/** 日志使用的账号 */
const currentUser = localStorage.getItem('userName') || 'student'

/* ---------- 消息分类常量 ---------- */
const TABS = [
  { label: '全部', value: 'all' },
  { label: '审核通知', value: 'feedback' },
  { label: '申请反馈', value: 'approval' },
  { label: '系统公告', value: 'notice' },
  { label: '待办提醒', value: 'todo' },
  { label: '到期提醒', value: 'remind' },
  { label: '逾期预警', value: 'overdue' }
]

const CATEGORY_MAP = {
  feedback: { text: '审核通知', cls: 'is-approve' },
  approval: { text: '申请反馈', cls: 'is-approval' },
  notice: { text: '系统公告', cls: 'is-notice' },
  todo: { text: '待办提醒', cls: 'is-todo' },
  remind: { text: '到期提醒', cls: 'is-remind' },
  overdue: { text: '逾期预警', cls: 'is-overdue' }
}
const categoryText = (c) => (CATEGORY_MAP[c] ? CATEGORY_MAP[c].text : c)
const categoryClass = (c) => (CATEGORY_MAP[c] ? CATEGORY_MAP[c].cls : '')

/** 当前激活标签 */
const activeTab = ref('all')

/** 切换分类 */
const switchTab = (value) => {
  activeTab.value = value
}

/* ---------- 消息列表：后端按学号/班级行级过滤 ---------- */
const messageList = ref([])
const loadList = async () => {
  try {
    const data = await request.get('/messages')
    messageList.value = (data.list || []).map((m) => ({ ...m, read: !!m.read }))
  } catch (e) {
    showToast(e.message || '加载消息失败', 'error')
  }
}

/** 按分类标签过滤 */
const filteredList = computed(() =>
  activeTab.value === 'all'
    ? messageList.value
    : messageList.value.filter((m) => m.category === activeTab.value)
)

/**
 * 指定分类的未读数（标签角标）
 * @param {string} category 分类值
 */
const unreadCount = (category) =>
  messageList.value.filter((m) => m.category === category && !m.read).length

/** 全部未读数 */
const unreadTotal = computed(() => messageList.value.filter((m) => !m.read).length)

/* ---------- 标记已读 ---------- */
/**
 * 标记单条消息为已读
 * @param {Object} row 当前消息
 */
const handleMarkRead = async (row) => {
  if (row.read) return
  try {
    await request.put(`/messages/${row.id}/read`)
    row.read = true
    showToast('消息已标记为已读', 'success')
    addLog(LOG_TYPES.EDIT, `学生标记消息【${row.title}】为已读`, currentUser, 'user')
  } catch (e) {
    showToast(e.message || '操作失败', 'error')
  }
}

/**
 * 标记消息为未读（新增）
 * @param {Object} row 当前消息
 */
const handleMarkUnread = async (row) => {
  if (!row.read) return
  try {
    await request.put(`/messages/${row.id}/unread`)
    row.read = false
    showToast('消息已标记为未读', 'success')
    addLog(LOG_TYPES.EDIT, `学生标记消息【${row.title}】为未读`, currentUser, 'user')
  } catch (e) {
    showToast(e.message || '操作失败', 'error')
  }
}

/** 一键全部已读 */
const handleReadAll = async () => {
  const count = unreadTotal.value
  if (count === 0) return
  try {
    await request.put('/messages/read-all')
    messageList.value.forEach((m) => { m.read = true })
    showToast(`已将 ${count} 条消息标记为已读`, 'success')
    addLog(LOG_TYPES.BATCH, `学生一键将 ${count} 条消息标记为已读`, currentUser, 'user')
  } catch (e) {
    showToast(e.message || '操作失败', 'error')
  }
}

/* ---------- 重要消息弹窗提醒（新增） ---------- */
const importantVisible = ref(false)
const importantMessage = ref(null)

/** 进入时加载消息；若消息开关开启且存在未读重要消息，则弹窗提醒 */
onMounted(async () => {
  await loadList()
  const target = messageList.value.find((m) => m.important && !m.read)
  if (target && getMessageEnabled({ studentNo: target.studentNo || currentUser })) {
    importantMessage.value = target
    importantVisible.value = true
  }
})

/** 弹窗内标记已读 */
const markImportantRead = () => {
  if (importantMessage.value) handleMarkRead(importantMessage.value)
  importantVisible.value = false
}
</script>

<style scoped>
.student-alerts {
  max-width: 1080px;
}

/* ========== 分类标签 ========== */
.tab-bar {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  margin-bottom: 16px;
  border-bottom: 2px solid #eef3f8;
}

.tab-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 20px;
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

/* 未读数量角标 */
.tab-badge {
  display: inline-block;
  min-width: 16px;
  padding: 0 5px;
  font-size: 11px;
  line-height: 16px;
  text-align: center;
  color: #fff;
  background: #d66a6a;
  border-radius: 8px;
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

.alert-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.alert-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.alert-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.alert-table tr:last-child td {
  border-bottom: none;
}

.alert-row {
  transition: background-color 0.15s;
}

.alert-row:hover {
  background: #f7fafd;
}

/* 未读消息行：左侧主色竖条 + 浅蓝底 */
.alert-row.is-unread {
  background: #f7fbff;
  box-shadow: inset 3px 0 0 #5d87b5;
}

.alert-row.is-unread:hover {
  background: #eef5fc;
}

/* 消息标题列 */
.cell-title {
  max-width: 260px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 500;
}

/* 未读小圆点 */
.unread-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 6px;
  vertical-align: middle;
  background: #d66a6a;
  border-radius: 50%;
}

/* 分类标签：多色胶囊 */
.category-tag {
  display: inline-block;
  margin-right: 6px;
  padding: 1px 7px;
  font-size: 11px;
  font-weight: 400;
  border-radius: 9px;
  vertical-align: middle;
  white-space: nowrap;
}

.category-tag.is-approve {
  color: #5d87b5;
  background: #eaf1f8;
}

.category-tag.is-approval {
  color: #4d8a6d;
  background: #e8f4ec;
}

.category-tag.is-remind {
  color: #c99a4b;
  background: #faf3e6;
}

.category-tag.is-overdue {
  color: #d66a6a;
  background: #fbecec;
}

.category-tag.is-notice {
  color: #4d8a6d;
  background: #e8f4ec;
}

/* 消息内容列：溢出省略 */
.cell-content {
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #6e83a0;
}

/* 发送时间列：弱化灰 */
.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

/* 已读状态标签 */
.read-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.read-tag.is-read {
  color: #8496a9;
  background: #f1f4f8;
}

.read-tag.is-unread {
  color: #d66a6a;
  background: #fbecec;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
}

/* ========== 操作 ========== */
.op-btn.is-mark {
  padding: 4px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.op-btn.is-mark:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.op-none {
  color: #c9cfd6;
  font-size: 12px;
}

/* 新增：列表头操作区 */
.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.header-btn {
  padding: 6px 14px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.header-btn:hover:not(:disabled) {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.header-btn:disabled {
  color: #c9cfd6;
  background: #f7fafd;
  cursor: not-allowed;
}

/* 新增：重要标记 */
.important-tag {
  display: inline-block;
  margin-right: 6px;
  padding: 1px 6px;
  font-size: 11px;
  color: #d66a6a;
  background: #fbecec;
  border-radius: 8px;
}

.category-tag.is-todo {
  color: #3f6a99;
  background: #eaf1f8;
}

.op-btn.is-unread-btn {
  padding: 4px 10px;
  font-size: 12px;
  color: #8496a9;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
}

.op-btn.is-unread-btn:hover {
  color: #fff;
  background: #8496a9;
  border-color: #8496a9;
}

/* 新增：重要消息弹窗 */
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
  width: 460px;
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

.modal-body {
  padding: 18px 20px;
}

.important-title {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.important-content {
  margin: 0 0 10px;
  font-size: 13px;
  line-height: 1.7;
  color: #4a5b70;
}

.important-time {
  margin: 0;
  font-size: 12px;
  color: #8496a9;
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
}

.modal-btn.is-plain {
  color: #5d87b5;
  background: #fff;
  border-color: #cfdce9;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
