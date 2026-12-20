<template>
  <!--
    StudentArchive.vue：学生端 → 我的档案（后端行级过滤，只读 + 补充材料）
    - 个人信息来自 /api/auth/profile，缺失显示「—」，姓名绝不拿学号顶替
    - 档案列表由 /api/archive 按 student_no 过滤，学生不能查看或修改他人档案
    - 按学籍/成绩/奖惩/党团/体检分组标签展示，支持 fileUrl 材料在线预览
    - 补充材料通过 /api/materials 提交（待审核），不改动任何已归档档案
  -->
  <div class="student-archive">
    <!-- ========== 基础信息 ========== -->
    <div class="table-card profile-card">
      <div class="profile-head">
        <h2 class="table-title">学籍档案 · 基础信息</h2>
        <span class="readonly-tag">只读，不可编辑</span>
      </div>
      <div class="profile-grid">
        <div class="profile-item">
          <span class="profile-label">姓名</span>
          <span class="profile-value is-name">{{ studentInfo.name }}</span>
        </div>
        <div class="profile-item">
          <span class="profile-label">学号</span>
          <span class="profile-value is-no">{{ studentInfo.studentNo }}</span>
        </div>
        <div class="profile-item">
          <span class="profile-label">性别</span>
          <span class="profile-value">{{ studentInfo.gender }}</span>
        </div>
        <div class="profile-item">
          <span class="profile-label">院系</span>
          <span class="profile-value">{{ studentInfo.college }}</span>
        </div>
        <div class="profile-item">
          <span class="profile-label">专业</span>
          <span class="profile-value">{{ studentInfo.major }}</span>
        </div>
        <div class="profile-item">
          <span class="profile-label">班级</span>
          <span class="profile-value">{{ studentInfo.className }}</span>
        </div>
        <div class="profile-item">
          <span class="profile-label">入学时间</span>
          <span class="profile-value">{{ studentInfo.enrollDate }}</span>
        </div>
      </div>
    </div>

    <!-- ========== 本人档案（按类型分组） ========== -->
    <div class="table-card record-card">
      <div class="tab-bar">
        <button
          v-for="t in ARCHIVE_TYPES"
          :key="t"
          class="tab-btn"
          :class="{ 'is-active': activeType === t }"
          @click="activeType = t"
        >{{ t }}</button>
        <!-- 新增：借阅记录标签（原有五个标签保持不变） -->
        <button
          class="tab-btn"
          :class="{ 'is-active': activeType === '借阅记录' }"
          @click="activeType = '借阅记录'"
        >借阅记录</button>
      </div>

      <!-- 新增：档案检索与筛选（不改变原有标签数据） -->
      <div v-if="activeType !== '借阅记录'" class="archive-filter">
        <input
          class="filter-input"
          v-model.trim="searchForm.keyword"
          type="text"
          placeholder="按档案编号 / 档案名称检索"
        />
        <select class="filter-select" v-model="searchForm.archiveType">
          <option value="">全部档案类型</option>
          <option v-for="t in ARCHIVE_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>
        <select class="filter-select" v-model="searchForm.status">
          <option value="">全部归档状态</option>
          <option v-for="s in STATUS_OPTIONS" :key="s" :value="s">{{ s }}</option>
        </select>
        <button class="reset-btn" @click="resetSearch">重置</button>
      </div>

      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">{{ activeType === '借阅记录' ? '借阅记录' : activeType }}</h2>
          <span class="result-tip">共 {{ activeType === '借阅记录' ? 3 : currentRows.length }} 条</span>
        </div>
        <div class="header-actions">
          <!-- 新增：我的收藏子项，快速调出收藏档案 -->
          <button
            v-if="activeType !== '借阅记录'"
            class="fav-filter-btn"
            :class="{ 'is-active': favoritesOnly }"
            @click="favoritesOnly = !favoritesOnly"
          >我的收藏（{{ favoriteNos.length }}）</button>
          <p class="perm-tip">仅展示本人档案，不可编辑或修改</p>
        </div>
      </div>

      <!-- 新增：借阅记录标签内容 -->
      <ArchiveBorrowRecords v-if="activeType === '借阅记录'" :user="currentUserInfo" />

      <div v-else class="table-wrap">
        <table class="record-table">
          <thead>
            <tr>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>类型</th>
              <th>上传时间</th>
              <th>状态</th>
              <th>备注</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in currentRows" :key="row.archiveNo" class="record-row">
              <td class="cell-no">{{ row.archiveNo }}</td>
              <td class="cell-name">{{ row.archiveName }}</td>
              <td>{{ row.archiveType }}</td>
              <td class="cell-time">{{ row.createTime || '—' }}</td>
              <td><span class="status-tag">{{ row.status }}</span></td>
              <td class="cell-detail" :title="row.remark">{{ row.remark || '—' }}</td>
              <td>
                <button class="op-btn" @click="openPreview(row)">预览</button>
                <button class="op-btn" @click="downloadArchive(row)">下载</button>
                <button
                  class="op-btn fav-btn"
                  :class="{ 'is-faved': isFavorite(row) }"
                  @click="toggleFavorite(row)"
                >{{ isFavorite(row) ? '已收藏' : '收藏' }}</button>
              </td>
            </tr>
            <tr v-if="currentRows.length === 0">
              <td colspan="7" class="empty-cell">暂无本人{{ activeType }}记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 新增：档案完整性自检（只读辅助，缺失材料提醒） -->
    <ArchiveSelfCheck :archives="myArchives" :materials="myMaterials" />

    <!-- ========== 补充材料提交（只读档案之外的增量提交） ========== -->
    <div class="table-card material-card">
      <div class="card-head">
        <h2 class="table-title">补充材料</h2>
        <span class="readonly-tag">提交后状态：待审核，不改动已归档档案</span>
      </div>

      <div class="material-form">
        <div class="form-row">
          <label class="form-label"><i>*</i>材料类型</label>
          <select class="form-select" v-model="materialForm.type">
            <option v-for="t in MATERIAL_TYPES" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
        <div class="form-row">
          <label class="form-label"><i>*</i>材料名称</label>
          <input class="form-input" v-model.trim="materialForm.name" type="text" placeholder="如：数学建模竞赛一等奖证书" />
        </div>
        <div class="form-row">
          <label class="form-label">选择文件</label>
          <input class="form-file" type="file" @change="handleFileChange" />
          <span class="file-tip">{{ materialForm.fileName || '未选择文件（演示可不选）' }}</span>
        </div>
        <div class="form-row">
          <label class="form-label">说明</label>
          <input class="form-input" v-model.trim="materialForm.note" type="text" placeholder="补充说明（选填）" />
        </div>
        <div class="form-actions">
          <button class="submit-btn" @click="handleSubmitMaterial">提交补充材料</button>
        </div>
        <p v-if="formError" class="form-error">{{ formError }}</p>
      </div>

      <div class="list-header">
        <div class="list-header-left">
          <h3 class="sub-title">我的补充材料记录</h3>
          <span class="result-tip">共 {{ myMaterials.length }} 条</span>
        </div>
      </div>
      <div class="table-wrap">
        <table class="record-table">
          <thead>
            <tr>
              <th>材料编号</th>
              <th>材料类型</th>
              <th>材料名称</th>
              <th>文件名</th>
              <th>提交时间</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in myMaterials" :key="row.no" class="record-row">
              <td class="cell-no">{{ row.no }}</td>
              <td>{{ row.type }}</td>
              <td>{{ row.name }}</td>
              <td>{{ row.fileName || '—' }}</td>
              <td class="cell-time">{{ row.time }}</td>
              <td><span class="status-tag is-pending">{{ row.status }}</span></td>
            </tr>
            <tr v-if="myMaterials.length === 0">
              <td colspan="6" class="empty-cell">暂无补充材料记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 材料在线预览弹窗（只读） ========== -->
    <Transition name="modal-fade">
      <div v-if="previewVisible" class="modal-mask" @click.self="closePreview">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">档案材料预览（只读）</h3>
            <button class="modal-close" title="关闭" @click="closePreview">✕</button>
          </div>
          <div class="modal-body" v-if="currentArchive">
            <p class="preview-name">{{ currentArchive.archiveName }}</p>
            <img
              v-if="currentArchive.fileUrl"
              class="preview-img"
              :src="currentArchive.fileUrl"
              :alt="currentArchive.archiveName"
            />
            <p v-else class="preview-empty">该档案暂无可预览材料</p>
          </div>
          <div class="modal-footer">
            <button
              v-if="currentArchive"
              class="modal-btn is-secondary"
              @click="downloadArchive(currentArchive)"
            >{{ currentArchive.status === '已归档' ? '导出 PDF' : '下载说明' }}</button>
            <button class="modal-btn" @click="closePreview">关闭</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 学生端我的档案逻辑（后端联调版）
 * - 身份与基础信息：GET /api/auth/profile
 * - 本人档案：GET /api/archive（后端按 student_no 行级过滤）
 * - 收藏：GET/POST/DELETE /api/favorites
 * - 补充材料：GET/POST /api/materials
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'
import ArchiveSelfCheck from '../components/student/ArchiveSelfCheck.vue'
import ArchiveBorrowRecords from '../components/student/ArchiveBorrowRecords.vue'

const currentUserInfo = ref({})
const myArchives = ref([])
const myMaterials = ref([])
const favoriteNos = ref([])

/** 缺失值兜底 */
const display = (v) => (v === undefined || v === null || v === '' ? '—' : v)

/** 基础信息：来自后端身份接口 */
const studentInfo = computed(() => {
  const user = currentUserInfo.value || {}
  return {
    name: display(user.owner),
    studentNo: display(user.studentNo),
    gender: display(user.gender),
    college: display(user.department),
    major: display(user.major),
    className: display(user.className),
    enrollDate: display(user.enrollDate)
  }
})

const loadPage = async () => {
  try {
    const [profile, archiveData, materialData, favoriteData] = await Promise.all([
      request.get('/auth/profile'),
      request.get('/archive', { params: { page: 1, size: 1000 } }),
      request.get('/materials'),
      request.get('/favorites')
    ])
    currentUserInfo.value = profile || {}
    myArchives.value = archiveData.list || []
    myMaterials.value = materialData.list || []
    favoriteNos.value = (favoriteData.list || []).map((a) => a.archiveNo)
  } catch (e) {
    showToast(e.message || '加载我的档案失败', 'error')
  }
}
onMounted(loadPage)

/* ---------- 本人档案：类型分组（后端已完成行级过滤） ---------- */
const ARCHIVE_TYPES = ['学籍档案', '成绩档案', '奖惩档案', '党团档案', '体检档案']
const activeType = ref('学籍档案')

/* ---------- 档案检索 / 筛选 / 我的收藏 ---------- */
const searchForm = ref({ keyword: '', archiveType: '', status: '' })
const favoritesOnly = ref(false)
const STATUS_OPTIONS = ['已归档', '待审核']

const isFavorite = (row) => favoriteNos.value.includes(row.archiveNo)

const toggleFavorite = async (row) => {
  try {
    if (isFavorite(row)) {
      await request.delete(`/favorites/${row.archiveNo}`)
      favoriteNos.value = favoriteNos.value.filter((no) => no !== row.archiveNo)
      showToast(`已取消收藏【${row.archiveName}】`, 'success')
    } else {
      await request.post(`/favorites/${row.archiveNo}`)
      favoriteNos.value.push(row.archiveNo)
      showToast(`已收藏【${row.archiveName}】`, 'success')
    }
  } catch (e) {
    showToast(e.message || '收藏操作失败', 'error')
  }
}

/** 当前展示的档案：原类型标签 + 新增检索/筛选/收藏过滤 */
const currentRows = computed(() => {
  const keyword = String(searchForm.value.keyword || '').trim().toLowerCase()
  return myArchives.value.filter((a) => {
    if (activeType.value !== '借阅记录' && a.archiveType !== activeType.value) return false
    if (searchForm.value.archiveType && a.archiveType !== searchForm.value.archiveType) return false
    if (searchForm.value.status && a.status !== searchForm.value.status) return false
    if (favoritesOnly.value && !favoriteNos.value.includes(a.archiveNo)) return false
    if (keyword) {
      const text = `${a.archiveNo} ${a.archiveName}`.toLowerCase()
      if (!text.includes(keyword)) return false
    }
    return true
  })
})

/** 重置检索与筛选（不影响原有标签页逻辑） */
const resetSearch = () => {
  searchForm.value = { keyword: '', archiveType: '', status: '' }
  favoritesOnly.value = false
}

/* ---------- 材料在线预览（只读） ---------- */
const previewVisible = ref(false)
const currentArchive = ref(null)

/** 打开预览前二次校验 owner + studentNo */
const openPreview = (row) => {
  const found = myArchives.value.find(
    (a) => a.archiveNo === row.archiveNo && a.owner === row.owner && a.studentNo === row.studentNo
  )
  if (!found) {
    showToast('无权预览该材料', 'error')
    return
  }
  currentArchive.value = found
  previewVisible.value = true
}

/** 关闭预览 */
const closePreview = () => {
  previewVisible.value = false
  currentArchive.value = null
}

/* ---------- 新增：档案下载（已归档材料导出 PDF，其余导出 TXT） ---------- */
/**
 * 生成最简 PDF（不引入第三方依赖，前端演示用）
 * @param {string[]} lines PDF 文本行
 * @returns {string} PDF 文件内容
 */
function buildSimplePdf(lines) {
  const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
  let content = 'BT\n/F1 14 Tf\n50 780 Td\n'
  lines.forEach((line, index) => {
    content += `${index === 0 ? '' : '0 -24 Td\n'}(${esc(line)}) Tj\n`
  })
  content += 'ET\n'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${content.length} >>\nstream\n${content}endstream`
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  objects.forEach((obj, index) => {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${obj}\nendobj\n`
  })
  const xrefPos = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`
  return pdf
}

/**
 * 下载档案：已归档材料导出 PDF，非已归档材料导出 TXT 说明
 * @param {Object} row 档案（已通过行级过滤）
 */
const downloadArchive = (row) => {
  const target = myArchives.value.find(
    (a) => a.archiveNo === row.archiveNo && a.owner === row.owner && a.studentNo === row.studentNo
  )
  if (!target) {
    showToast('无权下载该档案', 'error')
    return
  }
  const isArchived = target.status === '已归档'
  const lines = [
    'Archive Record (demo export)',
    `No: ${target.archiveNo}`,
    `Name: ${target.archiveName}`,
    `Type: ${target.archiveType}`,
    `Owner: ${target.owner}`,
    `StudentNo: ${target.studentNo}`,
    `Status: ${target.status}`,
    `Preview: ${target.fileUrl || 'none'}`
  ]
  const blob = isArchived
    ? new Blob([buildSimplePdf(lines)], { type: 'application/pdf' })
    : new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${target.archiveNo}${isArchived ? '.pdf' : '.txt'}`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
  showToast(isArchived ? '已导出 PDF（演示文件）' : '已导出档案说明（未归档材料暂不提供 PDF）', 'success')
}

/* ---------- 补充材料 ---------- */
const MATERIAL_TYPES = ['竞赛证书', '实践报告', '志愿证明', '实习证明']
const materialForm = ref({ type: MATERIAL_TYPES[0], name: '', fileName: '', note: '' })
const formError = ref('')

/** 文件选择：仅读取文件名，随材料记录一并提交 */
const handleFileChange = (event) => {
  const file = event.target.files && event.target.files[0]
  materialForm.value.fileName = file ? file.name : ''
}

const handleSubmitMaterial = async () => {
  if (!materialForm.value.name) {
    formError.value = '请填写材料名称'
    return
  }
  formError.value = ''
  try {
    const record = await request.post('/materials', { ...materialForm.value })
    showToast(`补充材料已提交（${record.no}），等待审核`, 'success')
    materialForm.value = { type: MATERIAL_TYPES[0], name: '', fileName: '', note: '' }
    myMaterials.value = (await request.get('/materials')).list || []
  } catch (e) {
    formError.value = e.message || '提交失败'
  }
}
</script>

<style scoped>
.student-archive {
  max-width: 1080px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.table-card {
  padding: 20px 24px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.card-head,
.profile-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}

.table-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.sub-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #2b4a6f;
}

.readonly-tag {
  padding: 3px 12px;
  font-size: 12px;
  color: #8496a9;
  background: #f7fafd;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

/* 基础信息六/七项栅格 */
.profile-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px 24px;
}

.profile-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.profile-label {
  font-size: 12px;
  color: #8496a9;
}

.profile-value {
  font-size: 14px;
  color: #2c3e50;
  word-break: break-all;
}

.profile-value.is-name {
  color: #2b4a6f;
  font-size: 16px;
  font-weight: 600;
}

.profile-value.is-no {
  color: #5d87b5;
  font-weight: 500;
  font-family: Consolas, Menlo, monospace;
}

/* 类型标签 */
.tab-bar {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  margin-bottom: 16px;
  border-bottom: 2px solid #eef3f8;
}

.tab-btn {
  padding: 10px 18px;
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

/* 新增：检索筛选栏 */
.archive-filter {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
  padding: 12px 14px;
  background: #f7fafd;
  border: 1px solid #eaf1f8;
  border-radius: 8px;
}

.filter-input {
  width: 240px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
}

.filter-select {
  width: 150px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
}

.filter-input:focus,
.filter-select:focus {
  border-color: #5d87b5;
}

.reset-btn {
  padding: 8px 16px;
  font-size: 12px;
  color: #6e83a0;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
}

.reset-btn:hover {
  color: #5d87b5;
  border-color: #5d87b5;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.fav-filter-btn {
  padding: 4px 12px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s;
}

.fav-filter-btn.is-active,
.fav-filter-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 表格 */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.record-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.record-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.record-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.record-table tr:last-child td {
  border-bottom: none;
}

.record-row:hover {
  background: #f7fafd;
}

.cell-no {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

.cell-name {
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
  color: #4d8a6d;
  background: #e8f4ec;
  border-radius: 10px;
  white-space: nowrap;
}

.status-tag.is-pending {
  color: #c99a4b;
  background: #faf3e6;
}

.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 30px 0 !important;
}

.op-btn {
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

.op-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.op-btn.fav-btn.is-faved {
  color: #c99a4b;
  background: #faf3e6;
  border-color: #f0dfbd;
}

.op-btn.fav-btn.is-faved:hover {
  color: #fff;
  background: #c99a4b;
  border-color: #c99a4b;
}

/* 补充材料表单 */
.material-form {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px 20px;
  padding: 16px;
  margin-bottom: 20px;
  background: #f7fafd;
  border: 1px solid #eaf1f8;
  border-radius: 8px;
}

.form-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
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
  max-width: 180px;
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

/* 预览弹窗 */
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
  width: 640px;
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
  font-size: 14px;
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
  padding: 40px;
  text-align: center;
  font-size: 13px;
  color: #a6b4c4;
  background: #f7fafd;
  border-radius: 8px;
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

.modal-btn.is-secondary {
  color: #5d87b5;
  background: #fff;
  border-color: #cfdce9;
}

.modal-btn.is-secondary:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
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
  .profile-grid,
  .material-form {
    grid-template-columns: 1fr;
  }
}
</style>
