<template>
  <!--
    StudentApplications.vue：学生端 → 档案申请（纯前端 mock）
    - 可发起档案查阅 / 档案导出 / 在校证明申请
    - 申请记录展示审核状态（待审核 / 通过 / 驳回）与备注，均由当前用户行级过滤
    - 提交后同步写入消息中心（申请批复类消息）
  -->
  <div class="student-applications">
    <div class="page-head">
      <div>
        <h1 class="page-title">档案申请</h1>
        <p class="page-sub">{{ currentName }} · 仅可查看本人提交的申请</p>
      </div>
    </div>

    <div class="table-card">
      <h2 class="table-title">发起申请</h2>
      <!-- 新增：常用申请模板，一键填充原表单 -->
      <div class="template-bar">
        <span class="template-label">常用模板</span>
        <button
          v-for="item in TEMPLATES"
          :key="item.key"
          class="template-btn"
          @click="applyTemplate(item)"
        >{{ item.label }}</button>
      </div>
      <div class="form-grid">
        <div class="form-row">
          <label class="form-label"><i>*</i>申请类型</label>
          <select class="form-select" v-model="form.type">
            <option v-for="t in APPLICATION_TYPES" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
        <div class="form-row">
          <label class="form-label">相关档案</label>
          <select class="form-select" v-model="form.archiveName">
            <option value="">不涉及具体档案</option>
            <option v-for="a in myArchives" :key="a.archiveNo" :value="a.archiveName">{{ a.archiveName }}</option>
          </select>
        </div>
        <div class="form-row is-full">
          <label class="form-label"><i>*</i>申请事由</label>
          <textarea class="form-textarea" v-model.trim="form.reason" rows="3" placeholder="请说明申请用途（必填）"></textarea>
        </div>
        <!-- 新增：佐证材料附件 -->
        <div class="form-row is-full">
          <label class="form-label">佐证附件</label>
          <input class="form-file" type="file" multiple @change="handleAttachmentChange" />
          <span class="file-tip">已选择 {{ attachments.length }} 个（{{ attachmentNames }}）</span>
        </div>
        <div class="form-actions">
          <button class="submit-btn" @click="handleSubmit">提交申请</button>
        </div>
        <p v-if="formError" class="form-error">{{ formError }}</p>
      </div>
    </div>

    <div class="table-card">
      <div class="tab-bar">
        <button
          v-for="tab in TABS"
          :key="tab.value"
          class="tab-btn"
          :class="{ 'is-active': activeTab === tab.value }"
          @click="activeTab = tab.value"
        >{{ tab.label }}</button>
      </div>
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">申请流水</h2>
          <span class="result-tip">共 {{ filteredRecords.length }} 条</span>
        </div>
        <p class="perm-tip">审核状态与备注由管理员反馈，学生端只读</p>
      </div>
      <div class="table-wrap">
        <table class="app-table">
          <thead>
            <tr>
              <th>申请单号</th>
              <th>申请类型</th>
              <th>相关档案</th>
              <th>申请事由</th>
              <th>提交时间</th>
              <th>状态</th>
              <th>审核备注</th>
              <th>附件</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredRecords" :key="row.no" class="app-row">
              <td class="cell-no">{{ row.no }}</td>
              <td>{{ row.type }}</td>
              <td>{{ row.archiveName || '—' }}</td>
              <td class="cell-detail" :title="row.reason">{{ row.reason }}</td>
              <td class="cell-time">{{ row.time }}</td>
              <td><span class="status-tag" :class="statusClass(row.status)">{{ row.status }}</span></td>
              <td class="cell-remark" :title="row.remark">{{ row.remark || '—' }}</td>
              <td>{{ (row.attachments || []).length }} 个</td>
              <td>
                <button class="mini-btn" @click="openDetail(row)">详情</button>
                <button
                  v-if="row.status === '待审核'"
                  class="mini-btn is-withdraw"
                  @click="handleWithdraw(row)"
                >撤回</button>
              </td>
            </tr>
            <tr v-if="filteredRecords.length === 0">
              <td colspan="9" class="empty-cell">暂无{{ activeTab === 'all' ? '' : activeTabLabel }}的申请记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 新增：申请详情弹窗（进度、附件、办结档案预览） -->
    <Transition name="modal-fade">
      <div v-if="detailVisible" class="modal-mask" @click.self="detailVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">申请详情</h3>
            <button class="modal-close" title="关闭" @click="detailVisible = false">✕</button>
          </div>
          <div class="modal-body" v-if="currentApplication">
            <p class="detail-line"><span>申请单号</span>{{ currentApplication.no }}</p>
            <p class="detail-line"><span>申请类型</span>{{ currentApplication.type }}</p>
            <p class="detail-line"><span>相关档案</span>{{ currentApplication.archiveName || '—' }}</p>
            <p class="detail-line"><span>提交时间</span>{{ currentApplication.time }}</p>
            <p class="detail-line"><span>当前状态</span><span class="status-tag" :class="statusClass(currentApplication.status)">{{ currentApplication.status }}</span></p>
            <p class="detail-line"><span>申请事由</span>{{ currentApplication.reason }}</p>

            <!-- 进度跟踪 -->
            <div class="timeline">
              <span class="timeline-label">进度跟踪</span>
              <div class="steps">
                <span
                  v-for="(step, index) in PROGRESS_STEPS"
                  :key="step"
                  class="step"
                  :class="{ 'is-done': index <= stepIndex }"
                >{{ step }}</span>
              </div>
            </div>

            <div v-if="currentApplication.status === '驳回'" class="reject-box">
              驳回理由：{{ currentApplication.remark || '—' }}
            </div>

            <!-- 佐证附件预览 -->
            <div class="attach-block" v-if="(currentApplication.attachments || []).length">
              <span class="block-label">佐证附件</span>
              <div class="attach-list">
                <div v-for="(file, index) in currentApplication.attachments" :key="index" class="attach-item">
                  <img v-if="file.previewUrl" :src="file.previewUrl" :alt="file.name" />
                  <span>{{ file.name }}</span>
                </div>
              </div>
            </div>

            <!-- 办结档案预览 -->
            <div class="archive-preview" v-if="isCompleted">
              <span class="block-label">办结档案</span>
              <button v-if="linkedArchive && !archivePreviewVisible" class="mini-btn" @click="archivePreviewVisible = true">预览对应档案</button>
              <p v-if="!linkedArchive" class="preview-empty">未关联可预览档案，请到「我的档案」查看</p>
              <img
                v-if="linkedArchive && archivePreviewVisible"
                class="preview-img"
                :src="linkedArchive.fileUrl"
                :alt="linkedArchive.archiveName"
              />
            </div>
          </div>
          <div class="modal-footer">
            <button class="modal-btn" @click="detailVisible = false">关闭</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 学生端档案申请逻辑（后端联调版）
 * - 保留原申请入口与表单字段，追加模板、附件、进度、撤回、办结预览
 * - 状态：待审核 / 审核中 / 通过 / 驳回 / 已办结
 * - 申请记录与相关档案均由后端按学号行级过滤
 */
import { ref, computed, onMounted } from 'vue'
import { readCurrentUser } from '../mock/currentUser'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

/** 当前登录学生 */
const currentUserInfo = computed(() => readCurrentUser())
/** 展示姓名 */
const currentName = computed(() => (currentUserInfo.value ? currentUserInfo.value.owner : '同学'))

/** 申请类型（保留原三项，新增借阅/转出以覆盖常用模板） */
const APPLICATION_TYPES = ['档案查阅', '档案导出', '在校证明', '档案借阅', '档案转出']
/** 状态标签 */
const TABS = [
  { label: '全部', value: 'all' },
  { label: '待审核', value: '待审核' },
  { label: '审核中', value: '审核中' },
  { label: '通过', value: '通过' },
  { label: '驳回', value: '驳回' },
  { label: '已办结', value: '已办结' }
]
const activeTab = ref('all')
const activeTabLabel = computed(() => activeTab.value)

/** 进度步骤与状态映射 */
const PROGRESS_STEPS = ['已提交', '待审核', '审核中', '审核完成', '已办结']
const STATUS_STEP_INDEX = {
  待审核: 1,
  审核中: 2,
  通过: 3,
  驳回: 3,
  已办结: 4
}

/** 常用申请模板（基于 currentUser 动态生成档案名） */
const TEMPLATES = computed(() => {
  const owner = currentUserInfo.value ? currentUserInfo.value.owner : ''
  return [
    { key: 'study', label: '在读证明', type: '在校证明', archiveName: '', reason: '申请办理在读证明，用于实习/升学材料提交。' },
    { key: 'score', label: '成绩单', type: '档案导出', archiveName: `${owner}-成绩档案`, reason: '申请导出本人成绩单，用于升学与评奖材料。' },
    { key: 'borrow', label: '档案借阅', type: '档案借阅', archiveName: `${owner}-奖惩档案`, reason: '需要借阅本人奖惩档案用于材料复核。' },
    { key: 'transfer', label: '档案转出', type: '档案转出', archiveName: `${owner}-党团档案`, reason: '因学籍异动，申请转出本人党团档案。' }
  ]
})

/** 本人档案（用于「相关档案」下拉与详情预览，后端按学号行级过滤） */
const myArchives = ref([])
const loadMyArchives = async () => {
  try {
    const data = await request.get('/archive', { params: { page: 1, size: 1000 } })
    myArchives.value = data.list || []
  } catch (e) {
    showToast(e.message || '加载本人档案失败', 'error')
  }
}

/** 我的申请记录（后端按学号行级过滤） */
const myApplications = ref([])
const loadList = async () => {
  try { myApplications.value = (await request.get('/applications')).list || []; } catch (e) { showToast(e.message || '加载申请失败', 'error'); }
}
onMounted(() => { loadList(); loadMyArchives() })

/** 按状态筛选 */
const filteredRecords = computed(() =>
  activeTab.value === 'all'
    ? myApplications.value
    : myApplications.value.filter((r) => r.status === activeTab.value)
)

/** 状态样式 */
const statusClass = (status) =>
  ({
    待审核: 'is-pending',
    审核中: 'is-reviewing',
    通过: 'is-passed',
    驳回: 'is-rejected',
    已办结: 'is-done'
  }[status] || '')

/* ---------- 提交申请（原表单字段不变） ---------- */
const form = ref({ type: APPLICATION_TYPES[0], archiveName: '', reason: '' })
const formError = ref('')
const attachments = ref([])

/**
 * 应用常用模板：一键填充原表单
 * @param {Object} item 模板项
 */
const applyTemplate = (item) => {
  form.value = { type: item.type, archiveName: item.archiveName, reason: item.reason }
  formError.value = ''
  showToast(`已应用模板【${item.label}】`, 'success')
}

/** 读取附件预览 Data URL（演示限制 1MB） */
const readPreview = (file) =>
  new Promise((resolve) => {
    if (!file || file.size > 1024 * 1024) {
      resolve('')
      return
    }
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => resolve('')
    reader.readAsDataURL(file)
  })

/** 佐证附件多选 */
const handleAttachmentChange = async (event) => {
  const files = Array.from(event.target.files || [])
  attachments.value = await Promise.all(
    files.map(async (file) => ({ name: file.name, previewUrl: await readPreview(file) }))
  )
}

/** 已选附件名称摘要 */
const attachmentNames = computed(() =>
  attachments.value.length ? attachments.value.map((f) => f.name).join('、') : '未选择文件'
)

/** 提交申请（调用后端接口） */
const handleSubmit = async () => {
  if (!currentUserInfo.value) { showToast('请先登录', 'error'); return }
  if (!form.value.reason) { formError.value = '请填写申请事由'; return }
  if (form.value.archiveName && !myArchives.value.some((a) => a.archiveName === form.value.archiveName)) {
    formError.value = '无权申请该档案'
    return
  }
  formError.value = ''
  try {
    const record = await request.post('/applications', { ...form.value, attachments: [...attachments.value] })
    showToast(`申请已提交（${record.no}），状态：待审核`, 'success')
    form.value = { type: APPLICATION_TYPES[0], archiveName: '', reason: '' }
    attachments.value = []
    activeTab.value = 'all'
    await loadList()
  } catch (e) {
    formError.value = e.message || '提交失败'
  }
}

/* ---------- 新增：撤回与详情 ---------- */
/**
 * 撤回待审核申请（教师未审核前）
 * @param {Object} row 申请记录
 */
const handleWithdraw = async (row) => {
  try {
    await request.delete(`/applications/${row.no}`)
    showToast(`申请【${row.no}】已撤回`, 'success')
    await loadList()
  } catch (e) {
    showToast(e.message || '无法撤回', 'error')
  }
}

/** 详情弹窗状态 */
const detailVisible = ref(false)
const currentApplication = ref(null)
const archivePreviewVisible = ref(false)

/** 是否办结/通过，可预览档案 */
const isCompleted = computed(() =>
  currentApplication.value && ['通过', '已办结'].includes(currentApplication.value.status)
)

/** 当前进度序号 */
const stepIndex = computed(() =>
  currentApplication.value ? (STATUS_STEP_INDEX[currentApplication.value.status] ?? 0) : 0
)

/** 关联档案（仅本人档案） */
const linkedArchive = computed(() => {
  if (!currentApplication.value || !currentApplication.value.archiveName) return null
  return myArchives.value.find((a) => a.archiveName === currentApplication.value.archiveName) || null
})

/**
 * 打开详情弹窗
 * @param {Object} row 申请记录
 */
const openDetail = (row) => {
  currentApplication.value = row
  archivePreviewVisible.value = false
  detailVisible.value = true
}
</script>

<style scoped>
.student-applications {
  max-width: 1080px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-title {
  margin: 0 0 6px;
  font-size: 19px;
  font-weight: 600;
  color: #2b4a6f;
}

.page-sub {
  margin: 0;
  font-size: 13px;
  color: #8496a9;
}

.table-card {
  padding: 20px 24px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.table-title {
  margin: 0 0 16px;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 20px;
}

.form-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.form-row.is-full {
  grid-column: 1 / -1;
}

.form-label {
  flex: none;
  width: 76px;
  padding-top: 7px;
  font-size: 13px;
  color: #6e83a0;
  text-align: right;
}

.form-label i {
  color: #d66a6a;
  font-style: normal;
}

.form-select,
.form-textarea {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  font-family: inherit;
  line-height: 1.6;
}

.form-select:focus,
.form-textarea:focus {
  border-color: #5d87b5;
}

.form-actions {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
}

.submit-btn {
  padding: 8px 22px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

.submit-btn:hover {
  background: #6e94bd;
}

.form-error {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 12px;
  color: #d66a6a;
}

.tab-bar {
  display: flex;
  gap: 4px;
  margin-bottom: 16px;
  border-bottom: 2px solid #eef3f8;
}

.tab-btn {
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

.app-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.app-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.app-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.app-table tr:last-child td {
  border-bottom: none;
}

.app-row:hover {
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

.cell-remark {
  max-width: 220px;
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

.status-tag.is-passed {
  color: #4d8a6d;
  background: #e8f4ec;
}

.status-tag.is-reviewing {
  color: #3f6a99;
  background: #eaf1f8;
}

.status-tag.is-done {
  color: #5d87b5;
  background: #eef3f8;
}

.status-tag.is-rejected {
  color: #d66a6a;
  background: #fbecec;
}

.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 30px 0 !important;
}

/* 常用模板栏 */
.template-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
  padding: 10px 12px;
  background: #f7fafd;
  border: 1px solid #eaf1f8;
  border-radius: 8px;
}

.template-label {
  flex: none;
  font-size: 12px;
  color: #8496a9;
}

.template-btn {
  padding: 5px 12px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 10px;
  cursor: pointer;
}

.template-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.form-file {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: #6e83a0;
}

.file-tip {
  flex: none;
  max-width: 220px;
  font-size: 12px;
  color: #a6b4c4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-btn {
  padding: 3px 9px;
  margin-right: 6px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
  white-space: nowrap;
}

.mini-btn.is-withdraw {
  color: #d66a6a;
  border-color: #f0d3d3;
}

.mini-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 详情弹窗 */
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
  width: 560px;
  max-width: 92vw;
  max-height: 88vh;
  overflow-y: auto;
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

.detail-line {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 9px;
  font-size: 13px;
  color: #2c3e50;
}

.detail-line > span:first-child {
  flex: none;
  width: 72px;
  color: #8496a9;
}

.timeline {
  margin: 16px 0;
  padding: 12px;
  background: #f7fafd;
  border: 1px solid #eaf1f8;
  border-radius: 8px;
}

.timeline-label,
.block-label {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: #8496a9;
}

.steps {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.step {
  padding: 4px 10px;
  font-size: 12px;
  color: #a6b4c4;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.step.is-done {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.reject-box {
  margin: 12px 0;
  padding: 10px 12px;
  font-size: 12px;
  color: #d66a6a;
  background: #fbecec;
  border-radius: 6px;
}

.attach-block,
.archive-preview {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid #eef3f8;
}

.attach-list {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.attach-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 90px;
  font-size: 11px;
  color: #6e83a0;
}

.attach-item img {
  width: 90px;
  height: 70px;
  object-fit: cover;
  border: 1px solid #e3eaf2;
  border-radius: 6px;
}

.preview-img {
  display: block;
  width: 100%;
  max-height: 320px;
  margin-top: 10px;
  object-fit: contain;
  background: #f7fafd;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.preview-empty {
  margin: 4px 0 0;
  font-size: 12px;
  color: #a6b4c4;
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

@media (max-width: 900px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
