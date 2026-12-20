<template>
  <!--
    AppealManagement.vue：学生端申诉管理（新增组件）
    - 区分待处理 / 已回复 / 驳回三类状态
    - 待处理申诉支持撤回；已回复/驳回可查看教师批复备注
    - 数据来自本人申诉记录（studentWorkspace 行级过滤），不修改成绩记录
  -->
  <div class="appeal-management">
    <div class="manage-head">
      <div>
        <h2 class="manage-title">申诉管理</h2>
        <p class="manage-sub">按状态查看申诉进度与教师批复</p>
      </div>
      <span class="result-tip">共 {{ appeals.length }} 条</span>
    </div>

    <div class="tab-bar">
      <button
        v-for="t in TABS"
        :key="t.value"
        class="tab-btn"
        :class="{ 'is-active': activeTab === t.value }"
        @click="activeTab = t.value"
      >{{ t.label }}</button>
    </div>

    <div class="table-wrap">
      <table class="appeal-table">
        <thead>
          <tr>
            <th>申诉单号</th>
            <th>课程</th>
            <th>原成绩</th>
            <th>申诉内容</th>
            <th>提交时间</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in filteredAppeals" :key="row.no" class="appeal-row">
            <td class="cell-no">{{ row.no }}</td>
            <td>{{ row.course }}</td>
            <td>{{ row.score }}</td>
            <td class="cell-detail" :title="row.reason">{{ row.reason }}</td>
            <td class="cell-time">{{ row.time }}</td>
            <td><span class="status-tag" :class="statusClass(row.status)">{{ row.status }}</span></td>
            <td>
              <button
                v-if="row.status === '待处理'"
                class="op-btn is-withdraw"
                @click="$emit('withdraw', row)"
              >撤回</button>
              <button
                v-else
                class="op-btn"
                @click="openRemark(row)"
              >查看批复</button>
            </td>
          </tr>
          <tr v-if="filteredAppeals.length === 0">
            <td colspan="7" class="empty-cell">暂无{{ activeTab === 'all' ? '' : activeTab }}申诉</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 教师批复备注弹窗（只读） -->
    <Transition name="modal-fade">
      <div v-if="remarkVisible" class="modal-mask" @click.self="remarkVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">教师批复备注</h3>
            <button class="modal-close" title="关闭" @click="remarkVisible = false">✕</button>
          </div>
          <div class="modal-body" v-if="currentAppeal">
            <p class="remark-line"><span>申诉单号</span>{{ currentAppeal.no }}</p>
            <p class="remark-line"><span>课程</span>{{ currentAppeal.course }}</p>
            <p class="remark-line"><span>状态</span>{{ currentAppeal.status }}</p>
            <p class="remark-line"><span>提交时间</span>{{ currentAppeal.time }}</p>
            <div class="remark-content">
              <span class="remark-label">教师批复备注</span>
              <p>{{ currentAppeal.teacherRemark || '暂无备注' }}</p>
            </div>
          </div>
          <div class="modal-footer">
            <button class="modal-btn" @click="remarkVisible = false">关闭</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 申诉管理逻辑
 * - props.appeals：已按 currentUser 行级过滤的申诉记录
 * - emit withdraw：通知父页面调用 store 撤回（仅待处理状态）
 * - 批复备注只读展示，不从弹窗修改任何数据
 */
import { ref, computed } from 'vue'

const props = defineProps({
  appeals: { type: Array, default: () => [] }
})
defineEmits(['withdraw'])

const TABS = [
  { label: '全部', value: 'all' },
  { label: '待处理', value: '待处理' },
  { label: '已回复', value: '已回复' },
  { label: '驳回', value: '驳回' }
]
const activeTab = ref('all')

/** 按状态过滤 */
const filteredAppeals = computed(() =>
  activeTab.value === 'all'
    ? props.appeals
    : props.appeals.filter((a) => a.status === activeTab.value)
)

/** 状态样式 */
const statusClass = (status) =>
  ({ 待处理: 'is-pending', 已回复: 'is-replied', 驳回: 'is-rejected' }[status] || '')

/* 批复备注弹窗 */
const remarkVisible = ref(false)
const currentAppeal = ref(null)

/** 打开批复备注 */
const openRemark = (row) => {
  currentAppeal.value = row
  remarkVisible.value = true
}
</script>

<style scoped>
.appeal-management {
  padding: 20px 24px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.manage-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.manage-title {
  margin: 0 0 4px;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.manage-sub,
.result-tip {
  margin: 0;
  font-size: 12px;
  color: #8496a9;
}

.tab-bar {
  display: flex;
  gap: 4px;
  margin-bottom: 14px;
  border-bottom: 2px solid #eef3f8;
}

.tab-btn {
  padding: 9px 18px;
  font-size: 13px;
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

.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.appeal-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.appeal-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.appeal-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.appeal-table tr:last-child td {
  border-bottom: none;
}

.appeal-row:hover {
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

.cell-detail {
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #6e83a0;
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

.status-tag.is-replied {
  color: #4d8a6d;
  background: #e8f4ec;
}

.status-tag.is-rejected {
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
  white-space: nowrap;
}

.op-btn.is-withdraw {
  color: #d66a6a;
  border-color: #f0d3d3;
}

.op-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 30px 0 !important;
}

/* 批复弹窗 */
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

.remark-line {
  display: flex;
  gap: 12px;
  margin: 0 0 8px;
  font-size: 13px;
  color: #2c3e50;
}

.remark-line span {
  flex: none;
  width: 72px;
  color: #8496a9;
}

.remark-content {
  margin-top: 14px;
  padding: 12px;
  background: #f7fafd;
  border: 1px solid #eef3f8;
  border-radius: 6px;
}

.remark-label {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  color: #8496a9;
}

.remark-content p {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: #4a5b70;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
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

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
