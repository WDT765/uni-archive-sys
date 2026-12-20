<template>
  <!--
    TeacherArchive.vue：教师端 → 任教班级学生档案（后端联调版）
    - 权限：仅 teacher 角色；后端 /archive 按任教班级行级过滤后返回
    - 顶部筛选：学生姓名 / 学号 / 班级 / 档案类型 + 查询 / 重置
    - 表格只读：档案编号 / 档案名称 / 档案类型 / 学生姓名 / 学号 / 班级 / 状态
    - 操作列：查看详情（档案简介与归档状态）；无新增/编辑/删除/审批等管理入口
  -->
  <div class="teacher-archive">
    <div class="table-card">
      <!-- 顶部筛选 -->
      <div class="filter-bar">
        <div class="filter-item">
          <label class="filter-label">学生姓名</label>
          <input class="filter-input" v-model.trim="applied.owner" type="text" placeholder="请输入学生姓名" @keyup.enter="handleSearch" />
        </div>
        <div class="filter-item">
          <label class="filter-label">学号</label>
          <input class="filter-input is-no" v-model.trim="applied.studentNo" type="text" placeholder="请输入学号" @keyup.enter="handleSearch" />
        </div>
        <div class="filter-item">
          <label class="filter-label">班级</label>
          <select class="filter-select" v-model="applied.className" @change="handleSearch">
            <option value="">任教班级</option>
            <option v-for="c in taughtClasses" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">档案类型</label>
          <select class="filter-select" v-model="applied.archiveType" @change="handleSearch">
            <option value="">全部类型</option>
            <option v-for="t in typeList" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
        <div class="filter-actions">
          <button class="search-btn" @click="handleSearch">查询</button>
          <button class="reset-btn" @click="handleReset">重置</button>
        </div>
      </div>

      <!-- 列表头 -->
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">任教班级学生档案</h2>
          <span class="result-tip">共 {{ filteredList.length }} 条</span>
        </div>
        <p class="perm-tip">仅可查看任教班级档案，无管理权限</p>
      </div>

      <!-- 表格 -->
      <div class="table-wrap">
        <table class="archive-table">
          <thead>
            <tr>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>档案类型</th>
              <th>学生姓名</th>
              <th>学号</th>
              <th>班级</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredList" :key="row.archiveNo" class="archive-row">
              <td class="cell-no">{{ row.archiveNo }}</td>
              <td class="cell-name" :title="row.archiveName">{{ row.archiveName }}</td>
              <td>
                <span class="type-tag">{{ row.archiveType }}</span>
              </td>
              <td>{{ row.owner }}</td>
              <td class="cell-mono">{{ row.studentNo }}</td>
              <td>{{ row.className }}</td>
              <td>
                <span class="status-tag" :class="row.status === '待审核' ? 'is-pending' : 'is-archived'">
                  {{ row.status }}
                </span>
              </td>
              <td>
                <button class="op-btn" @click="openDetail(row)">查看详情</button>
              </td>
            </tr>
            <tr v-if="filteredList.length === 0">
              <td colspan="8" class="empty-cell">暂无任教班级学生档案</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 详情弹窗（只读） -->
    <Transition name="modal-fade">
      <div v-if="detailVisible" class="modal-mask" @click.self="detailVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">学生档案详情</h3>
            <button class="modal-close" title="关闭" @click="detailVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <div class="detail-grid" v-if="currentRow">
              <div class="detail-item">
                <span class="detail-label">档案编号</span>
                <span class="detail-value is-no">{{ currentRow.archiveNo }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">档案类型</span>
                <span class="detail-value">{{ currentRow.archiveType }}</span>
              </div>
              <div class="detail-item detail-item--full">
                <span class="detail-label">档案名称</span>
                <span class="detail-value">{{ currentRow.archiveName }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">学生姓名</span>
                <span class="detail-value">{{ currentRow.owner }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">学号</span>
                <span class="detail-value">{{ currentRow.studentNo }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">院系</span>
                <span class="detail-value">{{ currentRow.department || '—' }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">专业</span>
                <span class="detail-value">{{ currentRow.major || '—' }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">班级</span>
                <span class="detail-value">{{ currentRow.className }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">上传时间</span>
                <span class="detail-value">{{ currentRow.createTime || '—' }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">归档状态</span>
                <span class="detail-value">{{ currentRow.status }}</span>
              </div>
              <div class="detail-item detail-item--full">
                <span class="detail-label">说明</span>
                <span class="detail-value detail-text">{{ currentRow.remark || '—' }}</span>
              </div>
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
 * 教师端学生档案页逻辑（后端联调版）
 * - 身份：GET /auth/profile 返回任教班级（taughtClasses）
 * - 数据：GET /archive，后端按任教班级行级过滤，前端仅做筛选与展示
 * - 教师只有查看权，所有操作按钮均为「查看详情」，无审批/编辑/删除入口
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'

const teacher = ref({})
/** 任教班级（来自后端教师身份） */
const taughtClasses = computed(() =>
  Array.isArray(teacher.value?.taughtClasses) ? teacher.value.taughtClasses : []
)

/** 任教班级内的学生档案（后端已按任教班级行级过滤） */
const taughtArchives = ref([])

const loadData = async () => {
  try {
    const [profile, data] = await Promise.all([
      request.get('/auth/profile'),
      request.get('/archive', { params: { size: 1000 } })
    ])
    teacher.value = profile || {}
    taughtArchives.value = data.list || []
  } catch (e) {
    console.error('加载学生档案失败:', e)
  }
}
onMounted(loadData)

/** 档案类型下拉项（从当前可见数据中提取，避免硬编码） */
const typeList = computed(() =>
  [...new Set(taughtArchives.value.map((a) => a.archiveType))].filter(Boolean)
)

/* ---------- 筛选条件 ---------- */
const draft = ref({ owner: '', studentNo: '', className: '', archiveType: '' })
const applied = ref({ owner: '', studentNo: '', className: '', archiveType: '' })

/** 触发查询（输入框内容生效） */
const handleSearch = () => {
  applied.value = { ...draft.value }
}

/** 重置筛选 */
const handleReset = () => {
  draft.value = { owner: '', studentNo: '', className: '', archiveType: '' }
  applied.value = { ...draft.value }
}

/** 过滤后的档案列表 */
const filteredList = computed(() =>
  taughtArchives.value.filter((row) => {
    const f = applied.value
    if (f.owner && !String(row.owner || '').includes(f.owner)) return false
    if (f.studentNo && !String(row.studentNo || '').includes(f.studentNo)) return false
    if (f.className && row.className !== f.className) return false
    if (f.archiveType && row.archiveType !== f.archiveType) return false
    return true
  })
)

/* ---------- 详情弹窗 ---------- */
const detailVisible = ref(false)
const currentRow = ref(null)

/** 打开详情弹窗 */
const openDetail = (row) => {
  currentRow.value = row
  detailVisible.value = true
}
</script>

<style scoped>
.teacher-archive {
  max-width: 1080px;
}

/* 筛选栏 */
.filter-bar {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 14px 18px;
  padding-bottom: 14px;
  margin-bottom: 14px;
  border-bottom: 1px solid #eef3f8;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-label {
  flex: none;
  font-size: 13px;
  color: #6e83a0;
  white-space: nowrap;
}

.filter-input {
  width: 160px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

.filter-input.is-no {
  width: 130px;
}

.filter-input:focus,
.filter-select:focus {
  border-color: #5d87b5;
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
  cursor: pointer;
}

.filter-actions {
  display: flex;
  gap: 10px;
}

.search-btn {
  padding: 8px 22px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.search-btn:hover {
  background: #6e94bd;
}

.reset-btn {
  padding: 8px 22px;
  font-size: 13px;
  color: #6e83a0;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.reset-btn:hover {
  color: #5d87b5;
  border-color: #5d87b5;
}

/* 列表头 */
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

/* 表格 */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.archive-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.archive-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.archive-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.archive-table tr:last-child td {
  border-bottom: none;
}

.archive-row:hover {
  background: #f7fafd;
}

.cell-no {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

.cell-name {
  max-width: 210px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-mono {
  font-family: Consolas, Menlo, monospace;
  white-space: nowrap;
}

.type-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #eaf1f8;
  border-radius: 10px;
  white-space: nowrap;
}

.status-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.status-tag.is-archived {
  color: #4d8a6d;
  background: #e8f4ec;
}

.status-tag.is-pending {
  color: #c99a4b;
  background: #faf3e6;
}

.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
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
  width: 520px;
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

.modal-close:hover {
  color: #5d87b5;
}

.modal-body {
  padding: 18px 20px;
}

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
}

.detail-value.detail-text {
  padding: 10px 12px;
  line-height: 1.7;
  color: #4a5b70;
  background: #f7fafd;
  border: 1px solid #eef3f8;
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

.modal-btn:hover {
  background: #6e94bd;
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
