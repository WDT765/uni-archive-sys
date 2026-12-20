<template>
  <!--
    TeacherMaterialReview.vue：教师端 → 补充材料审核
    - 权限：仅 teacher 角色，数据严格限定在 taughtClasses（计科2201班 / 计科2403班）
    - 功能：顶部统计卡（待审/通过/驳回）+ 四级筛选 + 材料列表（含附件预览）+ 审批弹窗
    - 审批状态变更通过 teacherWorkspace.reviewMaterial 写入 localStorage，
      同时同步到 localStorage['studentWorkspace']，学生端材料提交页面可实时看到审批结果
    - 教师只能审核学生主动上传的补充材料，不能新增/删除原始档案
  -->
  <div class="teacher-material">
    <!-- ========== 页面标题 ========== -->
    <div class="page-header">
      <div class="header-left">
        <h1 class="page-title">学生材料审核</h1>
        <p class="page-sub">仅展示任教班级（{{ taughtClassesText }}）学生提交的补充材料</p>
      </div>
      <!-- 统计卡：待审核 / 已通过 / 已驳回 -->
      <div class="stats-inline">
        <div class="stat-chip is-pending" @click="filterStatus = '待审核'">
          <span class="chip-num">{{ pendingCount }}</span>
          <span class="chip-label">待审核</span>
        </div>
        <div class="stat-chip is-done" @click="filterStatus = '通过'">
          <span class="chip-num">{{ approvedCount }}</span>
          <span class="chip-label">已通过</span>
        </div>
        <div class="stat-chip is-reject" @click="filterStatus = '驳回'">
          <span class="chip-num">{{ rejectedCount }}</span>
          <span class="chip-label">已驳回</span>
        </div>
      </div>
    </div>

    <!-- ========== 筛选 ========== -->
    <div class="filter-bar">
      <div class="filter-item">
        <label class="filter-label">班级</label>
        <select class="filter-select" v-model="filterClass">
          <option value="">全部班级</option>
          <option v-for="cls in taughtClasses" :key="cls" :value="cls">{{ cls }}</option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">材料类型</label>
        <select class="filter-select" v-model="filterType">
          <option value="">全部类型</option>
          <option value="竞赛证书">竞赛证书</option>
          <option value="实践报告">实践报告</option>
          <option value="志愿证明">志愿证明</option>
          <option value="实习证明">实习证明</option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">审核状态</label>
        <select class="filter-select" v-model="filterStatus">
          <option value="">全部状态</option>
          <option value="待审核">待审核</option>
          <option value="通过">通过</option>
          <option value="驳回">驳回</option>
        </select>
      </div>
      <div class="filter-item">
        <label class="filter-label">搜索</label>
        <input class="filter-input" type="text" v-model.trim="keyword" placeholder="学生姓名 / 学号" />
      </div>
      <button class="reset-btn" type="button" @click="resetFilter">重置</button>
    </div>

    <!-- ========== 材料表格 ========== -->
    <div class="table-card">
      <div class="card-head">
        <h2 class="table-title">材料列表</h2>
        <span class="result-tip">共 {{ filteredMaterials.length }} 条</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>班级</th>
              <th>学生姓名</th>
              <th>学号</th>
              <th>材料类型</th>
              <th>材料名称</th>
              <th>提交时间</th>
              <th>材料附件</th>
              <th>审核状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredMaterials" :key="row.no" class="data-row">
              <td>{{ display(row.className) }}</td>
              <td class="cell-owner">{{ display(row.owner) }}</td>
              <td class="cell-no">{{ display(row.studentNo) }}</td>
              <td><span class="type-tag">{{ display(row.type) }}</span></td>
              <td class="cell-name">{{ display(row.name) }}</td>
              <td class="cell-time">{{ display(row.submitTime) }}</td>
              <td class="cell-file">
                <button
                  v-if="row.previewUrl"
                  class="preview-btn"
                  type="button"
                  @click="openPreview(row)"
                  title="点击预览附件"
                >
                  <span class="file-ico">📎</span>{{ display(row.fileName) }}
                </button>
                <span v-else class="cell-reviewed">—</span>
              </td>
              <td>
                <span class="status-tag" :class="statusClass(row.status)">{{ display(row.status) }}</span>
              </td>
              <td>
                <template v-if="row.status === '待审核'">
                  <button class="op-btn" type="button" @click="openReview(row)">审核</button>
                </template>
                <span v-else-if="row.status === '驳回'" class="cell-reviewed" :title="display(row.rejectReason)">
                  已驳回
                </span>
                <span v-else class="cell-reviewed">已通过</span>
              </td>
            </tr>
            <tr v-if="filteredMaterials.length === 0">
              <td colspan="9" class="empty-cell">暂无补充材料记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 审核弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="modalVisible" class="modal-mask" @click.self="modalVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">审核补充材料</h3>
            <button class="modal-close" title="关闭" @click="modalVisible = false">✕</button>
          </div>
          <div class="modal-body" v-if="currentMaterial">
            <div class="material-info">
              <p><strong>学生：</strong>{{ display(currentMaterial.owner) }}（{{ display(currentMaterial.studentNo) }}）· {{ display(currentMaterial.className) }}</p>
              <p><strong>类型 / 名称：</strong>{{ display(currentMaterial.type) }} · {{ display(currentMaterial.name) }}</p>
              <p><strong>附件：</strong>{{ display(currentMaterial.fileName) }}</p>
              <p class="note-block">
                <strong>学生备注：</strong>{{ display(currentMaterial.note) }}
              </p>
              <!-- 驳回时显示已有备注 -->
              <p v-if="currentMaterial.status === '驳回' && currentMaterial.rejectReason" class="note-block is-reject">
                <strong>上次驳回原因：</strong>{{ display(currentMaterial.rejectReason) }}
              </p>
            </div>
            <label class="form-label">
              {{ approveMode === 'approve' ? '审核说明（可选）' : '驳回原因（必填）' }}
            </label>
            <textarea
              class="form-textarea"
              v-model.trim="remark"
              rows="3"
              :placeholder="approveMode === 'approve' ? '请填写审核说明（可选）' : '请填写驳回原因，将同步给学生'"
            ></textarea>
            <p v-if="formError" class="form-error">{{ formError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="modalVisible = false">取消</button>
            <button
              class="modal-btn is-reject"
              :disabled="approveMode !== 'reject'"
              @click="submitReview('reject')"
            >驳回</button>
            <button
              class="modal-btn"
              :disabled="approveMode !== 'approve'"
              @click="submitReview('approve')"
            >通过</button>
          </div>
          <div class="modal-switch">
            <button
              class="switch-btn"
              :class="{ 'is-active': approveMode === 'approve' }"
              type="button"
              @click="approveMode = 'approve'; formError = ''"
            >✅ 通过</button>
            <button
              class="switch-btn"
              :class="{ 'is-active': approveMode === 'reject' }"
              type="button"
              @click="approveMode = 'reject'; formError = ''"
            >❌ 驳回</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== 附件预览弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="previewVisible" class="modal-mask" @click.self="previewVisible = false">
        <div class="modal-box preview-box">
          <div class="modal-header">
            <h3 class="modal-title">附件预览 · {{ display(previewMaterial?.fileName) }}</h3>
            <button class="modal-close" title="关闭" @click="previewVisible = false">✕</button>
          </div>
          <div class="modal-body preview-body">
            <img
              v-if="previewMaterial?.previewUrl"
              :src="previewMaterial.previewUrl"
              :alt="previewMaterial.name"
              class="preview-img"
            />
            <div v-else class="preview-fallback">
              <p class="fallback-ico">📄</p>
              <p>附件预览暂不支持此文件类型</p>
              <p class="fallback-name">{{ display(previewMaterial?.fileName) }}</p>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 教师端学生材料审核逻辑（后端联调版）
 * - 列表与审核均走后端接口；可见范围由后端按任教班级过滤
 */
import { ref, computed, onMounted } from 'vue'
import request from '../../utils/request.js'
import { showToast } from '../../utils/message.js'

const display = (v) => (v === undefined || v === null || v === '' ? '—' : v)

/** 当前教师（登录态） */
const teacher = computed(() => {
  try { return JSON.parse(localStorage.getItem('currentTeacher') || '{}'); } catch (error) { return {}; }
})
/** 任教班级数组 */
const taughtClasses = computed(() => Array.isArray(teacher.value.taughtClasses) ? teacher.value.taughtClasses : [])
/** 任教班级（展示用） */
const taughtClassesText = computed(() => taughtClasses.value.join('、') || '—')

/** 材料列表：后端已按任教班级过滤 */
const materials = ref([])
const loadList = async () => {
  try { materials.value = (await request.get('/materials')).list || []; } catch (e) { showToast(e.message || '加载材料失败', 'error'); }
}
onMounted(loadList)

/* ========== 统计 ========== */
const pendingCount = computed(() => materials.value.filter((m) => m.status === '待审核').length)
const approvedCount = computed(() => materials.value.filter((m) => m.status === '通过').length)
const rejectedCount = computed(() => materials.value.filter((m) => m.status === '驳回').length)

/* ========== 筛选 ========== */
const filterClass = ref('')
const filterType = ref('')
const filterStatus = ref('')
const keyword = ref('')

const filteredMaterials = computed(() => {
  let list = [...materials.value]
  if (filterClass.value) list = list.filter((m) => m.className === filterClass.value)
  if (filterType.value) list = list.filter((m) => m.type === filterType.value)
  if (filterStatus.value) list = list.filter((m) => m.status === filterStatus.value)
  const kw = keyword.value.trim()
  if (kw) list = list.filter((m) =>
    (m.owner && m.owner.includes(kw)) || (m.studentNo && m.studentNo.includes(kw))
  )
  list.sort((a, b) => (b.submitTime || '').localeCompare(a.submitTime || ''))
  return list
})

const resetFilter = () => { filterClass.value = ''; filterType.value = ''; filterStatus.value = ''; keyword.value = '' }

/** 状态颜色类 */
const statusClass = (status) => {
  switch (status) {
    case '待审核': return 'is-pending'
    case '通过': return 'is-done'
    case '驳回': return 'is-reject'
    default: return ''
  }
}

/* ========== 审核弹窗 ========== */
const modalVisible = ref(false)
const currentMaterial = ref(null)
const approveMode = ref('approve')
const remark = ref('')
const formError = ref('')

const openReview = (row) => {
  currentMaterial.value = row
  approveMode.value = 'approve'
  remark.value = ''
  formError.value = ''
  modalVisible.value = true
}

const submitReview = async (action) => {
  if (action === 'reject' && !remark.value.trim()) {
    formError.value = '请填写驳回原因'
    return
  }
  try {
    await request.put(`/materials/${currentMaterial.value.no}/review`, {
      action,
      reason: remark.value.trim()
    })
    showToast(
      `材料已${action === 'approve' ? '通过' : '驳回'}，已同步通知学生`,
      action === 'approve' ? 'success' : 'info'
    )
    modalVisible.value = false
    await loadList()
  } catch (e) {
    formError.value = e.message || '审核失败，材料状态可能已变更'
  }
}

/* ========== 附件预览弹窗 ========== */
const previewVisible = ref(false)
const previewMaterial = ref(null)

const openPreview = (row) => {
  previewMaterial.value = row
  previewVisible.value = true
}
</script>

<style scoped>
.teacher-material { display: flex; flex-direction: column; gap: 16px; max-width: 1200px; }

/* === 页面标题 + 统计卡 === */
.page-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 22px 28px; gap: 20px;
  background: linear-gradient(135deg, #6e94bd 0%, #5d87b5 55%, #4f7aa8 100%);
  border-radius: 10px; color: #fff;
  box-shadow: 0 4px 18px rgba(93, 135, 181, 0.25);
}
.header-left { flex: 1; min-width: 0; }
.page-title { margin: 0 0 6px; font-size: 19px; font-weight: 600; }
.page-sub { margin: 0; font-size: 13px; opacity: 0.9; }

.stats-inline { display: flex; gap: 12px; flex-shrink: 0; }
.stat-chip {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 10px 22px; min-width: 90px;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 8px; cursor: pointer;
  backdrop-filter: blur(4px);
  transition: all 0.15s;
}
.stat-chip:hover { background: rgba(255, 255, 255, 0.28); transform: translateY(-1px); }
.chip-num { font-size: 24px; font-weight: 600; line-height: 1; }
.chip-label { font-size: 11px; opacity: 0.9; margin-top: 3px; }
.stat-chip.is-pending { border-color: rgba(255, 235, 190, 0.5); }
.stat-chip.is-done { border-color: rgba(200, 240, 210, 0.5); }
.stat-chip.is-reject { border-color: rgba(255, 200, 200, 0.5); }

/* === 筛选栏 === */
.filter-bar { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 14px; padding: 18px 22px; background: #fff; border: 1px solid #e3eaf2; border-radius: 10px; }
.filter-item { display: flex; flex-direction: column; gap: 4px; }
.filter-label { font-size: 12px; color: #8496a9; }
.filter-select, .filter-input { padding: 7px 10px; font-size: 13px; color: #2c3e50; border: 1px solid #cfdce9; border-radius: 6px; outline: none; min-width: 160px; }
.filter-select:focus, .filter-input:focus { border-color: #5d87b5; }
.reset-btn { padding: 7px 18px; font-size: 13px; color: #5d87b5; background: #fff; border: 1px solid #cfdce9; border-radius: 6px; cursor: pointer; }
.reset-btn:hover { color: #fff; background: #5d87b5; border-color: #5d87b5; }

/* === 表格 === */
.table-card { padding: 20px 24px; background: #fff; border: 1px solid #e3eaf2; border-radius: 10px; }
.card-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.table-title { margin: 0; font-size: 15px; font-weight: 600; color: #2b4a6f; }
.result-tip { font-size: 12px; color: #8496a9; }

.table-wrap { overflow-x: auto; border: 1px solid #e3eaf2; border-radius: 8px; }
.data-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.data-table th { padding: 11px 12px; text-align: left; font-weight: 500; font-size: 12px; color: #6e83a0; background: #f2f5f9; border-bottom: 1px solid #e3eaf2; white-space: nowrap; }
.data-table td { padding: 11px 12px; color: #2c3e50; border-bottom: 1px solid #eef3f8; vertical-align: middle; }
.data-row:hover { background: #f7fafd; }

.cell-no { color: #5d87b5; font-family: monospace; font-size: 12px; }
.cell-owner { color: #5d87b5; font-weight: 500; }
.cell-name { color: #2b4a6f; font-weight: 500; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cell-time { color: #8496a9; white-space: nowrap; font-size: 12px; }
.cell-reviewed { font-size: 12px; color: #a6b4c4; }
.cell-file { max-width: 200px; }

.type-tag { display: inline-block; padding: 2px 8px; font-size: 11px; color: #5d87b5; background: #eaf1f8; border-radius: 4px; }

/* 附件预览按钮 */
.preview-btn {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 10px; font-size: 12px; color: #5d87b5;
  background: #eaf1f8; border: 1px solid #d4e2f0; border-radius: 4px;
  cursor: pointer; white-space: nowrap; max-width: 190px;
}
.preview-btn:hover { background: #5d87b5; color: #fff; border-color: #5d87b5; }
.file-ico { font-size: 13px; }

.status-tag { display: inline-block; padding: 2px 10px; font-size: 12px; border-radius: 10px; white-space: nowrap; }
.status-tag.is-pending { color: #c99a4b; background: #faf3e6; }
.status-tag.is-done { color: #4d8a6d; background: #e8f4ec; }
.status-tag.is-reject { color: #d66a6a; background: #faecec; }

.op-btn { padding: 4px 12px; font-size: 12px; color: #fff; background: #5d87b5; border: none; border-radius: 4px; cursor: pointer; }
.op-btn:hover { background: #4f7aa8; }

.empty-cell { text-align: center; color: #a6b4c4; padding: 30px 0 !important; }

/* === 通用弹窗 === */
.modal-mask { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(43, 74, 111, 0.4); z-index: 1000; }
.modal-box { width: 520px; max-width: 92vw; background: #fff; border-radius: 10px; box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25); }
.modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid #eef3f8; }
.modal-title { margin: 0; font-size: 15px; color: #2b4a6f; }
.modal-close { padding: 0; font-size: 14px; color: #a6b4c4; background: none; border: none; cursor: pointer; }
.modal-body { padding: 18px 20px; }
.material-info { font-size: 13px; color: #4a5b70; margin-bottom: 14px; line-height: 1.7; }
.material-info p { margin: 4px 0; }
.note-block { padding: 8px 10px; background: #f7fafd; border-left: 3px solid #5d87b5; border-radius: 4px; }
.note-block.is-reject { border-left-color: #d66a6a; background: #fdf5f5; }
.form-label { display: block; margin-bottom: 6px; font-size: 13px; color: #6e83a0; }
.form-textarea { width: 100%; padding: 8px 10px; font-size: 13px; color: #2c3e50; border: 1px solid #cfdce9; border-radius: 6px; outline: none; resize: vertical; font-family: inherit; line-height: 1.6; box-sizing: border-box; }
.form-textarea:focus { border-color: #5d87b5; }
.form-error { margin: 6px 0 0; font-size: 12px; color: #d66a6a; }
.modal-footer { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 20px; border-top: 1px solid #eef3f8; }
.modal-btn { padding: 7px 20px; font-size: 13px; color: #fff; background: #5d87b5; border: 1px solid #5d87b5; border-radius: 6px; cursor: pointer; }
.modal-btn.is-plain { color: #5d87b5; background: #fff; border-color: #cfdce9; }
.modal-btn.is-reject { color: #d66a6a; background: #fff; border-color: #d66a6a; }
.modal-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.modal-switch { display: flex; gap: 8px; padding: 0 20px 14px; }
.switch-btn { flex: 1; padding: 6px 0; font-size: 12px; background: #f2f5f9; border: 1px solid #e3eaf2; border-radius: 4px; cursor: pointer; color: #6e83a0; }
.switch-btn.is-active { background: #eaf1f8; border-color: #5d87b5; color: #5d87b5; }
.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.2s; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }

/* === 附件预览弹窗 === */
.preview-box { width: 640px; max-width: 94vw; }
.preview-body { text-align: center; max-height: 70vh; overflow: auto; background: #f7fafd; padding: 16px; }
.preview-img { max-width: 100%; max-height: 60vh; border-radius: 6px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08); }
.preview-fallback { padding: 40px 20px; color: #8496a9; font-size: 13px; }
.fallback-ico { font-size: 48px; margin: 0 0 10px; }
.fallback-name { font-family: monospace; font-size: 12px; margin-top: 6px; }
</style>
