<template>
  <!--
    ArchiveBorrowRecords.vue：学生端借阅记录子标签（只读辅助组件）
    - 展示当前学生本人提交的借阅申请、审批时间、到期与归还状态
    - 数据来自 /api/borrow，后端按学号行级过滤，不读取他人记录
  -->
  <div class="borrow-records">
    <div class="list-header">
      <div class="list-header-left">
        <h2 class="table-title">借阅记录</h2>
        <span class="result-tip">共 {{ records.length }} 条</span>
      </div>
      <p class="perm-tip">仅展示 {{ user?.owner || '本人' }} 提交的借阅申请</p>
    </div>
    <div class="table-wrap">
      <table class="borrow-table">
        <thead>
          <tr>
            <th>借阅单号</th>
            <th>档案名称</th>
            <th>申请时间</th>
            <th>审批时间</th>
            <th>到期时间</th>
            <th>归还时间</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in records" :key="row.no" class="borrow-row">
            <td class="cell-no">{{ row.no }}</td>
            <td>{{ row.archiveName }}</td>
            <td class="cell-time">{{ row.applyTime }}</td>
            <td class="cell-time">{{ row.approveTime || '—' }}</td>
            <td class="cell-time">{{ row.dueTime || '—' }}</td>
            <td class="cell-time">{{ row.returnTime || '—' }}</td>
            <td><span class="status-tag" :class="statusClass(row.status)">{{ row.status }}</span></td>
          </tr>
          <tr v-if="records.length === 0">
            <td colspan="7" class="empty-cell">暂无借阅记录</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
/**
 * 借阅记录逻辑（后端联调版）
 * - GET /api/borrow，后端按当前学生学号过滤
 */
import { ref, onMounted } from 'vue'
import request from '../../utils/request.js'
import { showToast } from '../../utils/message.js'

const props = defineProps({
  user: { type: Object, default: () => ({}) }
})

const records = ref([])

const loadList = async () => {
  try {
    records.value = (await request.get('/borrow')).list || []
  } catch (e) {
    showToast(e.message || '加载借阅记录失败', 'error')
  }
}
onMounted(loadList)

const statusClass = (status) =>
  ({
    待审批: 'is-pending',
    通过: 'is-passed',
    已通过: 'is-passed',
    已归还: 'is-returned',
    驳回: 'is-rejected',
    已逾期: 'is-overdue'
  }[status] || '')
</script>

<style scoped>
.borrow-records {
  padding: 0;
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

.borrow-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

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

.borrow-row:hover {
  background: #f7fafd;
}

.cell-no {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

.status-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.status-tag.is-pending {
  color: #c99a4b;
  background: #faf3e6;
}

.status-tag.is-passed {
  color: #4d8a6d;
  background: #e8f4ec;
}

.status-tag.is-returned {
  color: #8496a9;
  background: #f1f4f8;
}

.status-tag.is-rejected {
  color: #d66a6a;
  background: #fbecec;
}

.status-tag.is-overdue {
  color: #d66a6a;
  background: #fbecec;
}

.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 30px 0 !important;
}
</style>
