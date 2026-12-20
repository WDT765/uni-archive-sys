<template>
  <!--
    StudentMaterials.vue：学生端 → 材料提交
    - 可上传竞赛证书 / 实践报告 / 志愿证明 / 实习证明（前端 mock，仅读取文件名）
    - 提交后状态固定「待审核」，不改动已归档档案
    - 记录按 currentUser.owner + studentNo 行级过滤，学生看不到他人材料
  -->
  <div class="student-materials">
    <div class="page-head">
      <div>
        <h1 class="page-title">材料提交</h1>
        <p class="page-sub">{{ currentName }} · 补充材料不影响已归档档案</p>
      </div>
    </div>

    <div class="table-card">
      <h2 class="table-title">提交补充材料</h2>
      <div class="form-grid">
        <div class="form-row">
          <label class="form-label"><i>*</i>材料类型</label>
          <select class="form-select" v-model="form.type">
            <option v-for="t in MATERIAL_TYPES" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
        <div class="form-row">
          <label class="form-label"><i>*</i>材料名称</label>
          <input class="form-input" v-model.trim="form.name" type="text" placeholder="如：数学建模竞赛一等奖证书" />
        </div>
        <div class="form-row is-full">
          <label class="form-label">选择文件</label>
          <input class="form-file" type="file" @change="handleFileChange" />
          <span class="file-tip">{{ form.fileName || '未选择文件（演示可不选）' }}</span>
        </div>
        <div class="form-row is-full">
          <label class="form-label">说明</label>
          <input class="form-input" v-model.trim="form.note" type="text" placeholder="补充说明（选填）" />
        </div>
        <div class="form-actions">
          <!-- 新增：草稿暂存（原提交按钮与表单字段保持不变） -->
          <button class="draft-btn" @click="handleSaveDraft">保存草稿</button>
          <button class="submit-btn" @click="handleSubmit">提交材料</button>
        </div>
        <p v-if="formError" class="form-error">{{ formError }}</p>
      </div>
    </div>

    <!-- 新增：材料草稿区 -->
    <div class="table-card">
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">材料草稿</h2>
          <span class="result-tip">共 {{ myDrafts.length }} 条</span>
        </div>
        <p class="perm-tip">草稿可继续编辑，提交后才进入审核流程</p>
      </div>
      <div class="table-wrap">
        <table class="material-table">
          <thead>
            <tr>
              <th>草稿编号</th>
              <th>材料类型</th>
              <th>材料名称</th>
              <th>文件名</th>
              <th>保存时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in myDrafts" :key="row.draftId" class="material-row">
              <td class="cell-no">{{ row.draftId }}</td>
              <td>{{ row.type }}</td>
              <td>{{ row.name }}</td>
              <td>{{ row.fileName || '—' }}</td>
              <td class="cell-time">{{ row.time }}</td>
              <td>
                <button class="mini-btn" @click="editDraft(row)">编辑</button>
                <button class="mini-btn is-submit" @click="submitDraftRecord(row)">提交</button>
                <button class="mini-btn is-delete" @click="deleteDraftRecord(row)">删除</button>
              </td>
            </tr>
            <tr v-if="myDrafts.length === 0">
              <td colspan="6" class="empty-cell">暂无材料草稿，可在上方表单点击「保存草稿」</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 新增：批量上传 -->
    <div class="table-card">
      <h2 class="table-title">批量上传</h2>
      <div class="form-grid">
        <div class="form-row">
          <label class="form-label">材料类型</label>
          <select class="form-select" v-model="batchForm.type">
            <option v-for="t in MATERIAL_TYPES" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
        <div class="form-row">
          <label class="form-label">选择文件</label>
          <input class="form-file" type="file" multiple @change="handleBatchFileChange" />
        </div>
        <div class="form-row is-full">
          <label class="form-label">说明</label>
          <input class="form-input" v-model.trim="batchForm.note" type="text" placeholder="批量上传说明（选填）" />
        </div>
        <div class="form-actions">
          <span class="file-tip">已选择 {{ batchFiles.length }} 个文件</span>
          <button class="submit-btn" @click="handleBatchSubmit">批量提交</button>
        </div>
        <p v-if="batchError" class="form-error">{{ batchError }}</p>
      </div>
    </div>

    <!-- 新增：已提交材料按类型分组 -->
    <div class="table-card">
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">材料分类管理</h2>
          <span class="result-tip">按竞赛 / 实习 / 志愿 / 证书分组</span>
        </div>
      </div>
      <div class="tab-bar">
        <button
          v-for="c in CATEGORY_TABS"
          :key="c"
          class="tab-btn"
          :class="{ 'is-active': activeCategory === c }"
          @click="activeCategory = c"
        >{{ c }}</button>
      </div>
      <div class="category-list">
        <div v-for="row in groupedMaterials" :key="row.no" class="category-item">
          <div class="category-main">
            <span class="category-name">{{ row.name }}</span>
            <span class="category-type">{{ row.type }}</span>
            <span class="category-file">{{ row.fileName || '—' }}</span>
            <span class="category-time">{{ row.time }}</span>
          </div>
          <span class="status-tag" :class="statusClass(row.status)">{{ statusLabel(row.status) }}</span>
          <button class="mini-btn" @click="openPreview(row)">预览</button>
          <span v-if="row.status === '驳回'" class="reject-reason" :title="row.rejectReason">
            驳回备注：{{ row.rejectReason || '—' }}
          </span>
        </div>
        <p v-if="groupedMaterials.length === 0" class="empty-cell">暂无该分类材料</p>
      </div>
    </div>

    <div class="table-card">
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">我的提交记录</h2>
          <span class="result-tip">共 {{ myMaterials.length }} 条</span>
        </div>
        <p class="perm-tip">状态由管理员审核，学生端只读</p>
      </div>
      <div class="table-wrap">
        <table class="material-table">
          <thead>
            <tr>
              <th>材料编号</th>
              <th>材料类型</th>
              <th>材料名称</th>
              <th>文件名</th>
              <th>说明</th>
              <th>提交时间</th>
              <th>状态</th>
              <th>驳回备注</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in myMaterials" :key="row.no" class="material-row">
              <td class="cell-no">{{ row.no }}</td>
              <td>{{ row.type }}</td>
              <td>{{ row.name }}</td>
              <td>{{ row.fileName || '—' }}</td>
              <td class="cell-detail" :title="row.note">{{ row.note || '—' }}</td>
              <td class="cell-time">{{ row.time }}</td>
              <td><span class="status-tag" :class="statusClass(row.status)">{{ statusLabel(row.status) }}</span></td>
              <td class="cell-detail" :title="row.rejectReason">{{ row.rejectReason || '—' }}</td>
              <td><button class="mini-btn" @click="openPreview(row)">预览</button></td>
            </tr>
            <tr v-if="myMaterials.length === 0">
              <td colspan="9" class="empty-cell">暂无补充材料提交记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 新增：材料附件预览弹窗 -->
    <Transition name="modal-fade">
      <div v-if="previewVisible" class="modal-mask" @click.self="previewVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">附件预览</h3>
            <button class="modal-close" title="关闭" @click="previewVisible = false">✕</button>
          </div>
          <div class="modal-body" v-if="previewRow">
            <p class="preview-name">{{ previewRow.name }} · {{ previewRow.fileName || '无附件' }}</p>
            <img
              v-if="previewRow.previewUrl"
              class="preview-img"
              :src="previewRow.previewUrl"
              :alt="previewRow.name"
            />
            <p v-else class="preview-empty">该材料没有可预览的附件（演示提交未选择文件）</p>
            <p v-if="previewRow.status === '驳回'" class="preview-reject">驳回备注：{{ previewRow.rejectReason || '—' }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn" @click="previewVisible = false">关闭</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 学生端材料提交逻辑（前端 mock）：
 * - 原有提交表单字段与提交行为保持不变，仅在其之上追加草稿、分类、批量、预览、历史能力
 * - 身份源：readCurrentUser()；姓名取 owner，不用学号顶替
 * - 所有记录通过 getMyRecords 按 owner + studentNo 行级过滤，只见本人数据
 */
import { ref, computed, onMounted } from 'vue'
import { readCurrentUser } from '../mock/currentUser'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const MATERIAL_TYPES = ['竞赛证书', '实践报告', '志愿证明', '实习证明']
const CATEGORY_TABS = ['全部', '竞赛', '实习', '志愿', '证书']

/** 当前登录学生 */
const currentUserInfo = computed(() => readCurrentUser())
/** 展示姓名 */
const currentName = computed(() => (currentUserInfo.value ? currentUserInfo.value.owner : '同学'))

/** 我的补充材料记录 / 草稿（后端按学号行级过滤） */
const myMaterials = ref([])
const myDrafts = ref([])

const loadMaterials = async () => {
  try { myMaterials.value = (await request.get('/materials')).list || []; } catch (e) { showToast(e.message || '加载材料失败', 'error'); }
}
const loadDrafts = async () => {
  try { myDrafts.value = (await request.get('/materials/drafts')).list || []; } catch (e) { showToast(e.message || '加载草稿失败', 'error'); }
}
onMounted(() => { loadMaterials(); loadDrafts(); })

/* ---------- 原有提交表单（字段保持不变） ---------- */
const form = ref({ type: MATERIAL_TYPES[0], name: '', fileName: '', note: '', draftId: '', previewUrl: '' })
const formError = ref('')

/** 状态展示：待审核在界面统一显示为「待审」 */
const statusLabel = (status) => ({ 待审核: '待审', 通过: '通过', 驳回: '驳回' }[status] || status)
const statusClass = (status) =>
  ({ 待审核: 'is-pending', 通过: 'is-passed', 驳回: 'is-rejected' }[status] || '')

/**
 * 材料分类：按类型关键字归入竞赛 / 实习 / 志愿 / 证书
 * @param {string} type 材料类型
 * @returns {string} 分类名
 */
const categoryOf = (type) => {
  const t = String(type || '')
  if (t.includes('竞赛')) return '竞赛'
  if (t.includes('志愿')) return '志愿'
  if (t.includes('实习') || t.includes('实践')) return '实习'
  if (t.includes('证书')) return '证书'
  return '证书'
}

/** 当前分类 */
const activeCategory = ref('全部')
/** 按分类过滤后的材料 */
const groupedMaterials = computed(() =>
  activeCategory.value === '全部'
    ? myMaterials.value
    : myMaterials.value.filter((m) => categoryOf(m.type) === activeCategory.value)
)

/** 读取文件预览 Data URL（演示限制 1MB，超限不写 localStorage） */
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

/** 文件选择：保留原文件名逻辑，并额外生成可预览附件 */
const handleFileChange = async (event) => {
  const file = event.target.files && event.target.files[0]
  form.value.fileName = file ? file.name : ''
  form.value.previewUrl = await readPreview(file)
}

/** 提交材料（调用后端接口） */
const handleSubmit = async () => {
  if (!currentUserInfo.value) { showToast('请先登录', 'error'); return }
  if (!form.value.name) { formError.value = '请填写材料名称'; return }
  formError.value = ''
  try {
    const record = await request.post('/materials', { ...form.value })
    showToast(`材料已提交（${record.no}），状态：待审核`, 'success')
    form.value = { type: MATERIAL_TYPES[0], name: '', fileName: '', note: '', draftId: '', previewUrl: '' }
    await loadMaterials()
  } catch (e) {
    formError.value = e.message || '提交失败'
  }
}

/* ---------- 新增：材料草稿 ---------- */
/** 保存草稿（名称可留空，后续继续编辑） */
const handleSaveDraft = async () => {
  if (!currentUserInfo.value) { showToast('请先登录', 'error'); return }
  try {
    const draft = await request.post('/materials/drafts', { ...form.value })
    form.value.draftId = draft.draftId
    showToast(`草稿已保存（${draft.draftId}）`, 'success')
    await loadDrafts()
  } catch (e) {
    showToast(e.message || '保存草稿失败', 'error')
  }
}

/** 将草稿载回表单继续编辑 */
const editDraft = (row) => {
  form.value = {
    type: row.type,
    name: row.name,
    fileName: row.fileName || '',
    note: row.note || '',
    draftId: row.draftId,
    previewUrl: row.previewUrl || ''
  }
  formError.value = ''
  showToast('草稿已载入表单，可继续编辑', 'success')
}

/** 删除草稿 */
const deleteDraftRecord = async (row) => {
  try {
    await request.delete(`/materials/drafts/${row.draftId}`)
    if (form.value.draftId === row.draftId) form.value.draftId = ''
    showToast('草稿已删除', 'success')
    await loadDrafts()
  } catch (e) {
    showToast(e.message || '删除草稿失败', 'error')
  }
}

/** 将草稿直接提交为正式材料 */
const submitDraftRecord = async (row) => {
  try {
    const record = await request.post(`/materials/drafts/${row.draftId}/submit`)
    if (form.value.draftId === row.draftId) form.value.draftId = ''
    showToast(`草稿已提交（${record.no}），状态：待审核`, 'success')
    await loadDrafts()
    await loadMaterials()
  } catch (e) {
    showToast(e.message || '提交草稿失败', 'error')
  }
}

/* ---------- 新增：批量上传 ---------- */
const batchForm = ref({ type: MATERIAL_TYPES[0], note: '' })
const batchFiles = ref([])
const batchError = ref('')

/** 多选文件：逐个读取文件名与预览图 */
const handleBatchFileChange = async (event) => {
  const files = Array.from((event.target.files || []))
  batchFiles.value = await Promise.all(
    files.map(async (file) => ({ name: file.name, previewUrl: await readPreview(file) }))
  )
}

/** 批量提交 */
const handleBatchSubmit = async () => {
  if (!currentUserInfo.value) { showToast('请先登录', 'error'); return }
  if (batchFiles.value.length === 0) { batchError.value = '请先选择至少一个文件'; return }
  batchError.value = ''
  try {
    const result = await request.post('/materials/batch', { ...batchForm.value, files: batchFiles.value })
    showToast(`已批量提交 ${result.count} 份材料，状态：待审核`, 'success')
    batchFiles.value = []
    batchForm.value = { type: MATERIAL_TYPES[0], note: '' }
    await loadMaterials()
  } catch (e) {
    batchError.value = e.message || '批量提交失败'
  }
}

/* ---------- 新增：附件预览弹窗 ---------- */
const previewVisible = ref(false)
const previewRow = ref(null)

/** 打开预览（记录已按本人过滤） */
const openPreview = (row) => {
  previewRow.value = row
  previewVisible.value = true
}
</script>

<style scoped>
.student-materials {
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
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.form-row.is-full {
  grid-column: 1 / -1;
}

.form-label {
  flex: none;
  width: 76px;
  font-size: 13px;
  color: #6e83a0;
  text-align: right;
}

.form-label i {
  color: #d66a6a;
  font-style: normal;
}

.form-input,
.form-select {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
}

.form-input:focus,
.form-select:focus {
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

.material-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.material-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.material-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.material-table tr:last-child td {
  border-bottom: none;
}

.material-row:hover {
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
  color: #c99a4b;
  background: #faf3e6;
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

.status-tag.is-rejected {
  color: #d66a6a;
  background: #fbecec;
}

.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 30px 0 !important;
}

/* 草稿按钮与小操作按钮 */
.draft-btn {
  padding: 8px 18px;
  font-size: 13px;
  color: #6e83a0;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
}

.draft-btn:hover {
  color: #5d87b5;
  border-color: #5d87b5;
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

.mini-btn.is-submit {
  color: #4d8a6d;
  border-color: #bcdcc9;
}

.mini-btn.is-delete {
  color: #d66a6a;
  border-color: #f0d3d3;
}

.mini-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 材料分类管理 */
.tab-bar {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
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

.category-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.category-item {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 14px;
  background: #f7fafd;
  border: 1px solid #eaf1f8;
  border-radius: 8px;
}

.category-main {
  flex: 1;
  min-width: 240px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.category-name {
  font-size: 13px;
  font-weight: 600;
  color: #2c3e50;
}

.category-type {
  padding: 1px 8px;
  font-size: 12px;
  color: #5d87b5;
  background: #eaf1f8;
  border-radius: 9px;
}

.category-file,
.category-time {
  font-size: 12px;
  color: #8496a9;
}

.reject-reason {
  flex-basis: 100%;
  font-size: 12px;
  color: #d66a6a;
}

/* 附件预览弹窗 */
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

.preview-name {
  margin: 0 0 12px;
  font-size: 13px;
  color: #2c3e50;
}

.preview-img {
  display: block;
  width: 100%;
  max-height: 420px;
  object-fit: contain;
  background: #f7fafd;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.preview-empty {
  padding: 32px;
  text-align: center;
  font-size: 13px;
  color: #a6b4c4;
  background: #f7fafd;
  border-radius: 8px;
}

.preview-reject {
  margin: 12px 0 0;
  padding: 10px 12px;
  font-size: 12px;
  color: #d66a6a;
  background: #fbecec;
  border-radius: 6px;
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
