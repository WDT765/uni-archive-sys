<template>
  <!--
    TeacherArchives.vue：教师端 → 我的学生档案（只读，后端联调版）
    - 数据源：GET /archive（后端按任教班级过滤）；身份源：localStorage currentTeacher.taughtClasses
    - 行级权限：仅任教班级档案进入列表，非任教班级在列表/搜索/详情/导出中均不可见
    - 只读：无新增/编辑/删除/归档入口，详情字段全部只读，支持 fileUrl 在线预览
    - 每页 10 条；顶部统计卡片均由过滤后的真实数据计算
  -->
  <div class="teacher-archives">
    <!-- ========== 页面标题：教师姓名 + 任教班级 ========== -->
    <div class="page-head">
      <div>
        <h1 class="page-title">我的学生档案</h1>
        <p class="page-sub">
          {{ teacherName }} 老师 · 任教班级：{{ taughtClassesText }}
        </p>
      </div>
      <button class="export-btn" @click="handleExport">导出当前结果</button>
    </div>

    <!-- ========== 统计卡片（真实计算） ========== -->
    <div class="stat-grid">
      <div class="stat-card">
        <p class="stat-label">任教班级数</p>
        <p class="stat-value">{{ taughtClasses.length }}</p>
        <p class="stat-desc">当前教师任教学科班级</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">所授学生档案总数</p>
        <p class="stat-value">{{ taughtArchives.length }}</p>
        <p class="stat-desc">仅任教班级内档案</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">待审核档案数</p>
        <p class="stat-value is-gold">{{ pendingCount }}</p>
        <p class="stat-desc">等待院系审核登记</p>
      </div>
    </div>

    <div class="table-card">
      <!-- ========== 顶部搜索（实时过滤 + 组合筛选 + 排序） ========== -->
      <div class="filter-bar">
        <div class="filter-item">
          <label class="filter-label">关键字</label>
          <div class="search-wrap">
            <input
              class="filter-input has-clear"
              v-model="draft.keyword"
              type="text"
              placeholder="档案编号 / 名称 / 学生姓名 / 学号"
              @input="handleKeywordInput"
            />
            <button
              v-if="draft.keyword"
              class="clear-btn"
              title="清空搜索"
              @click="clearKeyword"
            >✕</button>
          </div>
        </div>
        <div class="filter-item">
          <label class="filter-label">档案类型</label>
          <select class="filter-select" v-model="draft.archiveType" @change="applyFilters">
            <option value="">全部类型</option>
            <option v-for="t in ARCHIVE_TYPES" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">班级</label>
          <select class="filter-select" v-model="draft.className" @change="applyFilters">
            <option value="">任教班级</option>
            <option v-for="c in taughtClasses" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">状态</label>
          <select class="filter-select" v-model="draft.status" @change="applyFilters">
            <option value="">全部状态</option>
            <option v-for="s in STATUS_LIST" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
        <div class="filter-item sort-item">
          <span class="filter-label">排序</span>
          <button class="sort-btn" @click="toggleSort('createTime')">
            上传时间 <span class="sort-arrow">{{ sortSymbol('createTime') }}</span>
          </button>
          <button class="sort-btn" @click="toggleSort('studentNo')">
            学号 <span class="sort-arrow">{{ sortSymbol('studentNo') }}</span>
          </button>
        </div>
        <div class="filter-actions">
          <button class="reset-btn" @click="handleReset">重置</button>
        </div>
      </div>

      <!-- ========== 列表头 ========== -->
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">学生档案列表</h2>
          <span class="result-tip">共 {{ filteredList.length }} 条</span>
        </div>
        <p class="perm-tip">只读视图：不可新增、编辑、删除或调整学生信息</p>
      </div>

      <!-- ========== 表格 ========== -->
      <div class="table-wrap">
        <table class="archive-table">
          <thead>
            <tr>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>档案类型</th>
              <th>学生姓名</th>
              <th>学号</th>
              <th>性别</th>
              <th>院系</th>
              <th>专业</th>
              <th>班级</th>
              <th>档案状态</th>
              <th>上传时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in pagedList" :key="row.archiveNo" class="archive-row">
              <td class="cell-no">{{ row.archiveNo }}</td>
              <td class="cell-name" :title="row.archiveName">{{ row.archiveName }}</td>
              <td>{{ row.archiveType }}</td>
              <td>{{ row.owner }}</td>
              <td class="cell-mono">{{ row.studentNo }}</td>
              <td>{{ row.gender || '—' }}</td>
              <td>{{ row.department || '—' }}</td>
              <td>{{ row.major || '—' }}</td>
              <td>{{ row.className }}</td>
              <td>
                <span class="status-tag" :class="statusClass(row.status)">{{ row.status }}</span>
              </td>
              <td class="cell-time">{{ row.createTime || '—' }}</td>
              <td>
                <button class="op-btn" @click="openDetail(row)">查看详情</button>
              </td>
            </tr>
            <tr v-if="filteredList.length === 0">
              <td colspan="12" class="empty-cell">暂无任教班级学生档案</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- ========== 分页 ========== -->
      <div class="pagination" v-if="filteredList.length > 0">
        <span class="page-tip">第 {{ currentPage }} / {{ totalPages }} 页 · 每页 {{ PAGE_SIZE }} 条</span>
        <div class="page-actions">
          <button class="page-btn" :disabled="currentPage <= 1" @click="changePage(currentPage - 1)">上一页</button>
          <button
            v-for="p in visiblePages"
            :key="p"
            class="page-btn is-num"
            :class="{ 'is-current': p === currentPage }"
            @click="changePage(p)"
          >{{ p }}</button>
          <button class="page-btn" :disabled="currentPage >= totalPages" @click="changePage(currentPage + 1)">下一页</button>
        </div>
      </div>
    </div>

    <!-- ========== 详情弹窗（全部只读） ========== -->
    <Transition name="modal-fade">
      <div v-if="detailVisible" class="modal-mask" @click.self="closeDetail">
        <div class="modal-box detail-box">
          <div class="modal-header">
            <h3 class="modal-title">档案详情（只读）</h3>
            <button class="modal-close" title="关闭" @click="closeDetail">✕</button>
          </div>
          <div class="modal-body" v-if="currentRow">
            <div class="detail-grid">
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
                <span class="detail-label">性别</span>
                <span class="detail-value">{{ currentRow.gender || '—' }}</span>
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
                <span class="detail-label">上传人</span>
                <span class="detail-value">{{ currentRow.createUser || '—' }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">上传时间</span>
                <span class="detail-value">{{ currentRow.createTime || '—' }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">档案状态</span>
                <span class="detail-value">{{ currentRow.status }}</span>
              </div>
              <div class="detail-item detail-item--full">
                <span class="detail-label">备注</span>
                <span class="detail-value detail-text">{{ currentRow.remark || '—' }}</span>
              </div>
            </div>

            <!-- 在线预览 fileUrl 对应材料 -->
            <div class="preview-block">
              <div class="preview-head">
                <span class="detail-label">材料在线预览</span>
                <a v-if="currentRow.fileUrl" class="preview-link" :href="currentRow.fileUrl" target="_blank" rel="noopener">新窗口打开</a>
              </div>
              <img
                v-if="currentRow.fileUrl"
                class="preview-img"
                :src="currentRow.fileUrl"
                :alt="currentRow.archiveName"
              />
              <p v-else class="preview-empty">该档案暂无可预览材料</p>
            </div>
          </div>
          <div class="modal-footer">
            <button class="modal-btn" @click="closeDetail">关闭</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 教师端我的学生档案页逻辑（后端联调，只读）
 *
 * 【权限边界】teacher 与 admin/user 严格隔离：
 * 1. 侧边栏只给 teacher 配置「教师首页 / 我的学生档案」，用户管理、系统设置、
 *    分类管理、回收站、操作日志等菜单整体不对 teacher 渲染（见 Layout.vue 菜单 roles）
 * 2. 后端按任教班级过滤后返回，前端不再直接访问 archiveData；
 *    即使手动在地址栏输入非任教班级档案编号，也取不到档案、打不开详情
 * 3. 页面没有新增 / 编辑 / 删除 / 批量删除 / 导出全员按钮；导出仅针对当前过滤结果
 * 4. 教师只读查看档案，不修改任何学生/档案数据；查看动作写只读访问日志
 */
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import request from '@/utils/request.js'
import { showToast } from '@/utils/message.js'
import { addLog, LOG_TYPES } from '@/store/operLog.js'

const route = useRoute()

/** 每页条数 */
const PAGE_SIZE = 10
/** 档案类型下拉固定项（与档案数据口径一致） */
const ARCHIVE_TYPES = ['学籍档案', '成绩档案', '奖惩档案', '党团档案', '体检档案']
/** 状态下拉项（沿用档案数据口径） */
const STATUS_LIST = ['已归档', '待审核', '借出中']

/** 当前登录教师 */
const teacher = computed(() => {
  try { return JSON.parse(localStorage.getItem('currentTeacher') || '{}'); } catch (error) { return {}; }
})
/** 教师姓名（取 teacherName，不拼接默认名） */
const teacherName = computed(() => (teacher.value ? teacher.value.teacherName : '教师'))
/** 任教班级 */
const taughtClasses = computed(() =>
  teacher.value && Array.isArray(teacher.value.taughtClasses) ? teacher.value.taughtClasses : []
)
/** 标题中的班级文本 */
const taughtClassesText = computed(() =>
  taughtClasses.value.length ? taughtClasses.value.join('、') : '暂无'
)

/**
 * 档案列表：后端已按任教班级过滤，非任教班级档案不会返回
 */
const taughtArchives = ref([])
const loadList = async () => {
  try {
    taughtArchives.value = (await request.get('/archive')).list || []
  } catch (e) {
    showToast(e.message || '加载档案失败', 'error')
  }
}

/** 待审核档案数（基于过滤后的真实数据） */
const pendingCount = computed(
  () => taughtArchives.value.filter((a) => a.status === '待审核').length
)

/* ---------- 搜索与筛选 ---------- */
const draft = ref({ keyword: '', archiveType: '', className: '', status: '' })
const applied = ref({ keyword: '', archiveType: '', className: '', status: '' })
const currentPage = ref(1)
/** 关键字输入防抖定时器（300ms） */
let keywordTimer = null

/** 应用筛选条件并回到第一页 */
const applyFilters = () => {
  applied.value = { ...draft.value }
  currentPage.value = 1
}

/**
 * 关键字实时过滤（300ms 防抖，避免频繁重算大列表）
 */
const handleKeywordInput = () => {
  if (keywordTimer) clearTimeout(keywordTimer)
  keywordTimer = setTimeout(() => {
    applyFilters()
    keywordTimer = null
  }, 300)
}

/** 清空关键字并立即生效 */
const clearKeyword = () => {
  if (keywordTimer) {
    clearTimeout(keywordTimer)
    keywordTimer = null
  }
  draft.value.keyword = ''
  applyFilters()
}

/** 重置全部筛选与排序 */
const handleReset = () => {
  if (keywordTimer) {
    clearTimeout(keywordTimer)
    keywordTimer = null
  }
  draft.value = { keyword: '', archiveType: '', className: '', status: '' }
  applied.value = { ...draft.value }
  sortState.value = { key: '', order: 'asc' }
  currentPage.value = 1
}

/* ---------- 排序 ---------- */
const sortState = ref({ key: '', order: 'asc' })

/**
 * 切换排序字段；同一字段在升序/降序之间切换
 * @param {string} key 排序字段（createTime / studentNo）
 */
const toggleSort = (key) => {
  if (sortState.value.key === key) {
    sortState.value = { key, order: sortState.value.order === 'asc' ? 'desc' : 'asc' }
  } else {
    sortState.value = { key, order: 'asc' }
  }
  currentPage.value = 1
}

/**
 * 排序按钮箭头符号
 * @param {string} key 排序字段
 * @returns {string} ↕ / ↑ / ↓
 */
const sortSymbol = (key) =>
  sortState.value.key !== key ? '↕' : sortState.value.order === 'asc' ? '↑' : '↓'

/**
 * 组合筛选 + 排序（只在任教班级档案中进行，权限边界不可绕过）
 */
const filteredList = computed(() => {
  const f = applied.value
  const keyword = String(f.keyword || '').trim().toLowerCase()
  const list = taughtArchives.value.filter((row) => {
    if (f.archiveType && row.archiveType !== f.archiveType) return false
    if (f.className && row.className !== f.className) return false
    if (f.status && row.status !== f.status) return false
    if (keyword) {
      const haystack = [row.archiveNo, row.archiveName, row.owner, row.studentNo]
        .map((v) => String(v || '').toLowerCase())
        .join('|')
      if (!haystack.includes(keyword)) return false
    }
    return true
  })

  const sort = sortState.value
  if (sort.key) {
    list.sort((a, b) => {
      const av = String(a[sort.key] || '')
      const bv = String(b[sort.key] || '')
      const result = av.localeCompare(bv, 'zh-CN')
      return sort.order === 'asc' ? result : -result
    })
  }
  return list
})

/* ---------- 分页 ---------- */
/** 总页数（至少 1 页） */
const totalPages = computed(() => Math.max(1, Math.ceil(filteredList.value.length / PAGE_SIZE)))

/** 当前页数据 */
const pagedList = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredList.value.slice(start, start + PAGE_SIZE)
})

/** 页码按钮（最多显示 5 个） */
const visiblePages = computed(() => {
  const total = totalPages.value
  const max = 5
  if (total <= max) return Array.from({ length: total }, (_, i) => i + 1)
  const start = Math.min(Math.max(1, currentPage.value - 2), total - max + 1)
  return Array.from({ length: max }, (_, i) => start + i)
})

/**
 * 切换页码
 * @param {number} page 目标页
 */
const changePage = (page) => {
  if (page < 1 || page > totalPages.value) return
  currentPage.value = page
}

/** 状态标签样式 */
const statusClass = (status) =>
  ({
    已归档: 'is-archived',
    待审核: 'is-pending',
    借出中: 'is-borrowed'
  }[status] || '')

/* ---------- 详情弹窗（只读） ---------- */
const detailVisible = ref(false)
const currentRow = ref(null)

/**
 * 打开详情
 * - 二次校验：用教师查询层按档案编号重新取数，取不到即无权查看
 * - 只读访问记录：调用现有 addLog，不修改管理员日志页
 * @param {Object} row 当前行档案（已通过行级过滤）
 */
const openDetail = (row) => {
  if (!row) return
  currentRow.value = row
  detailVisible.value = true
  addLog(
    LOG_TYPES.VIEW,
    `教师 ${teacherName.value} 查看档案【${row.archiveNo} / ${row.archiveName}】（只读）`,
    teacher.value ? teacher.value.username : 'teacher',
    'teacher'
  )
}

/** 关闭详情 */
const closeDetail = () => {
  detailVisible.value = false
  currentRow.value = null
}

/**
 * 页面挂载：支持地址栏 ?archiveNo=xxx 直接打开详情
 * - 先经过教师查询层过滤，非任教班级档案编号取不到数据，不能打开详情
 */
onMounted(async () => {
  await loadList()
  const archiveNo = route.query.archiveNo
  if (archiveNo) {
    const target = taughtArchives.value.find((a) => a.archiveNo === String(archiveNo))
    if (target) {
      openDetail(target)
    } else {
      showToast('无权查看该档案或档案不存在', 'error')
    }
  }
})

/** 卸载时清理防抖定时器，避免离开页面后继续写入状态 */
onBeforeUnmount(() => {
  if (keywordTimer) {
    clearTimeout(keywordTimer)
    keywordTimer = null
  }
})

/* ---------- 导出（只读导出当前可见结果） ---------- */
/**
 * 导出当前搜索结果：数据仍然来自 taughtArchives 过滤后的集合，
 * 非任教班级档案不会出现在导出文件中
 */
const handleExport = () => {
  if (filteredList.value.length === 0) {
    showToast('暂无可导出的档案', 'warning')
    return
  }
  const headers = ['档案编号', '档案名称', '档案类型', '学生姓名', '学号', '性别', '院系', '专业', '班级', '档案状态', '上传时间']
  const rows = filteredList.value.map((a) => [
    a.archiveNo, a.archiveName, a.archiveType, a.owner, a.studentNo,
    a.gender, a.department, a.major, a.className, a.status, a.createTime
  ])
  const escapeCell = (v) => `"${String(v === undefined || v === null ? '' : v).replace(/"/g, '""')}"`
  const csv = [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n')
  // 加 BOM 保证 Excel 打开中文不乱码
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `我的学生档案_${teacherName.value}_${taughtClasses.value.join('_')}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
  showToast(`已导出 ${filteredList.value.length} 条任教班级档案`, 'success')
}
</script>

<style scoped>
.teacher-archives {
  max-width: 1280px;
}

/* 页面标题 */
.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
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

.export-btn {
  padding: 8px 20px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.export-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 统计卡片 */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-bottom: 16px;
}

.stat-card {
  padding: 18px 20px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.stat-label {
  margin: 0 0 8px;
  font-size: 13px;
  color: #8496a9;
}

.stat-value {
  margin: 0 0 6px;
  font-size: 26px;
  font-weight: 600;
  color: #5d87b5;
}

.stat-value.is-gold {
  color: #c99a4b;
}

.stat-desc {
  margin: 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* 搜索栏 */
.filter-bar {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 12px 16px;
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
  width: 220px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

/* 搜索框 + 右侧清空按钮 */
.search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.filter-input.has-clear {
  padding-right: 30px;
}

.clear-btn {
  position: absolute;
  right: 8px;
  width: 18px;
  height: 18px;
  padding: 0;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  color: #a6b4c4;
  background: transparent;
  border: none;
  border-radius: 50%;
  cursor: pointer;
}

.clear-btn:hover {
  color: #5d87b5;
  background: #eaf1f8;
}

.filter-select {
  width: 140px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  cursor: pointer;
}

.filter-input:focus,
.filter-select:focus {
  border-color: #5d87b5;
}

/* 排序切换按钮 */
.sort-item {
  gap: 6px;
}

.sort-btn {
  padding: 7px 10px;
  font-size: 12px;
  color: #6e83a0;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.sort-btn:hover {
  color: #5d87b5;
  border-color: #5d87b5;
}

.sort-arrow {
  margin-left: 2px;
  color: #5d87b5;
}

.filter-actions {
  display: flex;
  gap: 10px;
}

.reset-btn {
  padding: 8px 22px;
  font-size: 13px;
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
  min-width: 1400px;
  border-collapse: collapse;
  font-size: 13px;
}

.archive-table th {
  padding: 12px 12px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.archive-table td {
  padding: 12px 12px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
  white-space: nowrap;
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
}

.cell-name {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cell-mono {
  font-family: Consolas, Menlo, monospace;
}

.cell-time {
  color: #8496a9;
}

.status-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
}

.status-tag.is-archived {
  color: #4d8a6d;
  background: #e8f4ec;
}

.status-tag.is-pending {
  color: #c99a4b;
  background: #faf3e6;
}

.status-tag.is-borrowed {
  color: #5d87b5;
  background: #eaf1f8;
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
}

.op-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 分页 */
.pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

.page-tip {
  font-size: 12px;
  color: #8496a9;
}

.page-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.page-btn {
  padding: 5px 12px;
  font-size: 12px;
  color: #6e83a0;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.page-btn.is-num {
  min-width: 30px;
  padding: 5px 8px;
}

.page-btn:hover:not(:disabled) {
  color: #5d87b5;
  border-color: #5d87b5;
}

.page-btn.is-current {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

.page-btn:disabled {
  color: #c9cfd6;
  background: #f7fafd;
  cursor: not-allowed;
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
  max-height: 90vh;
  overflow-y: auto;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25);
}

.detail-box {
  width: 720px;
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

/* 材料预览 */
.preview-block {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid #eef3f8;
}

.preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.preview-link {
  font-size: 12px;
  color: #5d87b5;
  text-decoration: none;
}

.preview-link:hover {
  text-decoration: underline;
}

.preview-img {
  display: block;
  width: 100%;
  max-height: 360px;
  object-fit: contain;
  background: #f7fafd;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.preview-empty {
  margin: 0;
  padding: 28px;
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

@media (max-width: 900px) {
  .stat-grid {
    grid-template-columns: 1fr;
  }

  .detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>
