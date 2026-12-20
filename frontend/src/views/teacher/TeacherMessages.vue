<template>
  <!--
    TeacherMessages.vue：教师端消息中心（只读 + 标记已读）
    - 消息由后端按当前教师任教班级范围过滤，不读取学生消息
    - 分类：全部 / 审核反馈 / 申请批复 / 公告通知
  -->
  <div class="teacher-messages">
    <div class="table-card">
      <div class="tab-bar">
        <button
          v-for="t in TABS"
          :key="t.value"
          class="tab-btn"
          :class="{ 'is-active': activeTab === t.value }"
          @click="activeTab = t.value"
        >
          {{ t.label }}
          <span v-if="t.value !== 'all' && unreadCount(t.value)" class="tab-badge">{{ unreadCount(t.value) }}</span>
        </button>
      </div>

      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">消息中心</h2>
          <span class="result-tip">共 {{ filteredList.length }} 条，未读 {{ unreadTotal }} 条</span>
        </div>
        <p class="perm-tip">仅展示与本人任教班级相关的消息</p>
      </div>

      <div class="table-wrap">
        <table class="message-table">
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
            <tr v-for="row in filteredList" :key="row.id" class="message-row" :class="{ 'is-unread': !row.read }">
              <td class="cell-title">
                <span v-if="!row.read" class="unread-dot"></span>
                <span class="category-tag">{{ categoryText(row.category) }}</span>
                {{ row.title }}
              </td>
              <td class="cell-content" :title="row.content">{{ row.content }}</td>
              <td class="cell-time">{{ row.time }}</td>
              <td><span class="read-tag" :class="row.read ? 'is-read' : 'is-unread'">{{ row.read ? '已读' : '未读' }}</span></td>
              <td>
                <button v-if="!row.read" class="op-btn" @click="markRead(row)">标记已读</button>
                <span v-else class="op-none">—</span>
              </td>
            </tr>
            <tr v-if="filteredList.length === 0">
              <td colspan="5" class="empty-cell">暂无此类消息</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 教师消息中心逻辑（后端联调版）
 * - 消息由 /api/messages 按任教班级行级过滤
 * - 标记已读调用 PUT /api/messages/:id/read
 */
import { ref, computed, onMounted } from 'vue'
import request from '@/utils/request.js'
import { showToast } from '@/utils/message.js'

const TABS = [
  { label: '全部', value: 'all' },
  { label: '审核反馈', value: 'feedback' },
  { label: '申请批复', value: 'approval' },
  { label: '公告通知', value: 'notice' }
]
const CATEGORY_TEXT = { feedback: '审核反馈', approval: '申请批复', notice: '公告通知' }
const categoryText = (c) => CATEGORY_TEXT[c] || c

const activeTab = ref('all')
const messageList = ref([])

const loadList = async () => {
  try {
    const data = await request.get('/messages')
    messageList.value = (data.list || []).map((m) => ({ ...m, read: !!m.read }))
  } catch (e) {
    showToast(e.message || '加载消息失败', 'error')
  }
}
onMounted(loadList)

const filteredList = computed(() =>
  activeTab.value === 'all'
    ? messageList.value
    : messageList.value.filter((m) => m.category === activeTab.value)
)
const unreadCount = (category) => messageList.value.filter((m) => m.category === category && !m.read).length
const unreadTotal = computed(() => messageList.value.filter((m) => !m.read).length)

const markRead = async (row) => {
  if (row.read) return
  try {
    await request.put(`/messages/${row.id}/read`)
    row.read = true
    showToast('消息已标记为已读', 'success')
  } catch (e) {
    showToast(e.message || '标记已读失败', 'error')
  }
}
</script>

<style scoped>
.teacher-messages {
  max-width: 1080px;
}

.table-card {
  padding: 20px 24px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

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
}

.tab-btn.is-active {
  color: #3f6a99;
  font-weight: 600;
  border-bottom-color: #5d87b5;
}

.tab-badge {
  min-width: 16px;
  padding: 0 5px;
  font-size: 11px;
  line-height: 16px;
  color: #fff;
  text-align: center;
  background: #d66a6a;
  border-radius: 8px;
}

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

.result-tip,
.perm-tip {
  font-size: 12px;
  color: #8496a9;
}

.perm-tip {
  color: #a6b4c4;
}

.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.message-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.message-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.message-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.message-table tr:last-child td {
  border-bottom: none;
}

.message-row.is-unread {
  background: #f7fbff;
  box-shadow: inset 3px 0 0 #5d87b5;
}

.cell-title {
  max-width: 260px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 500;
}

.unread-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 6px;
  vertical-align: middle;
  background: #d66a6a;
  border-radius: 50%;
}

.category-tag {
  display: inline-block;
  margin-right: 6px;
  padding: 1px 7px;
  font-size: 11px;
  color: #5d87b5;
  background: #eaf1f8;
  border-radius: 9px;
}

.cell-content {
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #6e83a0;
}

.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

.read-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
}

.read-tag.is-read {
  color: #8496a9;
  background: #f1f4f8;
}

.read-tag.is-unread {
  color: #d66a6a;
  background: #fbecec;
}

.op-btn {
  padding: 4px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
}

.op-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.op-none {
  color: #c9cfd6;
  font-size: 12px;
}

.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 30px 0 !important;
}
</style>
