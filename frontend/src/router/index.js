/**
 * 路由配置 + 全局前置守卫（阶段2-2 改造版）
 * - /login 登录路由保持不变
 * - Layout 作为父路由，仪表盘 / 档案管理 / 回收站 / 操作日志 / 个人中心 为其子路由
 * - 登录成功默认进入仪表盘（Login.vue 中角色跳转统一指向 /dashboard）
 * - 页面标题：守卫内按 meta.title 自动拼接「页面名-高校教学档案管理系统」，
 *   浏览器标签页随路由切换实时更新
 * - 权限规则：
 *   1. 所有业务页面必须携带有效 token，否则拦截跳登录页
 *   2. meta.roles 配置的角色白名单：user 访问 admin 专属页面拦截并提示
 * - 免登录逻辑与阶段1登录代码兼容（token / tokenExpire / userRole key 约定一致）
 */
import { createRouter, createWebHistory } from 'vue-router'
import Login from '../views/Login.vue'
import Layout from '../views/Layout.vue'
import ArchiveList from '../views/ArchiveList.vue'
import Dashboard from '../views/Dashboard.vue'
import Profile from '../views/Profile.vue'
import RecycleBin from '../views/RecycleBin.vue'
import Log from '../views/Log.vue'
import Borrow from '../views/Borrow.vue'
import Statistics from '../views/Statistics.vue'
import Favorites from '../views/Favorites.vue'
import AlertCenter from '../views/AlertCenter.vue'
import CategoryManage from '../views/CategoryManage.vue'
import NumberRule from '../views/NumberRule.vue'
import FileOrganize from '../views/FileOrganize.vue'
import ArchiveQuery from '../views/ArchiveQuery.vue'
import BorrowManage from '../views/BorrowManage.vue'
import DestroyManage from '../views/DestroyManage.vue'
import WarehouseInfo from '../views/WarehouseInfo.vue'
import StockManage from '../views/StockManage.vue'
import StockCheck from '../views/StockCheck.vue'
import SystemPlaceholder from '../views/SystemPlaceholder.vue'
import SystemUser from '../views/SystemUser.vue'
import StudentDashboard from '../views/StudentDashboard.vue'
import StudentArchiveQuery from '../views/StudentArchiveQuery.vue'
import StudentBorrow from '../views/StudentBorrow.vue'
import StudentArchive from '../views/StudentArchive.vue'
import StudentFavorites from '../views/StudentFavorites.vue'
import StudentAlerts from '../views/StudentAlerts.vue'
import StudentHome from '../views/StudentHome.vue'
import StudentScores from '../views/StudentScores.vue'
import StudentApplications from '../views/StudentApplications.vue'
import StudentMaterials from '../views/StudentMaterials.vue'
import TeacherHome from '../views/teacher/TeacherHome.vue'
import TeacherArchives from '../views/teacher/TeacherArchives.vue'
import TeacherMessages from '../views/teacher/TeacherMessages.vue'
import TeacherProfile from '../views/teacher/TeacherProfile.vue'
import TeacherMaterialReview from '../views/teacher/TeacherMaterialReview.vue'
import TeacherBorrowApprove from '../views/teacher/TeacherBorrowApprove.vue'
import TeacherApplyReview from '../views/teacher/TeacherApplyReview.vue'
import TeacherClassScore from '../views/teacher/TeacherClassScore.vue'
import TeacherHonorPracticeReview from '../views/teacher/TeacherHonorPracticeReview.vue'
import TeacherStudents from '../views/teacher/TeacherStudents.vue'
import TeacherScores from '../views/teacher/TeacherScores.vue'
import TeacherAppeals from '../views/teacher/TeacherAppeals.vue'
import SystemRole from '../views/SystemRole.vue'
import SystemConfig from '../views/SystemConfig.vue'
import SystemDict from '../views/SystemDict.vue'
import SystemBackup from '../views/SystemBackup.vue'
import { showToast } from '../utils/message.js'

/**
 * 本地存储 key 约定（与 Login.vue / Layout.vue 保持一致）
 * - token：登录凭证
 * - tokenExpire：token 过期时间戳（毫秒）
 * - userRole：登录角色（admin / user）
 */
const TOKEN_KEY = 'token'
const TOKEN_EXPIRE_KEY = 'tokenExpire'
const USER_ROLE_KEY = 'userRole'

/**
 * 三端首页映射：登录后 / 越权拦截后都回到本角色首页
 * - admin 保持 /dashboard 不变；teacher / user 进入各自专属首页
 */
const ROLE_HOME = {
  admin: '/dashboard',
  teacher: '/teacher/home',
  user: '/student-dashboard'
}
const getRoleHome = (role) => ROLE_HOME[role] || '/login'

/**
 * 非管理员可访问的路径前缀（路由级角色隔离兜底）：
 * - user 仅限学生端页面与个人中心，不能通过手输地址进入 admin / teacher 页面
 * - teacher 仅限教师端页面，且无任何系统管理能力
 * - admin 不走此限制，保持原有权限完全不变
 */
const ROLE_PATHS = {
  user: ['/student-dashboard', '/student/', '/profile'],
  teacher: ['/teacher/']
}

/**
 * 判断 token 是否有效（存在且未过期）
 * 过期时自动清除登录信息
 * @returns {boolean}
 */
function hasValidToken() {
  const token = localStorage.getItem(TOKEN_KEY)
  const expire = localStorage.getItem(TOKEN_EXPIRE_KEY)
  if (!token) return false
  if (expire && Date.now() > Number(expire)) {
    // token 已过期：清除登录态
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(TOKEN_EXPIRE_KEY)
    localStorage.removeItem(USER_ROLE_KEY)
    return false
  }
  return true
}

const routes = [
  // 根路径：登录成功后默认进入仪表盘，未登录由守卫拦截到登录页
  { path: '/', redirect: '/dashboard' },

  /**
   * 登录页：无需登录即可访问（守卫放行）
   * 作用：账号密码验证码登录，成功后写入 token 并按角色跳转
   */
  {
    path: '/login',
    component: Login,
    meta: { title: '高校教学档案管理系统-登录' }
  },

  /**
   * Layout 父路由：登录后所有页面的外层容器（侧边栏 + 顶栏 + 主内容）
   * 其下所有子路由均需登录后才能访问（守卫统一校验）
   */
  {
    path: '/',
    component: Layout,
    children: [
      /**
       * 首页仪表盘：登录成功后的默认落地页
       * 权限：admin / user 均可访问（需登录）
       */
      {
        path: 'dashboard',
        component: Dashboard,
        meta: { title: '首页仪表盘', roles: ['admin', 'user'] }
      },
      /**
       * 学生端首页概览（新增）：待办 / 档案统计 / 最近通知 / 快捷入口
       * 权限：仅 user 角色；不替换原有学生仪表盘与任何既有页面
       */
      {
        path: 'student/home',
        component: StudentHome,
        meta: { title: '首页', roles: ['user'] }
      },
      /**
       * 学生端首页仪表盘：统计卡片 + 近3个月借阅柱状图 + 公告列表 + 快捷入口
       * 权限：仅 user 角色可见（管理员使用 /dashboard）
       */
      {
        path: 'student-dashboard',
        component: StudentDashboard,
        meta: { title: '仪表盘', roles: ['user'] }
      },
      /**
       * 学生端档案查询：涉密 / 未开放档案过滤，详情 + 借阅申请入口
       * 权限：仅 user 角色可见（管理员使用 /archive-query）
       */
      {
        path: 'student/archive-query',
        component: StudentArchiveQuery,
        meta: { title: '档案查询', roles: ['user'] }
      },
      /**
       * 学生端我的借阅：状态筛选 / 借阅详情 / 驳回后重新提交（行级过滤仅本人记录）
       * 权限：仅 user 角色可见（管理员使用 /borrow-manage）
       */
      {
        path: 'student/borrow',
        component: StudentBorrow,
        meta: { title: '我的借阅', roles: ['user'] }
      },
      /**
       * 学生端我的档案：本人学籍信息 + 成绩/奖惩/实习材料（只读）
       * 权限：仅 user 角色可见
       */
      {
        path: 'student/archive',
        component: StudentArchive,
        meta: { title: '我的档案', roles: ['user'] }
      },
      /**
       * 学生端成绩与申诉：本人课程成绩、绩点与申诉提交（行级过滤）
       */
      {
        path: 'student/scores',
        component: StudentScores,
        meta: { title: '成绩与申诉', roles: ['user'] }
      },
      /**
       * 学生端档案申请：档案查阅 / 导出 / 在校证明 + 审核状态（行级过滤）
       */
      {
        path: 'student/applications',
        component: StudentApplications,
        meta: { title: '档案申请', roles: ['user'] }
      },
      /**
       * 学生端材料提交：竞赛证书 / 实践报告 / 志愿证明 / 实习证明（行级过滤）
       */
      {
        path: 'student/materials',
        component: StudentMaterials,
        meta: { title: '材料提交', roles: ['user'] }
      },
      /**
       * 学生端我的收藏：本人收藏档案列表 + 详情 + 取消收藏（行级过滤）
       * 权限：仅 user 角色可见
       */
      {
        path: 'student/favorites',
        component: StudentFavorites,
        meta: { title: '我的收藏', roles: ['user'] }
      },
      /**
       * 学生端消息预警：审批通知 / 到期提醒 / 逾期预警 / 系统公告 + 标记已读
       * 权限：仅 user 角色可见（管理员使用 /alerts）
       */
      {
        path: 'student/alerts',
        component: StudentAlerts,
        meta: { title: '消息中心', roles: ['user'] }
      },
      /**
       * 教师端首页工作台（登录默认首页）：欢迎卡片 + 统计看板 + 待办列表 + 最近通知 + 快捷入口
       * 权限：仅 teacher 角色
       */
      {
        path: 'teacher/home',
        component: TeacherHome,
        meta: { title: '首页工作台', roles: ['teacher'] }
      },
      {
        path: 'teacher/archives',
        component: TeacherArchives,
        meta: { title: '我的学生档案', roles: ['teacher'] }
      },
      {
        path: 'teacher/students',
        component: TeacherStudents,
        meta: { title: '任教班级概览', roles: ['teacher'] }
      },
      {
        path: 'teacher/material-review',
        component: TeacherMaterialReview,
        meta: { title: '学生材料审核', roles: ['teacher'] }
      },
      {
        path: 'teacher/apply-review',
        component: TeacherApplyReview,
        meta: { title: '档案申请审批', roles: ['teacher'] }
      },
      {
        path: 'teacher/appeals',
        component: TeacherAppeals,
        meta: { title: '成绩申诉处理', roles: ['teacher'] }
      },
      {
        path: 'teacher/class-score',
        component: TeacherClassScore,
        meta: { title: '班级成绩管理', roles: ['teacher'] }
      },
      {
        path: 'teacher/scores',
        component: TeacherScores,
        meta: { title: '学生成绩查看', roles: ['teacher'] }
      },
      {
        path: 'teacher/honor-practice-review',
        component: TeacherHonorPracticeReview,
        meta: { title: '荣誉与实践审核', roles: ['teacher'] }
      },
      {
        path: 'teacher/borrow-manage',
        component: TeacherBorrowApprove,
        meta: { title: '档案借阅管理', roles: ['teacher'] }
      },
      {
        path: 'teacher/message',
        component: TeacherMessages,
        meta: { title: '消息中心', roles: ['teacher'] }
      },
      {
        path: 'teacher/profile',
        component: TeacherProfile,
        meta: { title: '个人中心', roles: ['teacher'] }
      },
      /**
       * 档案列表：admin 为"档案管理"（含新增/编辑/删除入口），user 为"档案查询"（仅查看）
       * 页面内按钮级权限由子页面读取注入的 userRole 控制
       * 权限：admin / user 均可访问（需登录）
       */
      {
        path: 'archive',
        component: ArchiveList,
        meta: { title: '档案管理', roles: ['admin', 'user'] }
      },
      /**
       * 个人中心：查看/维护当前登录用户信息
       * 权限：admin / user 均可访问（需登录）
       */
      {
        path: 'profile',
        component: Profile,
        meta: { title: '个人中心', roles: ['admin', 'user'] }
      },
      /**
       * 档案回收站：存放 ArchiveList 删除的档案，可还原或彻底删除
       * 权限：仅 admin 角色可访问（user 访问被守卫拦截并提示）
       */
      {
        path: 'recycle',
        component: RecycleBin,
        meta: { title: '回收站', roles: ['admin'] }
      },
      /**
       * 借阅管理：user 只见自己发起的借阅（行级过滤），admin 可审批全部
       * 权限：admin / user 均可访问（页面内按钮级控制审批权）
       */
      {
        path: 'borrow',
        component: Borrow,
        meta: { title: '借阅管理', roles: ['admin', 'user'] }
      },
      /**
       * 统计分析：统计范围跟随角色行级过滤（user 只统计自己名下档案）
       * 权限：admin / user 均可访问
       */
      {
        path: 'statistics',
        component: Statistics,
        meta: { title: '统计分析', roles: ['admin', 'user'] }
      },
      /**
       * 我的收藏：收藏的档案（经行级权限过滤，user 仅见自己名下收藏）
       * 权限：admin / user 均可访问
       */
      {
        path: 'favorites',
        component: Favorites,
        meta: { title: '我的收藏', roles: ['admin', 'user'] }
      },
      /**
       * 预警中心：user 只见自己档案相关预警，admin 见全部
       * 权限：admin / user 均可访问
       */
      {
        path: 'alerts',
        component: AlertCenter,
        meta: { title: '预警中心', roles: ['admin', 'user'] }
      },
      /**
       * 操作日志：记录各页面关键动作（登录/退出/新增/编辑/删除/还原/借阅审批），只读
       * 权限：仅 admin 角色可访问（user 访问被守卫拦截并提示）
       */
      {
        path: 'log',
        component: Log,
        meta: { title: '操作日志', roles: ['admin'] }
      },
      /**
       * 管理员专属页面（预留）：仅 admin 角色可访问
       * user 访问时被守卫拦截，提示【无权限访问该页面】并跳转登录页
       * TODO 后续替换为管理员档案管理页面组件
       */
      {
        path: 'admin/archive',
        component: ArchiveList,
        meta: { title: '档案管理', roles: ['admin'] }
      },
      /**
       * 档案编目管理 → 分类管理：档案分类树维护（左右分栏）
       * 权限：仅 admin 角色可访问（编目管理属管理端功能）
       */
      {
        path: 'category',
        component: CategoryManage,
        meta: { title: '分类管理', roles: ['admin'] }
      },
      /**
       * 档案编目管理 → 编号规则：档案编号生成规则维护（表格 + 弹窗）
       * 权限：仅 admin 角色可访问（编目管理属管理端功能）
       */
      {
        path: 'number-rule',
        component: NumberRule,
        meta: { title: '编号规则', roles: ['admin'] }
      },
      /**
       * 档案编目管理 → 案卷整理：案卷维护与案卷内文件管理（搜索 + 表格 + 弹窗）
       * 权限：仅 admin 角色可访问（编目管理属管理端功能）
       */
      {
        path: 'file-organize',
        component: FileOrganize,
        meta: { title: '案卷整理', roles: ['admin'] }
      },
      /**
       * 档案查询利用 → 档案查询：多条件档案检索（搜索 + 表格 + 详情弹窗）
       * 权限：admin / user 均可访问（纯查询，无管理操作）
       */
      {
        path: 'archive-query',
        component: ArchiveQuery,
        meta: { title: '档案查询', roles: ['admin', 'user'] }
      },
      /**
       * 档案查询利用 → 借阅管理：借阅审批 / 归还 / 催还 / 延期（按状态切换操作按钮）
       * 权限：admin / user 均可访问（模拟数据演示页）
       */
      {
        path: 'borrow-manage',
        component: BorrowManage,
        meta: { title: '借阅管理', roles: ['admin', 'user'] }
      },
      /**
       * 档案销毁管理：到期档案筛选 / 手动添加待销毁 / 发起销毁申请（批量勾选）
       * 权限：仅 admin 角色可访问（销毁属高危管理操作）
       */
      {
        path: 'destroy-manage',
        component: DestroyManage,
        meta: { title: '档案销毁管理', roles: ['admin'] }
      },
      /**
       * 库房管理 → 库房信息：库房架构树 + 节点存放档案列表（左右分栏）
       * 权限：admin / user 均可访问（纯展示页）
       */
      {
        path: 'warehouse-info',
        component: WarehouseInfo,
        meta: { title: '库房信息', roles: ['admin', 'user'] }
      },
      /**
       * 库房管理 → 入库出库：入库 / 出库记录检索与登记（标签页 + 表格 + 弹窗）
       * 权限：admin / user 均可访问（模拟数据演示页）
       */
      {
        path: 'stock-manage',
        component: StockManage,
        meta: { title: '入库出库', roles: ['admin', 'user'] }
      },
      /**
       * 库房管理 → 库存盘点：盘点记录查看 / 开始盘点 / 导出盘点报告
       * 权限：admin / user 均可访问（模拟数据演示页）
       */
      {
        path: 'stock-check',
        component: StockCheck,
        meta: { title: '库存盘点', roles: ['admin', 'user'] }
      },
      /**
       * 系统管理 → 账号管理：系统用户账号维护（框架占位页）
       * 权限：仅 admin 角色可访问（系统管理属管理员专属功能）
       */
      {
        path: 'system/user',
        component: SystemUser,
        meta: { title: '账号管理', roles: ['admin'] }
      },
      /**
       * 系统管理 → 角色管理：角色与权限配置（框架占位页）
       * 权限：仅 admin 角色可访问
       */
      {
        path: 'system/role',
        component: SystemRole,
        meta: { title: '角色管理', roles: ['admin'] }
      },
      /**
       * 系统管理 → 系统配置：系统参数配置（框架占位页）
       * 权限：仅 admin 角色可访问
       */
      {
        path: 'system/config',
        component: SystemConfig,
        meta: { title: '系统配置', roles: ['admin'] }
      },
      /**
       * 系统管理 → 字典管理：数据字典维护（框架占位页）
       * 权限：仅 admin 角色可访问
       */
      {
        path: 'system/dict',
        component: SystemDict,
        meta: { title: '字典管理', roles: ['admin'] }
      },
      /**
       * 系统管理 → 数据备份恢复：备份计划与恢复（框架占位页）
       * 权限：仅 admin 角色可访问
       */
      {
        path: 'system/backup',
        component: SystemBackup,
        meta: { title: '数据备份恢复', roles: ['admin'] }
      }
    ]
  },

  // 兜底：未匹配路由统一回到登录页（未登录）或仪表盘（已登录由守卫处理）
  { path: '/:pathMatch(.*)*', redirect: '/login' }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

/* ========== 全局前置守卫 ========== */
router.beforeEach((to, from, next) => {
  // 登录页无需鉴权，直接放行
  if (to.path === '/login') {
    next()
    return
  }

  // 1. token 校验：未携带有效 token，拦截并强制跳转登录页
  if (!hasValidToken()) {
    next('/login')
    return
  }

  // 2. 角色隔离：非 admin 只能访问本角色路径前缀，防止手输地址越权
  const role = localStorage.getItem(USER_ROLE_KEY)
  if (role !== 'admin') {
    const allowedPaths = ROLE_PATHS[role] || []
    const isAllowed = allowedPaths.some(
      (prefix) => to.path === prefix || to.path.startsWith(prefix)
    )
    if (!isAllowed) {
      showToast('无权访问该页面，已返回首页', 'error')
      next(getRoleHome(role))
      return
    }
  }

  // 3. 角色白名单校验（【权限判断位置】）：页面 meta.roles 配置了白名单时，
  //    当前角色必须在列表内；即使菜单隐藏，直接输入地址也会被拦截
  const roles = to.meta.roles
  if (roles && !roles.includes(role)) {
    // 权限不足：按角色回到对应首页，避免 teacher/user 被跳到管理员页造成循环
    showToast('权限不足，无法访问', 'error')
    next(getRoleHome(role))
    return
  }

  // 4. 同步浏览器标签页标题：格式统一为「页面名-高校教学档案管理系统」
  //    （meta.title 为短页面名，登录页自带完整标题，此处拼接后缀）
  if (to.meta && to.meta.title) {
    document.title = to.meta.title.includes('高校教学档案管理系统')
      ? to.meta.title
      : `${to.meta.title}-高校教学档案管理系统`
  }

  next()
})

export default router
