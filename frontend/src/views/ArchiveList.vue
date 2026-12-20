<template>
  <!--
    ArchiveList.vue：档案列表（后端联调版）
    - 数据来源：GET /archive 后端接口（分页/筛选/统计由后端处理）
    - 功能：搜索（编号/名称/学生/学号）、筛选（档案类型/档案状态）、查看详情弹窗、
            新增/编辑/删除（仅 admin）、批量勾选删除（仅 admin）、分页（每页 10 条）
    - 权限：admin 全部操作可见；user 仅可搜索、筛选、查看
    - 新增：追加到运行时数组；删除：从数组移除；顶部总数与分页实时同步
    - 面包屑由 Layout 顶栏自动展示"首页 / 档案列表"
  -->
  <div class="archive-list">
    <!-- ========== 工具栏：多条件筛选区 + 操作按钮区 ========== -->
    <div class="table-card toolbar-card">
      <!-- 多条件筛选区域：两行栅格布局（回车或点【查询】生效，下拉切换即触发） -->
      <div class="filter-grid">
        <!-- 第一行 -->
        <div class="filter-item">
          <label class="filter-label">档案编号</label>
          <input class="filter-input" v-model.trim="filterNo" type="text" placeholder="请输入档案编号" @keyup.enter="handleSearch" />
        </div>
        <div class="filter-item">
          <label class="filter-label">档案名称</label>
          <input class="filter-input" v-model.trim="filterName" type="text" placeholder="请输入档案名称" @keyup.enter="handleSearch" />
        </div>
        <div class="filter-item">
          <label class="filter-label">档案类型</label>
          <select class="filter-select" v-model="filterType" @change="handleSearch">
            <option value="">全部类型</option>
            <option v-for="t in archiveTypes" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">所属部门</label>
          <select class="filter-select" v-model="filterDept" @change="handleSearch">
            <option value="">全部部门</option>
            <option v-for="d in departmentList" :key="d" :value="d">{{ d }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">密级</label>
          <select class="filter-select" v-model="filterSecret" @change="handleSearch">
            <option value="">全部密级</option>
            <option v-for="s in secretLevels" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
        <!-- 第二行 -->
        <div class="filter-item">
          <label class="filter-label">状态</label>
          <select class="filter-select" v-model="filterStatus" @change="handleSearch">
            <option value="">全部状态</option>
            <option v-for="s in archiveStatusList" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="filter-label">形成日期</label>
          <div class="filter-date-range">
            <input class="filter-input" v-model="dateStart" type="date" @change="handleSearch" />
            <span class="date-sep">至</span>
            <input class="filter-input" v-model="dateEnd" type="date" @change="handleSearch" />
          </div>
        </div>
        <!-- 查询 / 重置按钮 -->
        <div class="filter-actions">
          <button class="search-btn" @click="handleSearch">查询</button>
          <button class="reset-btn" @click="handleReset">重置</button>
        </div>
      </div>

      <!-- 操作按钮区域：与筛选栏分隔，同一排样式统一 -->
      <div class="toolbar">
        <div class="toolbar-left">
          <!-- 新增档案：仅 admin -->
          <button v-if="isAdmin" class="add-btn" @click="openAddDialog">新增档案</button>
          <!-- 批量导入：仅 admin（模拟：提示功能开发中） -->
          <button v-if="isAdmin" class="import-btn" @click="handleImport">批量导入</button>
          <!-- 提交归档申请：仅 admin（模拟：提示提交成功） -->
          <button v-if="isAdmin" class="submit-apply-btn" @click="handleApplyArchive">提交归档申请</button>
        </div>

        <div class="toolbar-right">
          <!-- 导出档案：仅 admin；下拉两个选项（当前筛选结果 / 全部档案） -->
          <div v-if="isAdmin" class="export-wrap">
            <button class="export-btn" @click="exportMenuVisible = !exportMenuVisible">
              导出档案 ▾
            </button>
            <!-- 下拉菜单：点击选项弹出二次确认 -->
            <div v-if="exportMenuVisible" class="export-menu">
              <button class="export-item" @click="handleExport('filtered')">导出当前筛选结果</button>
              <button class="export-item" @click="handleExport('all')">导出全部档案</button>
            </div>
          </div>
          <!-- 批量删除：仅 admin，且需勾选数据后可用 -->
          <button
            v-if="isAdmin"
            class="batch-btn"
            :disabled="selectedNos.length === 0"
            @click="handleBatchDelete"
          >
            批量删除{{ selectedNos.length ? '（' + selectedNos.length + '）' : '' }}
          </button>
        </div>
      </div>
    </div>

    <!-- ========== 列表主体 ========== -->
    <div class="table-card">
      <!-- 顶部统计条（按角色区分，学生视图净化）：
        admin：标题 + 全校状态汇总（总数/待审核/借出中/已归档）+ 管理员视图提示
        学生：全校汇总整行 v-if 不渲染，仅显示"我的档案，共 N 条"（无任何状态拆分数字） -->
      <div class="table-header">
        <h2 class="table-title">{{ isAdmin ? '教学档案列表' : '我的档案' }}</h2>

        <!-- admin：全校状态汇总（admin 行级过滤返回全部，即全校口径） -->
        <div v-if="isAdmin" class="header-stats">
          <span class="header-stat-item">档案总数 <b>{{ total }}</b></span>
          <span class="header-stat-item">待审核 <b class="is-pending">{{ pendingCount }}</b></span>
          <span class="header-stat-item">借出中 <b class="is-borrowed">{{ borrowedCount }}</b></span>
          <span class="header-stat-item">已归档 <b class="is-archived">{{ archivedCount }}</b></span>
          <span class="header-stat-item is-page">第 {{ page }} / {{ totalPages }} 页</span>
        </div>
        <!-- 学生：整条全校汇总不渲染（v-if/v-else），仅显示本人档案条数 -->
        <span v-else class="table-tip">我的档案，共 {{ visibleList.length }} 条</span>

        <!-- 视图提示文字：按角色区分 -->
        <span class="view-tip">
          {{
            isAdmin
              ? `当前为管理员视图，可查看全部 ${visibleList.length} 份学生档案`
              : '当前为学生视图，仅展示归属本人的档案'
          }}
        </span>
      </div>

      <!-- 表格（搜索/筛选/分页切换时展示 loading 遮罩） -->
      <div class="table-wrap" style="position: relative">
        <!-- 加载提示遮罩 -->
        <div v-if="tableLoading" class="table-loading">
          <span class="page-loading-spinner"></span>
          <span class="page-loading-text">加载中…</span>
        </div>
        <table class="archive-table">
          <thead>
            <tr>
              <!-- 全选列：仅 admin 展示（批量删除用） -->
              <th v-if="isAdmin" class="col-check">
                <input
                  type="checkbox"
                  class="row-check"
                  :checked="isPageAllSelected"
                  @change="togglePageSelect"
                />
              </th>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>档案类型</th>
              <th>所属部门</th>
              <th>密级</th>
              <th>保管期限</th>
              <th>所属学生</th>
              <th>学号</th>
              <th>创建人</th>
              <th>创建时间</th>
              <th>档案状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in pageList" :key="row.archiveNo">
              <!-- 勾选列：仅 admin -->
              <td v-if="isAdmin">
                <input
                  type="checkbox"
                  class="row-check"
                  :value="row.archiveNo"
                  v-model="selectedNos"
                />
              </td>
              <td>{{ row.archiveNo }}</td>
              <!-- 长文字省略：悬浮展示完整名称 -->
              <td class="cell-ellipsis" :title="row.archiveName">{{ row.archiveName }}</td>
              <td>{{ row.archiveType }}</td>
              <td>{{ row.department || '—' }}</td>
              <td>{{ row.secretLevel || '内部' }}</td>
              <td>{{ row.retention || '永久' }}</td>
              <td>{{ row.owner }}</td>
              <td>{{ row.studentNo }}</td>
              <td>{{ row.createUser }}</td>
              <td>{{ row.createTime }}</td>
              <td>
                <span class="status-tag" :class="statusClass(row.status)">{{ row.status }}</span>
              </td>
              <!-- 操作列：按角色显隐（user 仅查看 + 收藏；admin 全部操作） -->
              <td>
                <button class="op-btn is-view" @click="openDetail(row)">查看</button>
                <!-- 收藏：全角色可用（我的收藏页面数据源） -->
                <button
                  class="op-btn"
                  :class="isFavorited(row.archiveNo) ? 'is-fav-active' : 'is-fav'"
                  @click="toggleFavorite(row)"
                >{{ isFavorited(row.archiveNo) ? '已收藏' : '收藏' }}</button>
                <!-- 以下为管理操作：仅 admin -->
                <button v-if="isAdmin" class="op-btn is-edit" @click="openEditDialog(row)">编辑</button>
                <button v-if="isAdmin" class="op-btn is-submit" @click="handleSubmitArchive(row)">提交</button>
                <button v-if="isAdmin" class="op-btn is-delete" @click="handleDelete(row)">删除</button>
              </td>
            </tr>
            <!-- 空数据提示 -->
            <tr v-if="pageList.length === 0">
              <!-- 空数据：友好提示 + 图标 -->
              <td :colspan="isAdmin ? 13 : 12" class="empty-cell">
                <div class="empty-state">
                  <svg class="empty-icon" viewBox="0 0 24 24" width="34" height="34"><path d="M4 4h9l3 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#cfdce9"/><path d="M2 9h20v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9z" fill="#e3eaf2"/></svg>
                  <p class="empty-text">暂无匹配的档案数据</p>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 分页条：切换页码时保留搜索与筛选条件 -->
      <div class="pager">
        <button class="pager-btn" :disabled="page === 1" @click="goPage(page - 1)">上一页</button>
        <span
          v-for="p in totalPages"
          :key="p"
          class="pager-num"
          :class="{ 'is-active': p === page }"
          @click="goPage(p)"
        >{{ p }}</span>
        <button class="pager-btn" :disabled="page === totalPages" @click="goPage(page + 1)">下一页</button>
      </div>
    </div>

    <!-- ========== 档案详情弹窗（查看，淡入淡出过渡） ========== -->
    <Transition name="modal-fade">
    <div v-if="detailVisible" class="modal-mask" @click.self="closeDetail">
      <div class="modal-box">
        <div class="modal-header">
          <h3 class="modal-title">档案详情</h3>
          <button class="modal-close" title="关闭" @click="closeDetail">✕</button>
        </div>
        <div class="modal-body" v-if="currentArchive">
          <!-- 基础信息：双列网格排版，标签与内容分开 -->
          <div class="detail-grid">
            <div class="detail-row">
              <span class="detail-label">档案编号</span>
              <span class="detail-value">{{ currentArchive.archiveNo }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">档案名称</span>
              <span class="detail-value">{{ currentArchive.archiveName }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">档案类型</span>
              <span class="detail-value">{{ currentArchive.archiveType }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">档案状态</span>
              <span class="detail-value">
                <span class="status-tag" :class="statusClass(currentArchive.status)">{{ currentArchive.status }}</span>
              </span>
            </div>
            <div class="detail-row">
              <span class="detail-label">所属学生</span>
              <span class="detail-value">{{ currentArchive.owner }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">性别</span>
              <span class="detail-value">{{ currentArchive.gender }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">学号</span>
              <span class="detail-value">{{ currentArchive.studentNo }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">院系</span>
              <span class="detail-value">{{ currentArchive.department }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">专业</span>
              <span class="detail-value">{{ currentArchive.major }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">班级</span>
              <span class="detail-value">{{ currentArchive.className }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">创建人</span>
              <span class="detail-value">{{ currentArchive.createUser }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">创建时间</span>
              <span class="detail-value">{{ currentArchive.createTime }}</span>
            </div>
          </div>

          <!-- 备注行（整行展示，内容多时内部滚动，不撑破弹窗） -->
          <div class="detail-row detail-remark-row">
            <span class="detail-label">备注</span>
            <span class="detail-value detail-remark">{{ currentArchive.remark || '无' }}</span>
          </div>

          <!-- 附件预览：读取 fileUrl，点击图片放大预览 -->
          <div class="detail-attach">
            <span class="detail-label">附件预览</span>
            <div class="attach-thumb" @click="previewImage = currentArchive.fileUrl">
              <!-- 附件缩略图（点击放大） -->
              <img class="attach-img" :src="currentArchive.fileUrl" alt="档案附件" />
              <!-- hover 提示角标 -->
              <span class="attach-tip">点击放大</span>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="modal-btn" @click="closeDetail">关闭</button>
        </div>
      </div>
    </div>
    </Transition>

    <!-- ========== 附件大图预览遮罩：点击空白处关闭（淡入淡出过渡） ========== -->
    <Transition name="modal-fade">
    <div v-if="previewImage" class="preview-mask" @click.self="previewImage = ''">
      <img class="preview-img" :src="previewImage" alt="附件大图预览" />
      <button class="preview-close" title="关闭预览" @click="previewImage = ''">✕</button>
    </div>
    </Transition>

    <!-- ========== 新增 / 编辑弹窗（仅 admin，淡入淡出过渡） ========== -->
    <Transition name="modal-fade">
    <div v-if="formVisible" class="modal-mask" @click.self="closeFormDialog">
      <div class="modal-box">
        <div class="modal-header">
          <h3 class="modal-title">{{ isEditing ? '编辑档案' : '新增档案' }}</h3>
          <button class="modal-close" title="关闭" @click="closeFormDialog">✕</button>
        </div>

        <!-- 表单字段与表格字段保持一致；校验：编号/名称/学生姓名非空，编号不重复 -->
        <div class="modal-body">
          <div class="form-row">
            <label class="form-label">档案编号</label>
            <!-- 编辑模式下编号也支持修改，但需通过唯一性校验（不能与其他档案重复） -->
            <input
              class="form-input"
              v-model.trim="form.archiveNo"
              placeholder="如：DA2026101（必填）"
              maxlength="10"
            />
          </div>
          <div class="form-row">
            <label class="form-label">档案名称</label>
            <input class="form-input" v-model.trim="form.archiveName" placeholder="档案名称（必填）" />
          </div>
          <div class="form-row">
            <label class="form-label">档案类型</label>
            <select class="form-input" v-model="form.archiveType">
              <option v-for="t in archiveTypes" :key="t" :value="t">{{ t }}</option>
            </select>
          </div>
          <div class="form-row">
            <label class="form-label">所属学生</label>
            <input class="form-input" v-model.trim="form.owner" placeholder="学生姓名（必填）" />
          </div>
          <div class="form-row">
            <label class="form-label">学号</label>
            <input class="form-input" v-model.trim="form.studentNo" placeholder="10位学号（必填）" maxlength="10" />
          </div>
          <div class="form-row">
            <label class="form-label">归属学生学号</label>
            <!-- 归属学号（选填）：决定档案行级归属（ownerUser），留空则归当前登录账号（admin 登录时即归 admin） -->
            <input class="form-input" v-model.trim="form.ownerStudentNo" placeholder="归属学生学号（选填，留空归 admin）" maxlength="10" />
          </div>
          <div class="form-row">
            <label class="form-label">性别</label>
            <select class="form-input" v-model="form.gender">
              <option value="男">男</option>
              <option value="女">女</option>
            </select>
          </div>
          <div class="form-row">
            <label class="form-label">院系</label>
            <input class="form-input" v-model.trim="form.department" placeholder="院系（必填）" />
          </div>
          <div class="form-row">
            <label class="form-label">专业</label>
            <input class="form-input" v-model.trim="form.major" placeholder="专业（必填）" />
          </div>
          <div class="form-row">
            <label class="form-label">班级</label>
            <input class="form-input" v-model.trim="form.className" placeholder="如：计科2201班（必填）" />
          </div>
          <div class="form-row">
            <label class="form-label">档案状态</label>
            <select class="form-input" v-model="form.status">
              <option v-for="s in archiveStatusList" :key="s" :value="s">{{ s }}</option>
            </select>
          </div>
          <div class="form-row">
            <label class="form-label">备注</label>
            <input class="form-input" v-model.trim="form.remark" placeholder="备注（选填）" />
          </div>
          <!-- 表单错误提示 -->
          <p v-if="formError" class="form-error">{{ formError }}</p>
        </div>

        <div class="modal-footer">
          <!-- 重置：清空表单回到初始状态 -->
          <button class="modal-btn is-plain" @click="resetForm">重置</button>
          <button class="modal-btn is-plain" @click="closeFormDialog">取消</button>
          <!-- 提交防重复：saving 时按钮置灰 + 旋转 loading -->
          <button class="modal-btn" :disabled="saving" @click="handleSave">
            <span v-if="saving" class="btn-spinner"></span>
            {{ saving ? '保存中…' : (isEditing ? '保存修改' : '确认新增') }}
          </button>
        </div>
      </div>
    </div>
    </Transition>

    <!-- ========== 二次确认弹窗（删除/批量删除/导出共用，淡入淡出过渡） ========== -->
    <Transition name="modal-fade">
    <div v-if="confirmVisible" class="modal-mask" @click.self="cancelConfirm">
      <div class="modal-box confirm-box">
        <div class="modal-header">
          <h3 class="modal-title">{{ confirmTitle }}</h3>
          <button class="modal-close" title="关闭" @click="cancelConfirm">✕</button>
        </div>
        <!-- 确认提示文字 -->
        <div class="modal-body">
          <p class="confirm-text">{{ confirmText }}</p>
        </div>
        <div class="modal-footer">
          <button class="modal-btn is-plain" @click="cancelConfirm">取消</button>
          <button class="modal-btn" :class="{ 'is-danger': isDeleteConfirm }" @click="doConfirm">{{ confirmBtnText }}</button>
        </div>
      </div>
    </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 档案列表页逻辑（后端联调版）
 * - 数据：通过 request.get('/archive') 加载，分页/筛选/行级权限由后端处理
 * - 搜索：关键字匹配 档案编号/档案名称/所属学生/学号
 * - 筛选：档案类型 / 档案状态
 * - 分页：每页 10 条，基于"搜索+筛选"后的结果计算页数，当前页自动修正
 * - 权限：admin 可新增/编辑/删除/批量删除；user 仅查看
 *   角色来源：Layout.vue provide 的 userRole
 */
import { ref, computed, inject, onMounted } from 'vue'
import request from '../utils/request.js'
import { addLog, LOG_TYPES } from '../store/operLog.js'
import { showToast } from '../utils/message.js'

/* ---------- 角色信息（由 Layout.vue provide 注入） ---------- */
const role = inject('userRole', 'user')
const isAdmin = computed(() => role.value === 'admin')
// 当前登录用户名（行级数据权限过滤依据：user 只能看 ownerUser 归属于自己的档案）
const userName = localStorage.getItem('userName') || ''

/* ---------- 常量 ---------- */
const PAGE_SIZE = 10 // 每页条数
// 档案类型 / 状态可选项（与后端数据口径保持一致）
const archiveTypes = ['学籍档案', '成绩档案', '奖惩档案', '党团档案', '体检档案']
const archiveStatusList = ['已归档', '待审核', '借出中']
// 所属部门可选项（模拟数据，不接后端）
const departmentList = [
  '计算机学院', '外国语学院', '经济管理学院', '机械工程学院', '文学院',
  '教务处', '学生工作处', '档案馆', '党委办公室'
]
// 密级可选项（模拟数据）
const secretLevels = ['公开', '内部', '秘密', '机密']
// 保管期限可选项
const retentionList = ['永久', '30年', '10年']

/* ---------- 数据：档案列表由后端接口提供 ---------- */
const tableData = ref([])
const stats = ref({ total: 0, pending: 0, borrowed: 0, archived: 0 })

/* ---------- 页面 loading ---------- */
const pageLoading = ref(true)
onMounted(async () => {
  await loadList()
  pageLoading.value = false
})

/** 表格数据统一别名（页面各处通过 list 读写，语义与原 store 版一致） */
const list = tableData

/* ---------- 搜索与筛选条件 ---------- */
const keyword = ref('')        // 旧关键字输入（保留兼容）
const appliedKeyword = ref('') // 已生效的搜索关键字
const filterNo = ref('')       // 档案编号筛选
const filterName = ref('')     // 档案名称筛选
const filterType = ref('')     // 档案类型筛选
const filterDept = ref('')     // 所属部门筛选
const filterSecret = ref('')   // 密级筛选
const filterStatus = ref('')   // 档案状态筛选
const dateStart = ref('')      // 形成日期起（YYYY-MM-DD）
const dateEnd = ref('')        // 形成日期止（YYYY-MM-DD）

/* ---------- 表格 loading（搜索/筛选/分页切换时展示） ---------- */
const tableLoading = ref(false)
let loadingTimer = null
/** 展示一次短暂的 loading 过渡（模拟请求耗时） */
const showTableLoading = () => {
  tableLoading.value = true
  clearTimeout(loadingTimer)
  loadingTimer = setTimeout(() => {
    tableLoading.value = false
  }, 300)
}

/** 从后端加载档案：分页、筛选、行级权限均由后端处理 */
const loadList = async () => {
  tableLoading.value = true
  try {
    const data = await request.get('/archive', {
      params: {
        page: page.value,
        size: PAGE_SIZE,
        keyword: appliedKeyword.value,
        archiveNo: filterNo.value,
        archiveName: filterName.value,
        archiveType: filterType.value,
        department: filterDept.value,
        secretLevel: filterSecret.value,
        status: filterStatus.value,
        dateStart: dateStart.value,
        dateEnd: dateEnd.value
      }
    })
    tableData.value = data.list || []
    total.value = data.total || 0
    stats.value = data.stats || stats.value
  } catch (e) {
    showToast(e.message || '加载档案失败', 'error')
  } finally {
    tableLoading.value = false
  }
}

/**
 * 触发搜索/筛选：让输入框关键字生效并回到第一页
 * - 回车、点击搜索按钮、切换下拉筛选时调用
 */
const handleSearch = () => {
  appliedKeyword.value = keyword.value
  page.value = 1 // 条件变化后回到第一页
  loadList()
}

/**
 * 重置：清空全部筛选条件并刷新列表（回第一页）
 */
const handleReset = () => {
  keyword.value = ''
  appliedKeyword.value = ''
  filterNo.value = ''
  filterName.value = ''
  filterType.value = ''
  filterDept.value = ''
  filterSecret.value = ''
  filterStatus.value = ''
  dateStart.value = ''
  dateEnd.value = ''
  page.value = 1
  loadList()
}

/**
 * 切换页码：保留当前搜索与筛选条件，仅切换页
 * @param {number} p 目标页码
 */
const goPage = (p) => {
  if (p < 1 || p > totalPages.value || p === page.value) return
  page.value = p
  loadList()
}

/**
 * 过滤后的列表（搜索 + 筛选）
 * - 关键字：档案编号 / 学生姓名 模糊匹配（基于已生效的 appliedKeyword）
 * - 类型、状态可单独或组合筛选
 * - 分页切换不影响过滤条件（条件保存在响应式变量中，与 page 解耦）
 */
/**
 * 行级数据权限过滤（先于搜索/筛选执行）：
 * - admin：全部档案可见
 * - user：仅可见 ownerUser === 当前登录用户名 的档案
 * 【权限判断位置】答辩讲解行级数据权限的核心入口
 */
/* 行级数据权限过滤（回退：移除过滤，直接读取全部档案） */
const visibleList = computed(() => list.value)

/* ---------- 顶部状态汇总数字（仅 admin 展示，基于行级过滤后的 visibleList 计算） ---------- */
const pendingCount = computed(() => stats.value.pending)
const borrowedCount = computed(() => stats.value.borrowed)
const archivedCount = computed(() => stats.value.archived)

// 后端已按条件筛选与分页；此处仅作为导出等操作的当前数据别名
const filteredList = computed(() => list.value)

/* ---------- 批量导入 / 提交归档申请（模拟实现，不接后端） ---------- */
/** 批量导入：提示功能为模拟演示 */
const handleImport = () => {
  showToast('批量导入功能为演示版，请准备 Excel 模板文件', 'info')
  addLog(LOG_TYPES.BATCH, '发起批量导入档案操作（演示）', userName, role.value)
}

/** 提交归档申请（顶部按钮）：提示并写操作日志 */
const handleApplyArchive = () => {
  showToast('归档申请已提交，等待管理员审核', 'success')
  addLog('提交归档', '批量提交归档申请（演示）', userName, role.value)
}

/**
 * 单行【提交】按钮：调用后端接口将档案状态改为"待审核"
 * @param {Object} row 当前行档案
 */
const handleSubmitArchive = async (row) => {
  try {
    await request.post(`/archive/${row.archiveNo}/submit`)
    row.status = '待审核'
    showToast(`档案【${row.archiveName}】已提交归档申请`, 'success')
    addLog('提交归档', `提交档案【${row.archiveName}】（编号：${row.archiveNo}）的归档申请`, userName, role.value)
  } catch (e) {
    showToast(e.message || '提交失败', 'error')
  }
}

/* ---------- 分页 ---------- */
const page = ref(1) // 当前页（从 1 开始）
// 满足条件的总条数（由后端分页接口返回）
const total = ref(0)
// 总页数（最少 1 页）
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
// 当前页数据（后端已分页）
const pageList = computed(() => list.value)

/* ---------- 批量选择（仅 admin） ---------- */
const selectedNos = ref([]) // 已勾选的档案编号
// 当前页是否全部选中
const isPageAllSelected = computed(
  () => pageList.value.length > 0 && pageList.value.every((r) => selectedNos.value.includes(r.archiveNo))
)
/** 全选 / 取消全选当前页 */
const togglePageSelect = () => {
  if (isPageAllSelected.value) {
    // 取消当前页勾选
    selectedNos.value = selectedNos.value.filter(
      (no) => !pageList.value.some((r) => r.archiveNo === no)
    )
  } else {
    // 追加当前页全部编号（去重）
    const set = new Set(selectedNos.value)
    pageList.value.forEach((r) => set.add(r.archiveNo))
    selectedNos.value = [...set]
  }
}

/* ---------- 档案状态样式映射 ---------- */
const statusClass = (status) =>
  ({ 已归档: 'is-archived', 待审核: 'is-pending', 借出中: 'is-borrowed' }[status] || '')

/* ---------- 查看详情弹窗 ---------- */
const detailVisible = ref(false)
const currentArchive = ref(null)
/** 附件大图预览地址：为空串表示关闭（点击缩略图打开，点遮罩空白关闭） */
const previewImage = ref('')

const openDetail = (row) => {
  currentArchive.value = row
  previewImage.value = '' // 打开新详情时清空旧的大图预览
  detailVisible.value = true
}
const closeDetail = () => {
  detailVisible.value = false
  currentArchive.value = null
  previewImage.value = '' // 关闭详情时同步关闭大图预览
}

/* ---------- 新增 / 编辑弹窗 ---------- */
const formVisible = ref(false)
const isEditing = ref(false)  // true=编辑，false=新增
const editingNo = ref('')     // 编辑目标的档案编号
const formError = ref('')     // 表单错误提示

/** 表单字段（与表格字段一致）：编号、名称、类型、学生、学号、归属学号（选填）、性别、院系、专业、班级、状态、备注 */
const emptyForm = () => ({
  archiveNo: '',
  archiveName: '',
  archiveType: '学籍档案',
  owner: '',
  studentNo: '',
  ownerStudentNo: '', // 归属学生学号（选填，留空则归 admin）
  gender: '男',
  department: '',
  major: '',
  className: '',
  status: '待审核',
  remark: ''
})

/** 表单数据对象（新增/编辑共用） */
const form = ref(emptyForm())

/** 打开新增弹窗：清空表单 */
const openAddDialog = () => {
  isEditing.value = false
  form.value = emptyForm()
  formError.value = ''
  formVisible.value = true
}

/** 打开编辑弹窗：回填当前行数据（编号不可修改） */
const openEditDialog = (row) => {
  isEditing.value = true
  editingNo.value = row.archiveNo
  form.value = {
    archiveNo: row.archiveNo,
    archiveName: row.archiveName,
    archiveType: row.archiveType,
    owner: row.owner,
    studentNo: row.studentNo,
    gender: row.gender,
    department: row.department,
    major: row.major,
    className: row.className,
    status: row.status,
    remark: row.remark
  }
  formError.value = ''
  formVisible.value = true
}

/** 重置：清空表单回到初始状态 */
const resetForm = () => {
  form.value = emptyForm()
  formError.value = ''
}

/** 关闭新增/编辑弹窗：关闭时自动清空表单 */
const closeFormDialog = () => {
  formVisible.value = false
  resetForm()
}

/**
 * 保存入口（防重复提交）：直接调用后端新增/修改接口
 */
const saving = ref(false)
const handleSave = async () => {
  if (saving.value) return
  saving.value = true
  try {
    await doSave()
  } finally {
    saving.value = false
  }
}

/**
 * 真正的保存逻辑：校验后调用 POST /api/archive 或 PUT /api/archive/:no
 */
const doSave = async () => {
  const f = form.value
  if (!f.archiveNo) return (formError.value = '档案编号不能为空')
  if (!f.archiveName) return (formError.value = '档案名称不能为空')
  if (!f.owner) return (formError.value = '所属学生不能为空')
  if (!/^\d{10}$/.test(f.studentNo)) return (formError.value = '学号必须为10位数字')
  if (!f.department) return (formError.value = '院系不能为空')
  if (!f.major) return (formError.value = '专业不能为空')
  if (!f.className) return (formError.value = '班级不能为空')

  const duplicate = list.value.some(
    (r) => r.archiveNo === f.archiveNo && r.archiveNo !== editingNo.value
  )
  if (duplicate) return (formError.value = `档案编号 ${f.archiveNo} 已存在，请重新填写`)
  formError.value = ''

  const payload = {
    archiveNo: f.archiveNo,
    archiveName: f.archiveName,
    archiveType: f.archiveType,
    owner: f.owner,
    studentNo: f.studentNo,
    gender: f.gender,
    department: f.department,
    major: f.major,
    className: f.className,
    status: f.status,
    remark: f.remark
  }

  try {
    if (isEditing.value) {
      await request.put(`/archive/${editingNo.value}`, payload)
      showToast('编辑成功', 'success')
      addLog(LOG_TYPES.EDIT, `编辑档案【${f.archiveName}】（编号：${editingNo.value} -> ${f.archiveNo}）`)
    } else {
      await request.post('/archive', payload)
      showToast('新增档案成功', 'success')
      addLog(LOG_TYPES.ADD, `新增档案【${f.archiveName}】（编号：${f.archiveNo}）`)
    }
    page.value = 1
    await loadList()
    closeFormDialog()
  } catch (e) {
    formError.value = e.message || '保存失败'
  }
}

/* ---------- 收藏（全角色，localStorage 直存，不再依赖 store） ---------- */
const FAVORITE_KEY = 'favoriteNos'

/** 读取收藏编号列表（localStorage 持久化，异常退化为空数组） */
const readFavorites = () => {
  try {
    return JSON.parse(localStorage.getItem(FAVORITE_KEY)) || []
  } catch {
    return []
  }
}

/** 收藏编号列表（响应式引用，localStorage 持久化） */
const favoriteNos = ref(readFavorites())

/** 切换收藏：已收藏则移除，未收藏则写入，返回操作后的收藏状态 */
const toggleFavoriteNo = (archiveNo) => {
  const favs = readFavorites()
  const idx = favs.indexOf(archiveNo)
  if (idx >= 0) favs.splice(idx, 1)
  else favs.push(archiveNo)
  localStorage.setItem(FAVORITE_KEY, JSON.stringify(favs))
  return idx < 0
}

/** 收藏时间本地存储 key（与 Favorites 页保持一致，用于展示"收藏时间"） */
const FAV_TIME_KEY = 'favoriteTimes'

/** 记录收藏时间（已存在则不覆盖，保留首次收藏时间） */
const recordFavTime = (archiveNo) => {
  let times = {}
  try {
    times = JSON.parse(localStorage.getItem(FAV_TIME_KEY)) || {}
  } catch {
    times = {}
  }
  if (!times[archiveNo]) {
    const d = new Date()
    const pad = (n) => String(n).padStart(2, '0')
    times[archiveNo] =
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
      `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  }
  localStorage.setItem(FAV_TIME_KEY, JSON.stringify(times))
}

/** 判断是否已收藏（admin / user 全角色可用） */
const isFavorited = (archiveNo) => favoriteNos.value.includes(archiveNo)

/** 切换收藏状态：已收藏则取消，未收藏则加入（写入 localStorage 收藏列表） */
const toggleFavorite = (row) => {
  const nowFav = toggleFavoriteNo(row.archiveNo)
  favoriteNos.value = readFavorites()
  if (nowFav) recordFavTime(row.archiveNo)
  showToast(nowFav ? '已加入我的收藏' : '已取消收藏', 'success')
}

/* ---------- 删除（仅 admin，二次确认后移入回收站） ---------- */
/**
 * ⚠️ 阶段4起删除不再是直接清除：
 * 删除 = 从正式列表移除 + 移入回收站（store/recycleBin.js），
 * 回收站页可执行还原或彻底删除。
 */

/** 确认弹窗状态（删除/批量删除/导出共用，标题与按钮文字可配置） */
const confirmVisible = ref(false)
const confirmText = ref('')          // 确认框提示文字
const confirmTitle = ref('删除确认') // 确认框标题（默认删除确认）
const confirmBtnText = ref('确定删除') // 确认按钮文字（默认确定删除）
const isDeleteConfirm = ref(true)    // 是否删除类操作（红色按钮样式）
let confirmCallback = null           // 确认后执行的回调（删除/批量删除/导出）

/**
 * 打开确认框（通用）
 * @param {string} text 提示文字
 * @param {Function} cb 确认后执行的动作
 * @param {Object} [opts] 可选配置：title 标题、btnText 按钮文字、danger 是否红色按钮
 */
const openConfirm = (text, cb, opts = {}) => {
  confirmText.value = text
  confirmTitle.value = opts.title || '删除确认'
  confirmBtnText.value = opts.btnText || '确定删除'
  isDeleteConfirm.value = opts.danger !== false
  confirmCallback = cb
  confirmVisible.value = true
}

/** 取消：关闭确认框，不做任何操作 */
const cancelConfirm = () => {
  confirmVisible.value = false
  confirmText.value = ''
  confirmCallback = null
}

/** 确认：执行回调，关闭确认框 */
const doConfirm = () => {
  if (confirmCallback) confirmCallback()
  confirmVisible.value = false
  confirmText.value = ''
  confirmCallback = null
}

/**
 * 删除单条：弹出二次确认框【确定要删除该档案吗？】
 * 确认后：从正式列表移除 + 移入回收站（追加删除人/删除时间），提示【删除成功】
 */
const handleDelete = (row) => {
  openConfirm(`确定要删除该档案吗？（编号：${row.archiveNo}）`, async () => {
    try {
      // 后端执行软删除：正式表移除，快照写入回收站
      await request.delete(`/archive/${row.archiveNo}`)
      selectedNos.value = selectedNos.value.filter((no) => no !== row.archiveNo)
      showToast('删除成功，已移入回收站', 'success')
      addLog(LOG_TYPES.DELETE, `删除档案【${row.archiveName}】（编号：${row.archiveNo}），已移入回收站`)
      await loadList()
    } catch (e) {
      showToast(e.message || '删除失败', 'error')
    }
  })
}

/* ---------- 档案导出（仅 admin，前端 mock 模拟） ---------- */
/** 导出下拉菜单显隐 */
const exportMenuVisible = ref(false)

/**
 * 导出档案：弹出二次确认，确认后执行导出
 * @param {string} scope 'filtered'=导出当前筛选结果（跟随搜索/筛选联动）；'all'=导出全部档案
 */
const handleExport = (scope) => {
  exportMenuVisible.value = false // 选择后收起下拉菜单
  const isFiltered = scope === 'filtered'
  const rows = isFiltered ? filteredList.value : list.value
  const count = rows.length

  openConfirm(
    isFiltered
      ? `确定要导出当前筛选结果吗？（共 ${count} 条，跟随搜索与筛选条件）`
      : `确定要导出全部档案吗？（共 ${count} 条）`,
    () => {
      // ⚠️ 前端 mock 模拟导出：不生成真实文件，联调时替换为导出接口调用
      // 导出内容包含表格全部字段：archiveNo / archiveName / archiveType / owner /
      // studentNo / gender / department / major / className / createUser /
      // createTime / status / remark
      showToast('导出成功，文件已生成', 'success')
    },
    { title: '导出确认', btnText: '确定导出', danger: false }
  )
}

/**
 * 批量删除：选中多条档案后才能点击（按钮 disabled 控制）
 * 确认后：批量从正式列表移除 + 移入回收站，提示【批量删除成功】
 */
const handleBatchDelete = () => {
  if (selectedNos.value.length === 0) return
  const nos = [...selectedNos.value]
  const count = nos.length
  openConfirm(`确定要删除选中的 ${count} 条档案吗？`, async () => {
    try {
      for (const no of nos) await request.delete(`/archive/${no}`)
      selectedNos.value = []
      showToast('批量删除成功', 'success')
      addLog(LOG_TYPES.BATCH, `批量删除 ${count} 条档案，已移入回收站（编号：${nos.join('、')}）`)
      await loadList()
    } catch (e) {
      showToast(e.message || '批量删除失败', 'error')
    }
  })
}
</script>

<style scoped>
.archive-list {
  position: relative;
}

/* ========== 页面 loading ========== */
.page-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 300px;
}

.page-loading-spinner {
  width: 22px;
  height: 22px;
  box-sizing: border-box;
  border: 3px solid rgba(93, 135, 181, 0.25);
  border-top-color: #5d87b5;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.page-loading-text {
  font-size: 13px;
  color: #6e94bd;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* ========== 卡片 ========== */
.table-card {
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
  margin-bottom: 16px;
}

/* ========== 多条件筛选区域：两行栅格 ========== */
.filter-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px 18px;
  padding-bottom: 14px;
  margin-bottom: 14px;
  border-bottom: 1px solid #eef3f8;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.filter-label {
  flex: none;
  width: 62px;
  font-size: 13px;
  color: #6e83a0;
  text-align: right;
}

.filter-input {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

.filter-input:focus {
  border-color: #5d87b5;
}

.filter-item .filter-select {
  flex: 1;
  min-width: 0;
  margin-left: 0;
}

/* 日期起止范围 */
.filter-date-range {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.date-sep {
  flex: none;
  font-size: 12px;
  color: #a6b4c4;
}

/* 查询 / 重置按钮（栅格最后一格右对齐） */
.filter-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.filter-actions .search-btn {
  padding: 8px 22px;
}

/* ========== 工具栏 ========== */
.toolbar-card {
  padding: 16px 20px;
}

.toolbar-left {
  display: flex;
  gap: 10px;
}

/* 批量导入按钮：描边浅蓝 */
.import-btn {
  padding: 9px 18px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.import-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 提交归档申请按钮：浅绿实底 */
.submit-apply-btn {
  padding: 9px 18px;
  font-size: 13px;
  color: #fff;
  background: #6da287;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.submit-apply-btn:hover {
  background: #7fb298;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.search-input {
  flex: 1;
  min-width: 220px;
  padding: 9px 12px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

.search-input:focus {
  border-color: #6e94bd;
}

/* 搜索按钮：低饱和蓝 */
.search-btn {
  padding: 9px 18px;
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

/* 重置按钮：浅色描边 */
.reset-btn {
  padding: 9px 18px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.reset-btn:hover {
  background: #eef3f8;
}

/* 表格区域 loading 遮罩（搜索/筛选/分页切换时） */
.table-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: rgba(255, 255, 255, 0.75);
  z-index: 5;
  min-height: 120px;
}

.filter-select {
  padding: 9px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  background: #fff;
  outline: none;
  cursor: pointer;
}

.toolbar-right {
  display: flex;
  gap: 10px;
  margin-left: auto;
}

/* 新增按钮：低饱和蓝 */
.add-btn {
  padding: 9px 18px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.add-btn:hover {
  background: #6e94bd;
}

/* ========== 导出档案按钮 + 下拉菜单 ========== */
.export-wrap {
  position: relative;
}

/* 导出按钮：浅蓝描边风格，与重置按钮同系 */
.export-btn {
  padding: 9px 18px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.export-btn:hover {
  background: #eef3f8;
}

/* 下拉菜单：绝对定位浮层 */
.export-menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  min-width: 170px;
  padding: 6px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(43, 74, 111, 0.15);
  z-index: 20;
}

.export-item {
  display: block;
  width: 100%;
  padding: 8px 12px;
  font-size: 13px;
  color: #2c3e50;
  background: transparent;
  border: none;
  border-radius: 6px;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.2s;
}

.export-item:hover {
  background: #eef3f8;
  color: #5d87b5;
}

/* 批量删除按钮：低饱和红，未勾选时置灰 */
.batch-btn {
  padding: 9px 18px;
  font-size: 13px;
  color: #fff;
  background: #d66a6a;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: opacity 0.2s;
}

.batch-btn:disabled {
  background: #c9cfd6;
  cursor: not-allowed;
}

/* ========== 表头区 ========== */
.table-header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 16px;
  padding: 18px 24px 12px;
}

/* admin 顶部状态汇总（总数/待审核/借出中/已归档） */
.header-stats {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 13px;
  color: #8496a9;
}

.header-stat-item b {
  font-weight: 600;
  color: #5d87b5;
  margin-left: 4px;
}

/* 汇总数字按状态配色：待审核黄 / 借出中蓝灰 / 已归档蓝 */
.header-stat-item b.is-pending {
  color: #c99a4b;
}

.header-stat-item b.is-borrowed {
  color: #8a9bb0;
}

.header-stat-item b.is-archived {
  color: #5d87b5;
}

/* 页码信息弱化展示 */
.header-stat-item.is-page {
  color: #a6b4c4;
}

/* 视图提示文字（admin/user 各自文案） */
.view-tip {
  margin-left: auto;
  font-size: 12px;
  color: #a6b4c4;
}

.table-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #2b4a6f;
}

.table-tip {
  font-size: 12px;
  color: #a6b4c4;
}

/* 表格容器（窄屏横向滚动） */
.table-wrap {
  overflow-x: auto;
}

/* 档案表格 */
.archive-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  min-width: 900px;
}

.archive-table th {
  text-align: left;
  padding: 10px 12px;
  color: #8496a9;
  font-weight: 500;
  white-space: nowrap;
  border-bottom: 1px solid #e3eaf2;
}

.archive-table td {
  padding: 11px 12px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
  white-space: nowrap;
}

.archive-table tr:last-child td {
  border-bottom: none;
}

/* 勾选列 */
.col-check {
  width: 40px;
}

.row-check {
  accent-color: #6e94bd;
  cursor: pointer;
}

/* 空数据提示 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 40px 0 !important;
}

/* ========== 状态标签 ========== */
.status-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 12px;
  color: #fff;
}

.status-tag.is-archived {
  background: #5d87b5; /* 已归档：低饱和蓝 */
}

.status-tag.is-pending {
  background: #c99a4b; /* 待审核：低饱和黄 */
}

.status-tag.is-borrowed {
  background: #8a9bb0; /* 借出中：蓝灰 */
}

/* ========== 操作按钮 ========== */
.op-btn {
  padding: 4px 12px;
  margin-right: 6px;
  font-size: 12px;
  border: none;
  border-radius: 4px;
  color: #fff;
  cursor: pointer;
  transition: opacity 0.2s;
}

.op-btn:last-child {
  margin-right: 0;
}

.op-btn:hover {
  opacity: 0.85;
}

.op-btn.is-view {
  background: #5d87b5;
}

.op-btn.is-edit {
  background: #c99a4b;
}

/* 提交归档申请按钮：低饱和绿 */
.op-btn.is-submit {
  background: #6da287;
}

.op-btn.is-submit:hover {
  background: #7fb298;
}

.op-btn.is-delete {
  background: #d66a6a;
}

/* 收藏按钮：浅蓝描边；已收藏为实心蓝 */
.op-btn.is-fav {
  background: #fff;
  color: #5d87b5;
  border: 1px solid #cfdce9;
}

.op-btn.is-fav-active {
  background: #5d87b5;
  color: #fff;
}

/* ========== 分页条 ========== */
.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 16px;
}

.pager-btn {
  padding: 6px 14px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.pager-btn:hover:not(:disabled) {
  background: #eef3f8;
}

.pager-btn:disabled {
  color: #c0ccdb;
  cursor: not-allowed;
}

.pager-num {
  min-width: 28px;
  padding: 5px 0;
  text-align: center;
  font-size: 12px;
  color: #5a6b80;
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
}

.pager-num.is-active {
  color: #fff;
  background: #5d87b5;
}

/* ========== 弹窗（详情 / 新增编辑共用样式） ========== */
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(43, 74, 111, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.modal-box {
  width: 480px;
  max-width: calc(100vw - 40px);
  max-height: 80vh;
  overflow-y: auto;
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

/* 基础信息：双列网格，标签与内容分开、对齐整齐 */
.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 20px;
}

/* 详情行 */
.detail-row {
  display: flex;
  align-items: flex-start;
  padding: 11px 0;
  border-bottom: 1px solid #eef3f8;
}

/* 备注整行：不受双列网格限制 */
.detail-remark-row {
  border-bottom: none;
  margin-top: 2px;
}

.detail-label {
  flex: 0 0 70px;
  font-size: 13px;
  color: #8496a9;
  line-height: 1.6;
}

.detail-value {
  flex: 1;
  font-size: 13px;
  color: #2c3e50;
  line-height: 1.6;
  word-break: break-all;
}

/* 备注：内容较多时内部滚动，高度封顶不撑破弹窗 */
.detail-remark {
  max-height: 90px;
  overflow-y: auto;
  background: #f7fafc;
  border: 1px solid #eef3f8;
  border-radius: 6px;
  padding: 8px 10px;
}

/* ========== 附件预览 ========== */
.detail-attach {
  display: flex;
  align-items: flex-start;
  padding: 14px 0 4px;
}

/* 附件缩略图容器（点击打开大图） */
.attach-thumb {
  position: relative;
  width: 100px;
  height: 76px;
  border: 1px solid #e3eaf2;
  border-radius: 6px;
  overflow: hidden;
  cursor: zoom-in;
  transition: box-shadow 0.2s;
}

.attach-thumb:hover {
  box-shadow: 0 4px 12px rgba(93, 135, 181, 0.25);
}

.attach-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* hover 角标提示"点击放大" */
.attach-tip {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 2px 0;
  font-size: 11px;
  text-align: center;
  color: #fff;
  background: rgba(43, 74, 111, 0.6);
  opacity: 0;
  transition: opacity 0.2s;
}

.attach-thumb:hover .attach-tip {
  opacity: 1;
}

/* ========== 附件大图预览遮罩：点击空白处关闭 ========== */
.preview-mask {
  position: fixed;
  inset: 0;
  background: rgba(20, 35, 55, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
}

.preview-img {
  max-width: 86vw;
  max-height: 86vh;
  border-radius: 8px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
  display: block;
}

/* 右上角关闭按钮 */
.preview-close {
  position: absolute;
  top: 20px;
  right: 24px;
  padding: 4px 12px;
  font-size: 16px;
  color: #fff;
  background: rgba(255, 255, 255, 0.18);
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.preview-close:hover {
  background: rgba(214, 106, 106, 0.8);
}

/* 表单行 */
.form-row {
  display: flex;
  align-items: center;
  padding: 8px 0;
}

.form-label {
  flex: 0 0 100px;
  font-size: 13px;
  color: #4a5b70;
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
}

.form-input:focus {
  border-color: #6e94bd;
}

/* 表单错误提示 */
.form-error {
  margin: 6px 0 0;
  font-size: 12px;
  color: #d66a6a;
}

/* 弹窗底部 */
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

/* 取消按钮：浅色描边样式 */
.modal-btn.is-plain {
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
}

.modal-btn.is-plain:hover {
  background: #eef3f8;
}

/* 危险操作按钮：删除确认用，低饱和红 */
.modal-btn.is-danger {
  background: #d66a6a;
}

.modal-btn.is-danger:hover {
  background: #e07d7d;
}

/* ========== 删除确认弹窗：窄卡片 + 提示文字 ========== */
.confirm-box {
  width: 380px;
}

.confirm-text {
  margin: 8px 0;
  font-size: 14px;
  color: #2c3e50;
  line-height: 1.8;
}
</style>
