<template>
  <!--
    NoticeBell.vue：右上角消息铃铛公告组件（Layout 顶栏使用，全角色可见）
    - 铃铛图标 + 未读数量小红点（无未读时隐藏）
    - 点击铃铛下拉公告列表：GET /notices 后端接口
    - 每条公告可"标记已读"；未读条目浅蓝底高亮
    - admin 可见"发布公告"入口（表单弹窗）；user 只能查看与标记已读
    - 点击组件外部自动收起下拉
    - 数据来源：后端接口，已读/发布均走 API
  -->
  <div class="notice-bell" ref="bellRef">
    <!-- 铃铛按钮：点击切换下拉 -->
    <button class="bell-btn" title="消息通知" @click.stop="togglePanel">
      <!-- 铃铛图标（内联 SVG） -->
      <svg viewBox="0 0 24 24" width="18" height="18">
        <path d="M12 3a6 6 0 0 0-6 6v3.6l-1.4 2.8a1 1 0 0 0 .9 1.6h13a1 1 0 0 0 .9-1.6L18 12.6V9a6 6 0 0 0-6-6z" fill="currentColor"/>
        <path d="M9.8 19a2.2 2.2 0 0 0 4.4 0z" fill="currentColor"/>
      </svg>
      <!-- 未读数量红点：大于 0 时显示 -->
      <span v-if="unreadCount > 0" class="bell-badge">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
    </button>

    <!-- 公告下拉面板 -->
    <div v-if="panelVisible" class="notice-panel" @click.stop>
      <!-- 面板头部：标题 + 操作 -->
      <div class="panel-header">
        <span class="panel-title">消息通知</span>
        <!-- 全部已读（有未读时可用） -->
        <button
          class="panel-action"
          :disabled="unreadCount === 0"
          @click="markAllReadAll"
        >全部已读</button>
        <!-- 发布公告：仅 admin -->
        <button v-if="isAdmin" class="panel-action is-publish" @click="openPublish">发布公告</button>
      </div>

      <!-- 公告列表（最多滚动展示） -->
      <ul class="notice-list">
        <li
          v-for="n in noticeList"
          :key="n.id"
          class="notice-item"
          :class="{ 'is-unread': !n.read }"
        >
          <div class="notice-main">
            <!-- 类型标签 + 未读点 -->
            <div class="notice-top">
              <span class="notice-type">{{ n.type }}</span>
              <span v-if="!n.read" class="unread-dot"></span>
              <span class="notice-time">{{ n.time }}</span>
            </div>
            <p class="notice-title">{{ n.title }}</p>
            <p class="notice-content">{{ n.content }}</p>
          </div>
          <!-- 标记已读：未读条目显示 -->
          <button v-if="!n.read" class="read-btn" @click="markRead(n.id)">标记已读</button>
        </li>
        <!-- 空公告提示（图标 + 文字） -->
        <li v-if="noticeList.length === 0" class="notice-empty">
          <svg class="empty-icon" viewBox="0 0 24 24" width="28" height="28"><path d="M12 3a6 6 0 0 0-6 6v3.6l-1.4 2.8a1 1 0 0 0 .9 1.6h13a1 1 0 0 0 .9-1.6L18 12.6V9a6 6 0 0 0-6-6z" fill="#cfdce9"/></svg>
          <p class="empty-text">暂无公告</p>
        </li>
      </ul>
    </div>

    <!-- ========== 发布公告弹窗（仅 admin，淡入淡出过渡） ========== -->
    <Transition name="modal-fade">
    <div v-if="publishVisible" class="modal-mask" @click.self="closePublish">
      <div class="modal-box">
        <div class="modal-header">
          <h3 class="modal-title">发布公告</h3>
          <button class="modal-close" title="关闭" @click="closePublish">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-row">
            <label class="form-label">公告类型</label>
            <select class="form-input" v-model="publishForm.type">
              <option v-for="t in noticeTypes" :key="t" :value="t">{{ t }}</option>
            </select>
          </div>
          <div class="form-row">
            <label class="form-label">公告标题</label>
            <input class="form-input" v-model.trim="publishForm.title" placeholder="公告标题（必填）" />
          </div>
          <div class="form-row">
            <label class="form-label">公告内容</label>
            <textarea class="form-input form-textarea" v-model.trim="publishForm.content" placeholder="公告内容（必填）"></textarea>
          </div>
          <p v-if="publishError" class="form-error">{{ publishError }}</p>
        </div>
        <div class="modal-footer">
          <button class="modal-btn is-plain" @click="closePublish">取消</button>
          <button class="modal-btn" :disabled="publishing" @click="handlePublish">
            <span v-if="publishing" class="btn-spinner"></span>
            {{ publishing ? '发布中…' : '发布' }}
          </button>
        </div>
      </div>
    </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * NoticeBell.vue 消息铃铛逻辑（后端联调版）
 * - 数据：GET /notices 后端接口，已读状态按当前用户读取
 * - 已读：单条 PUT /notices/:id/read、全部 PUT /notices/read-all
 * - 发布公告：仅 admin，POST /notices，必填校验
 * - 交互：点击铃铛切换下拉；点击组件外部自动收起（document 点击监听）
 */
import { ref, computed, inject, onMounted, onBeforeUnmount } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

/* ---------- 公告数据（后端接口） ---------- */
const noticeList = ref([])

const loadNotices = async () => {
  try {
    const data = await request.get('/notices')
    noticeList.value = data.list || []
  } catch (e) {
    console.error('加载公告失败:', e)
  }
}

/* ---------- 角色信息（由 Layout.vue provide 注入） ---------- */
const role = inject('userRole', 'user')
const isAdmin = computed(() => role.value === 'admin')

/* ---------- 未读数量（红点） ---------- */
const unreadCount = computed(() => noticeList.value.filter((n) => !n.read).length)

/* ---------- 下拉面板显隐 + 外部点击收起 ---------- */
const panelVisible = ref(false)
const bellRef = ref(null)

/** 切换下拉面板（打开时刷新公告） */
const togglePanel = () => {
  panelVisible.value = !panelVisible.value
  if (panelVisible.value) loadNotices()
}

/** document 点击监听：点击组件外部收起面板 */
const handleDocClick = () => {
  panelVisible.value = false
}
onMounted(() => {
  document.addEventListener('click', handleDocClick)
  loadNotices()
})
onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocClick)
})

/* ---------- 标记已读 ---------- */
const markRead = async (id) => {
  try {
    await request.put(`/notices/${id}/read`)
    const row = noticeList.value.find((n) => n.id === id)
    if (row) row.read = true
    showToast('已标记为已读', 'success')
  } catch (e) {
    showToast(e.message || '标记已读失败', 'error')
  }
}
const markAllReadAll = async () => {
  try {
    await request.put('/notices/read-all')
    noticeList.value.forEach((n) => { n.read = true })
    showToast('已全部标记为已读', 'success')
  } catch (e) {
    showToast(e.message || '全部已读失败', 'error')
  }
}

/* ---------- 发布公告（仅 admin） ---------- */
const publishVisible = ref(false)
const publishError = ref('')
const noticeTypes = ['审核提醒', '借阅审批', '系统公告']
const publishForm = ref({ type: '系统公告', title: '', content: '' })

const openPublish = () => {
  panelVisible.value = false
  publishForm.value = { type: '系统公告', title: '', content: '' }
  publishError.value = ''
  publishVisible.value = true
}

const closePublish = () => {
  publishVisible.value = false
  publishForm.value = { type: '系统公告', title: '', content: '' }
  publishError.value = ''
}

/** 提交防重复 */
const publishing = ref(false)

const handlePublish = async () => {
  if (publishing.value) return
  const f = publishForm.value
  if (!f.title) return (publishError.value = '公告标题不能为空')
  if (!f.content) return (publishError.value = '公告内容不能为空')
  publishError.value = ''
  publishing.value = true
  try {
    await request.post('/notices', { ...f })
    showToast('发布成功', 'success')
    closePublish()
    loadNotices()
  } catch (e) {
    publishError.value = e?.response?.data?.msg || e?.message || '发布失败'
  } finally {
    publishing.value = false
  }
}
</script>

<style scoped>
.notice-bell {
  position: relative;
}

/* ========== 铃铛按钮 ========== */
.bell-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  color: #5a6b80;
  background: transparent;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s;
}

.bell-btn:hover {
  background: #eef3f8;
  color: #5d87b5;
}

/* 未读数量红点 */
.bell-badge {
  position: absolute;
  top: -2px;
  right: -4px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  box-sizing: border-box;
  font-size: 10px;
  line-height: 16px;
  text-align: center;
  color: #fff;
  background: #d66a6a;
  border-radius: 8px;
}

/* ========== 公告下拉面板 ========== */
.notice-panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 340px;
  max-width: calc(100vw - 32px);
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
  box-shadow: 0 8px 24px rgba(43, 74, 111, 0.15);
  z-index: 60;
  overflow: hidden;
}

/* 面板头部 */
.panel-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid #eef3f8;
}

.panel-title {
  font-size: 14px;
  font-weight: 600;
  color: #2b4a6f;
  margin-right: auto;
}

/* 头部操作按钮（全部已读 / 发布公告） */
.panel-action {
  padding: 3px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #eef3f8;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: opacity 0.2s;
}

.panel-action:hover {
  opacity: 0.8;
}

.panel-action:disabled {
  color: #b7c3d1;
  cursor: not-allowed;
}

.panel-action.is-publish {
  color: #fff;
  background: #5d87b5;
}

/* ========== 公告列表 ========== */
.notice-list {
  max-height: 320px;
  overflow-y: auto;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 公告条目：未读浅蓝底高亮 */
.notice-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid #eef3f8;
}

.notice-item:last-child {
  border-bottom: none;
}

.notice-item.is-unread {
  background: #f4f8fc;
}

.notice-main {
  flex: 1;
  min-width: 0;
}

/* 条目顶部：类型 + 未读点 + 时间 */
.notice-top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.notice-type {
  padding: 1px 8px;
  font-size: 11px;
  color: #5d87b5;
  background: #eef3f8;
  border-radius: 8px;
}

.unread-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #d66a6a;
}

.notice-time {
  margin-left: auto;
  font-size: 11px;
  color: #a6b4c4;
}

.notice-title {
  margin: 6px 0 4px;
  font-size: 13px;
  font-weight: 600;
  color: #2c3e50;
}

.notice-content {
  margin: 0;
  font-size: 12px;
  color: #6e7f92;
  line-height: 1.6;
}

/* 标记已读按钮 */
.read-btn {
  flex: none;
  padding: 3px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s;
  margin-top: 2px;
}

.read-btn:hover {
  background: #eef3f8;
}

/* 空公告提示 */
.notice-empty {
  padding: 30px 0;
  text-align: center;
  font-size: 13px;
  color: #a6b4c4;
  list-style: none;
}

/* ========== 发布公告弹窗 ========== */
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(43, 74, 111, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 120;
}

.modal-box {
  width: 440px;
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
  padding: 10px 22px;
}

.form-row {
  display: flex;
  align-items: flex-start;
  padding: 8px 0;
}

.form-label {
  flex: 0 0 80px;
  font-size: 13px;
  color: #4a5b70;
  line-height: 2;
}

.form-input {
  flex: 1;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
  font-family: inherit;
}

.form-input:focus {
  border-color: #6e94bd;
}

.form-textarea {
  height: 90px;
  resize: vertical;
}

.form-error {
  margin: 6px 0 0;
  font-size: 12px;
  color: #d66a6a;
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
</style>
