<template>
  <!--
    Layout.vue：登录后主布局（外层容器）
    - 结构：左侧侧边导航栏（可收起/展开）+ 右侧主内容区
    - 侧边栏：系统标题、菜单列表（按角色过滤）、底部退出登录按钮
    - 右侧：顶部导航栏（面包屑 + 用户名/角色）、<router-view> 承载子页面
    - 角色约定：admin=管理员（完整菜单）；user=普通用户（隐藏管理类业务入口）
    - 退出登录：清除 token/userRole/tokenExpire，跳转 /login，弹窗提示
    - 说明：路由配置在下一条提示词处理，本组件仅实现布局本身
  -->
  <div class="layout" :class="{ 'is-collapsed': isCollapsed }">
    <!-- ========== 左侧侧边导航栏 ========== -->
    <aside class="layout-sidebar">
      <!-- 侧边栏顶部：系统标题（收起时仅显示首字） -->
      <div class="sidebar-header">
        <h1 class="sidebar-title" v-if="!isCollapsed">高校教学档案管理系统</h1>
        <h1 class="sidebar-title sidebar-title--mini" v-else>档</h1>
      </div>

      <!-- 菜单列表：按当前角色过滤后渲染（带分组的父菜单可点击展开/收起） -->
      <nav class="sidebar-menu">
        <template v-for="(menu, i) in visibleMenus" :key="menu.path + menu.label">
          <!-- 父菜单：当前项有 group 且是该组第一项时渲染（点击展开/收起子菜单） -->
          <button
            v-if="menu.group && isFirstOfGroup(i)"
            class="menu-item menu-parent"
            :class="{ 'is-expanded': isGroupOpen(menu.group) }"
            type="button"
            @click="toggleGroup(menu.group)"
          >
            <span class="menu-text" v-if="!isCollapsed">{{ menu.group }}</span>
            <span class="menu-text menu-text-mini" v-else>编</span>
            <!-- 下拉箭头：展开向下 / 收起向右 -->
            <span class="menu-arrow" :class="{ 'is-open': isGroupOpen(menu.group) }">›</span>
          </button>
          <!-- 菜单项：非分组项始终显示；分组子菜单仅在组展开时显示 -->
          <router-link
            v-show="!menu.group || isGroupOpen(menu.group)"
            :to="menu.path"
            class="menu-item"
            :class="{ 'is-active': isActive(menu.path), 'is-sub': !!menu.group }"
          >
            <!-- 菜单图标（内联 SVG，不引入依赖） -->
            <span class="menu-icon" v-html="menu.icon"></span>
            <!-- 菜单文字（收起时隐藏） -->
            <span class="menu-text" v-if="!isCollapsed">{{ menu.label }}</span>
          </router-link>
        </template>
      </nav>

      <!-- 侧边栏底部：收起/展开按钮 + 退出登录 -->
      <div class="sidebar-footer">
        <!-- 收起/展开切换按钮 -->
        <button
          class="collapse-btn"
          :title="isCollapsed ? '展开侧边栏' : '收起侧边栏'"
          @click="isCollapsed = !isCollapsed"
        >
          <span class="collapse-arrow" :class="{ 'is-flipped': isCollapsed }">‹</span>
          <span v-if="!isCollapsed" class="collapse-text">收起</span>
        </button>

        <!-- 退出登录按钮 -->
        <button class="logout-btn" @click="handleLogout">
          <span v-if="!isCollapsed">退出登录</span>
          <span v-else title="退出登录">⏻</span>
        </button>
      </div>
    </aside>

    <!-- ========== 右侧主内容区 ========== -->
    <div class="layout-main">
      <!-- 顶部导航栏：面包屑 + 当前用户信息 -->
      <header class="layout-topbar">
        <!-- 面包屑导航：展示当前页面路径 -->
        <div class="breadcrumb">
          <span class="breadcrumb-item">首页</span>
          <span class="breadcrumb-sep">/</span>
          <span class="breadcrumb-item is-current">{{ currentMenuLabel }}</span>
        </div>

        <!-- 右上角：消息铃铛公告组件 + 当前登录用户名 + 角色 -->
        <div class="user-info">
          <!-- 消息铃铛：公告列表 / 未读红点 / admin 发布公告（面包屑与用户名展示保持原样） -->
          <NoticeBell />
          <!-- 学生显示 currentUser.owner，管理员仍显示登录账号，逻辑完全不变 -->
          <span class="user-name">{{ displayUserName }}</span>
          <!-- 角色标签：管理员蓝底 / 教师青蓝 / 学生灰底；管理员端展示不变 -->
          <span class="user-role" :class="role === 'admin' ? 'is-admin' : role === 'teacher' ? 'is-teacher' : 'is-user'">
            {{ role === 'admin' ? '管理员' : role === 'teacher' ? '教师' : '学生' }}
          </span>
        </div>
      </header>

      <!-- 主体内容：页面切换 loading + 子页面路由出口 -->
      <main class="layout-content">
        <!-- 页面切换 loading 遮罩 -->
        <div v-if="routeLoading" class="route-loading">
          <span class="route-loading-spinner"></span>
          <span class="route-loading-text">加载中…</span>
        </div>

        <!-- 子页面出口：仪表盘 / 档案列表 / 个人中心 -->
        <router-view />
      </main>
    </div>
  </div>
</template>

<script setup>
/**
 * Layout.vue 主布局逻辑
 * - 从 localStorage 读取登录态（token/userRole），与 Login.vue、路由守卫的 key 约定一致
 * - 菜单按角色过滤：user 角色隐藏新增/编辑/删除等管理类业务入口（档案管理以"档案查询"形式展示）
 * - 通过 provide 向子页面传递角色信息，便于子页面隐藏"新增/编辑/删除"按钮等业务入口
 * - 页面切换 loading：监听路由变化，短暂展示加载效果
 * - 退出登录：清除登录态并跳转登录页
 */
import { ref, computed, provide, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from '../utils/message.js'
import { addLog, LOG_TYPES } from '../store/operLog.js'
import { readCurrentUser, CURRENT_USER_STORAGE_KEY } from '../mock/currentUser'
import { readCurrentTeacher, CURRENT_TEACHER_STORAGE_KEY } from '../mock/teachers'
import NoticeBell from '../components/NoticeBell.vue'

const route = useRoute()
const router = useRouter()

/* ---------- 登录态读取（key 与 Login.vue / 路由守卫一致） ---------- */
const TOKEN_KEY = 'token'
const TOKEN_EXPIRE_KEY = 'tokenExpire'
const USER_ROLE_KEY = 'userRole'

// 当前登录用户名（登录接口返回的 userName）
const userName = ref(localStorage.getItem('userName') || '未命名用户')
// 当前登录角色：admin=管理员 / user=普通用户
const role = ref(localStorage.getItem(USER_ROLE_KEY) || 'user')

/**
 * 顶栏展示名：
 * - admin：沿用登录账号（userName），展示逻辑与改动前完全一致
 * - teacher：读取 currentTeacher.teacherName（教师姓名）
 * - user（学生）：一律读取 currentUser.owner，绝不再用「学生 + 学号」拼接
 * - 身份信息缺失时回退账号，避免顶栏空白（正常登录后不会出现）
 */
const displayUserName = computed(() => {
  if (role.value === 'admin') return userName.value
  const user = role.value === 'teacher' ? readCurrentTeacher() : readCurrentUser()
  if (!user) return userName.value
  // 教师取 teacherName，学生取 owner；均来自当前登录用户对象，绝不拼接默认名
  return role.value === 'teacher' ? user.teacherName : user.owner
})

// 向子页面提供角色信息，子页面据此隐藏"新增/编辑/删除"等管理入口
provide('userRole', role)

/* ---------- 侧边栏收起/展开 ---------- */
const isCollapsed = ref(false)

/* ---------- 菜单配置 ---------- */
/**
 * 菜单项说明：
 * - roles：允许看到的角色列表；不配置表示全部角色可见
 * - admin 可见完整管理入口；user 只见学生端菜单；teacher 只见教师端只读菜单
 * - 子页面内的"新增/编辑/删除"按钮等入口，由子页面读取注入的 userRole 自行隐藏
 */
const menus = [
  {
    path: '/dashboard',
    label: '首页仪表盘', // 仅 admin 菜单展示（user 路由仍可访问，落地页不拦截）
    roles: ['admin'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="3" width="8" height="8" rx="1.5" fill="currentColor"/><rect x="13" y="3" width="8" height="5" rx="1.5" fill="currentColor" opacity="0.5"/><rect x="13" y="10" width="8" height="11" rx="1.5" fill="currentColor"/><rect x="3" y="13" width="8" height="8" rx="1.5" fill="currentColor" opacity="0.5"/></svg>'
  },
  /* ================= 学生 / 普通用户端菜单（保留原有全部入口，仅追加新子功能） ================= */
  {
    path: '/student/home',
    label: '首页', // 新增：学生端首页概览，不替换原有首页仪表盘
    breadcrumb: '首页概览',
    roles: ['user'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill="currentColor"/></svg>'
  },
  {
    path: '/student-dashboard',
    label: '首页仪表盘', // user：首页仪表盘（学生端专属仪表盘，原有入口）
    breadcrumb: '仪表盘', // 面包屑展示为「首页 / 仪表盘」
    roles: ['user'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="3" width="8" height="8" rx="1.5" fill="currentColor"/><rect x="13" y="3" width="8" height="5" rx="1.5" fill="currentColor" opacity="0.5"/><rect x="13" y="10" width="8" height="11" rx="1.5" fill="currentColor"/><rect x="3" y="13" width="8" height="8" rx="1.5" fill="currentColor" opacity="0.5"/></svg>'
  },
  {
    path: '/student/archive-query',
    label: '档案查询', // user：学生端档案查询（涉密/未开放档案不可见，原有入口）
    roles: ['user'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  },
  {
    path: '/student/borrow',
    label: '我的借阅', // user：学生端我的借阅（借阅申请/进度，行级过滤，原有入口）
    roles: ['user'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="currentColor" opacity="0.85"/><path d="M9 11h6M9 15h4" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
  },
  {
    path: '/student/archive',
    label: '我的档案', // user：学生端本人学籍档案（只读，行级过滤，原有入口）
    roles: ['user'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 4h9l3 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor"/></svg>'
  },
  {
    path: '/student/scores',
    label: '成绩与申诉', // user：本人课程成绩、绩点与成绩申诉
    roles: ['user'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="currentColor" opacity="0.85"/><path d="M9 12h6M9 16h4" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
  },
  {
    path: '/student/materials',
    label: '材料提交', // user：竞赛证书 / 实践报告 / 志愿证明 / 实习证明
    roles: ['user'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 3l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4L7.5 17l.9-5L4.8 8.3l5-.7z" fill="currentColor"/></svg>'
  },
  {
    path: '/student/applications',
    label: '档案申请', // user：档案查阅 / 导出 / 在校证明申请与审核状态
    roles: ['user'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 3h10l4 4v14H5z" fill="currentColor" opacity="0.85"/><path d="M8 12h8M8 16h5" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
  },
  {
    path: '/student/favorites',
    label: '我的收藏', // user：学生端本人收藏档案（行级过滤，原有入口）
    roles: ['user'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z" fill="currentColor"/></svg>'
  },
  {
    path: '/student/alerts',
    label: '消息中心', // user：审核反馈 / 申请批复 / 公告通知等本人消息
    roles: ['user'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 2L1 21h22L12 2z" fill="currentColor" opacity="0.85"/><rect x="11" y="9" width="2" height="6" rx="1" fill="#fff"/><rect x="11" y="16.5" width="2" height="2" rx="1" fill="#fff"/></svg>'
  },
  {
    path: '/profile',
    label: '个人中心', // user：沿用现有个人中心，与我的档案信息一致
    roles: ['user'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" fill="currentColor"/></svg>'
  },
  /* ================= 教师端菜单（仅 teacher，只读学生档案，无管理入口） =================
   * 权限边界：teacher 整体不渲染用户管理、系统设置、分类管理、回收站、操作日志等菜单；
   * 路由守卫同时拦截非 /teacher/* 路径，直接输入地址也无法越权访问。
   * ============================================================================ */
  {
    path: '/teacher/home',
    label: '首页工作台',
    roles: ['teacher'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="3" width="7" height="9" rx="1.5" fill="currentColor"/><rect x="14" y="3" width="7" height="5" rx="1.5" fill="currentColor" opacity="0.6"/><rect x="14" y="12" width="7" height="9" rx="1.5" fill="currentColor" opacity="0.6"/><rect x="3" y="16" width="7" height="5" rx="1.5" fill="currentColor"/></svg>'
  },
  {
    path: '/teacher/archives',
    label: '我的学生档案',
    roles: ['teacher'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v6H4zM14 15h6v6h-6z" fill="currentColor" opacity="0.85"/></svg>'
  },
  {
    path: '/teacher/students',
    label: '任教班级概览',
    roles: ['teacher'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="9" cy="7" r="3.5" fill="currentColor"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5z" fill="currentColor"/><circle cx="16" cy="8" r="2.5" fill="currentColor" opacity="0.6"/><path d="M13 20c0-2.2 1.8-3.5 4-3.5s4 1.3 4 3.5" fill="currentColor" opacity="0.6"/></svg>'
  },
  {
    path: '/teacher/material-review',
    label: '学生材料审核',
    roles: ['teacher'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 3l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4L7.5 17l.9-5L4.8 8.3l5-.7z" fill="currentColor"/></svg>'
  },
  {
    path: '/teacher/apply-review',
    label: '档案申请审批',
    roles: ['teacher'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 4h16v3H4zM4 9h16v3H4zM4 14h10v3H4zM17 13v7l5-3.5z" fill="currentColor"/></svg>'
  },
  {
    path: '/teacher/appeals',
    label: '成绩申诉处理',
    roles: ['teacher'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 4h16v12H7l-3 3z" fill="currentColor" opacity="0.85"/><circle cx="9" cy="10" r="1.4" fill="#fff"/><circle cx="12" cy="10" r="1.4" fill="#fff"/><circle cx="15" cy="10" r="1.4" fill="#fff"/></svg>'
  },
  {
    path: '/teacher/class-score',
    label: '班级成绩管理',
    roles: ['teacher'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6 9h12M6 13h8M6 17h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  },
  {
    path: '/teacher/scores',
    label: '学生成绩查看',
    roles: ['teacher'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 3h11a2 2 0 0 1 2 2v16H5z" fill="currentColor" opacity="0.85"/><path d="M8 8h7M8 12h7M8 16h4" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>'
  },
  {
    path: '/teacher/honor-practice-review',
    label: '荣誉与实践审核',
    roles: ['teacher'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 2l2.4 5.4 5.9.7-4.4 4 1.3 5.8L12 15l-5.2 2.9 1.3-5.8-4.4-4 5.9-.7z" fill="currentColor"/><path d="M8 21h8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
  },
  {
    path: '/teacher/borrow-manage',
    label: '档案借阅管理',
    roles: ['teacher'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="currentColor" opacity="0.85"/><path d="M9 12h6M9 16h4" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
  },
  {
    path: '/teacher/message',
    label: '消息中心',
    roles: ['teacher'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 2L1 21h22L12 2z" fill="currentColor" opacity="0.85"/><rect x="11" y="9" width="2" height="6" rx="1" fill="#fff"/><rect x="11" y="16.5" width="2" height="2" rx="1" fill="#fff"/></svg>'
  },
  {
    path: '/teacher/profile',
    label: '个人中心',
    roles: ['teacher'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" fill="currentColor"/></svg>'
  },
  /* ================= 管理员端菜单（保持不变） ================= */
  {
    path: '/archive',
    label: '档案管理', // admin：完整管理入口（含新增/编辑/删除）
    roles: ['admin'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 4h9l3 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor"/></svg>'
  },
  {
    path: '/category',
    label: '分类管理', // 仅 admin：档案编目管理 → 分类管理（分类树 + 详情表单）
    roles: ['admin'],
    group: '档案编目管理',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v6H4zM14 15h6v6h-6z" fill="currentColor" opacity="0.85"/></svg>'
  },
  {
    path: '/number-rule',
    label: '编号规则', // 仅 admin：档案编目管理 → 编号规则（规则表格 + 编辑弹窗）
    roles: ['admin'],
    group: '档案编目管理',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 4h14a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" fill="currentColor" opacity="0.85"/><path d="M5 11h14a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z" fill="currentColor" opacity="0.6"/><path d="M5 18h9a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-1a1 1 0 0 1 1-1z" fill="currentColor" opacity="0.4"/></svg>'
  },
  {
    path: '/file-organize',
    label: '案卷整理', // 仅 admin：档案编目管理 → 案卷整理（案卷搜索/维护 + 文件管理）
    roles: ['admin'],
    group: '档案编目管理',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 4h9l3 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor" opacity="0.85"/><path d="M9 13h6M9 17h4" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
  },
  {
    path: '/archive-query',
    label: '档案查询', // 仅 admin 菜单展示（user 路由仍可访问）
    roles: ['admin'],
    group: '档案查询利用',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  },
  {
    path: '/borrow-manage',
    label: '借阅管理', // 仅 admin 菜单展示（user 路由仍可访问）
    roles: ['admin'],
    group: '档案查询利用',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="currentColor" opacity="0.85"/><path d="M9 11h6M9 15h4" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
  },
  {
    path: '/recycle',
    label: '回收站', // 仅 admin：存放已删除档案，可还原或彻底删除（user 不可见、路由拦截）
    roles: ['admin'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 7h14l-1 13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 7z" fill="currentColor" opacity="0.85"/><path d="M9 4h6a1 1 0 0 1 1 1v1h4v2H4V6h4V5a1 1 0 0 1 1-1z" fill="currentColor"/></svg>'
  },
  {
    path: '/statistics',
    label: '统计分析', // 仅 admin：页面与图表均仅管理员可见
    roles: ['admin'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="4" y="12" width="4" height="8" rx="1" fill="currentColor"/><rect x="10" y="7" width="4" height="13" rx="1" fill="currentColor" opacity="0.7"/><rect x="16" y="3" width="4" height="17" rx="1" fill="currentColor" opacity="0.5"/></svg>'
  },
  {
    path: '/favorites',
    label: '我的收藏', // 仅 admin 菜单展示
    roles: ['admin'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z" fill="currentColor"/></svg>'
  },
  {
    path: '/alerts',
    label: '预警中心', // 仅 admin 菜单展示
    roles: ['admin'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 2L1 21h22L12 2z" fill="currentColor" opacity="0.85"/><rect x="11" y="9" width="2" height="6" rx="1" fill="#fff"/><rect x="11" y="16.5" width="2" height="2" rx="1" fill="#fff"/></svg>'
  },
  {
    path: '/log',
    label: '操作日志', // 仅 admin：各页面关键操作流水（只读）
    roles: ['admin'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 3h9l4 4v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="currentColor" opacity="0.85"/><rect x="8" y="10" width="8" height="2" rx="1" fill="#fff"/><rect x="8" y="14" width="8" height="2" rx="1" fill="#fff"/></svg>'
  },
  {
    path: '/warehouse-info',
    label: '库房信息', // 仅 admin 菜单展示（user 路由仍可访问）
    roles: ['admin'],
    group: '库房管理',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 9l9-6 9 6v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9z" fill="currentColor" opacity="0.85"/><path d="M8 13h8v6H8z" fill="#fff"/></svg>'
  },
  {
    path: '/stock-manage',
    label: '入库出库', // 仅 admin 菜单展示（user 路由仍可访问）
    roles: ['admin'],
    group: '库房管理',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 3l7 4v5c0 4.4-3 8.2-7 9-4-.8-7-4.6-7-9V7l7-4z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 12h6M12 9v6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  },
  {
    path: '/stock-check',
    label: '库存盘点', // 仅 admin 菜单展示（user 路由仍可访问）
    roles: ['admin'],
    group: '库房管理',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M9 3h6l1 3h4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6h4l1-3z" fill="currentColor" opacity="0.85"/><path d="M9 13l2 2 4-4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  },
  {
    path: '/destroy-manage',
    label: '档案销毁管理', // 仅 admin：到期档案管理 / 手动添加待销毁 / 发起销毁申请
    roles: ['admin'],
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 7h12l-1 13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 7z" fill="currentColor" opacity="0.85"/><path d="M9 4.5h6l-.6 2H9.6L9 4.5z" fill="currentColor"/><path d="M10 10.5v6M14 10.5v6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>'
  },
  {
    path: '/system/user',
    label: '账号管理', // 仅 admin：系统管理 → 账号管理（框架占位）
    roles: ['admin'],
    group: '系统管理',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" fill="currentColor"/></svg>'
  },
  {
    path: '/system/role',
    label: '角色管理', // 仅 admin：系统管理 → 角色管理（框架占位）
    roles: ['admin'],
    group: '系统管理',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 9.5C8 19.3 5 15.5 5 11V6l7-3z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.5 11.5l2 2 3.5-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  },
  {
    path: '/system/config',
    label: '系统配置', // 仅 admin：系统管理 → 系统配置（框架占位）
    roles: ['admin'],
    group: '系统管理',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  },
  {
    path: '/system/dict',
    label: '字典管理', // 仅 admin：系统管理 → 字典管理（框架占位）
    roles: ['admin'],
    group: '系统管理',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4z" fill="currentColor" opacity="0.85"/><path d="M9 9h6M9 13h6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>'
  },
  {
    path: '/system/backup',
    label: '数据备份恢复', // 仅 admin：系统管理 → 数据备份恢复（框架占位）
    roles: ['admin'],
    group: '系统管理',
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><ellipse cx="12" cy="6" rx="7" ry="3" fill="currentColor" opacity="0.85"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
  },
  {
    path: '/profile',
    label: '个人中心',
    roles: ['admin'], // 管理员端个人中心；学生端使用学生菜单中的同名项，教师端使用 /teacher/profile
    icon: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" fill="currentColor"/></svg>'
  }
]

/** 按当前角色过滤后的可见菜单 */
const visibleMenus = computed(() =>
  menus.filter((m) => !m.roles || m.roles.includes(role.value))
)

/* ---------- 分组父菜单展开/收起（档案编目管理等） ---------- */
/** 各分组的展开状态（key：分组名，默认收起） */
const groupOpenMap = ref({})
// 初始：当前路由已在某分组子页面时，自动展开对应分组
const _currentGroup = visibleMenus.value.find(
  (m) => m.group && route.path === m.path
)
if (_currentGroup) groupOpenMap.value[_currentGroup.group] = true

/**
 * 判断 visibleMenus[i] 是否为其所在分组的第一项
 * @param {number} i 当前项下标
 * @returns {boolean}
 */
const isFirstOfGroup = (i) => {
  const prev = visibleMenus.value[i - 1]
  return !prev || prev.group !== visibleMenus.value[i].group
}

/**
 * 查询分组展开状态
 * @param {string} group 分组名
 * @returns {boolean} 是否展开（默认收起）
 */
const isGroupOpen = (group) => !!groupOpenMap.value[group]

/**
 * 切换分组展开/收起
 * @param {string} group 分组名
 */
const toggleGroup = (group) => {
  groupOpenMap.value[group] = !groupOpenMap.value[group]
}

/**
 * 当前路由对应的菜单文字（用于面包屑第二段）
 * - 优先匹配可见菜单（侧边菜单项文字），保证面包屑与菜单文案一致
 * - 未匹配时回退到路由 meta.title（如 /admin/archive 等未挂菜单的路由），
 *   避免面包屑错乱显示默认文案 —— 修复跳转时高亮/文字错位问题
 */
const currentMenuLabel = computed(() => {
  const matched = visibleMenus.value.find((m) => m.path === route.path)
  return matched ? (matched.breadcrumb || matched.label) : route.meta.title || '首页仪表盘'
})

/**
 * 判断菜单是否选中（当前路由精确匹配，实时联动）
 * - 路由切换时 watch(route.path) 已驱动视图更新，选中高亮自动跟随
 * - 管理入口与查询入口指向同一 /archive：各自角色下仅展示一个菜单项，不会同时高亮
 */
const isActive = (path) => route.path === path

/* ---------- 页面切换 loading ---------- */
const routeLoading = ref(false)

// 监听路由变化：进入新页面时短暂展示 loading 效果
watch(
  () => route.path,
  () => {
    routeLoading.value = true
    // 300ms 后隐藏，模拟轻量切换过渡
    setTimeout(() => {
      routeLoading.value = false
    }, 300)
  }
)

/* ---------- 退出登录 ---------- */
/**
 * 清除 localStorage 登录态（token、过期时间、角色、账号、当前用户完整信息）
 * 跳转登录页并弹窗提示；studentName 为旧版字段，兼容清理
 */
const handleLogout = () => {
  // 记录退出日志（需在清除 localStorage 前写入，保留操作人信息）
  addLog(LOG_TYPES.LOGOUT, `用户 ${localStorage.getItem('userName') || 'admin'} 退出登录`)
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(TOKEN_EXPIRE_KEY)
  localStorage.removeItem(USER_ROLE_KEY)
  localStorage.removeItem('userName')
  // 清空当前学生/教师身份信息，避免退出后其他角色页面仍读到数据
  localStorage.removeItem(CURRENT_USER_STORAGE_KEY)
  localStorage.removeItem(CURRENT_TEACHER_STORAGE_KEY)
  // 清空学生端提交类缓存（申诉/材料/申请/消息），防止换账号后串号
  localStorage.removeItem('studentWorkspace')
  localStorage.removeItem('studentName')
  showToast('已退出登录', 'success')
  router.push('/login')
}
</script>

<style scoped>
/* ========== 整体布局：左侧边栏 + 右侧主区 ========== */
.layout {
  display: flex;
  min-height: 100vh;
  background: #f4f6f9;
}

/* ========== 左侧侧边栏 ========== */
.layout-sidebar {
  flex: 0 0 220px;
  display: flex;
  flex-direction: column;
  background: #2b4a6f;
  color: #fff;
  transition: flex-basis 0.25s;
}

/* 收起态：侧边栏压缩为窄条 */
.layout.is-collapsed .layout-sidebar {
  flex-basis: 64px;
}

/* 菜单分组标题（档案编目管理等）：可点击展开/收起的父菜单 */
.menu-group {
  margin: 14px 16px 4px;
  padding: 0 10px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.45);
  letter-spacing: 1px;
  user-select: none;
}

/* 父菜单按钮：与 menu-item 同宽高，文字左对齐、箭头靠右 */
.menu-parent {
  display: flex;
  align-items: center;
  gap: 10px;
  width: calc(100% - 20px);
  margin: 14px 10px 2px;
  padding: 12px 20px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.85);
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background-color 0.2s, color 0.2s;
}

.menu-parent:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.menu-parent .menu-text {
  flex: 1;
}

/* 收起侧边栏时父菜单文字居中 */
.menu-text-mini {
  flex: 1;
  text-align: center;
  font-size: 12px;
}

/* 下拉箭头：默认向右（收起），展开时旋转 90° 变向下 */
.menu-arrow {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.55);
  transition: transform 0.2s;
  transform-origin: center;
  display: inline-block;
}

.menu-arrow.is-open {
  transform: rotate(90deg);
}

/* 分组子菜单项：相对一级菜单缩进（与二级菜单风格一致） */
.menu-item.is-sub {
  padding-left: 34px;
  margin-left: 20px;
  margin-top: 0;
  font-size: 13px;
}

/* 侧边栏顶部系统标题 */
.sidebar-header {
  padding: 20px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}

.sidebar-title {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 1px;
  margin: 0;
  line-height: 1.5;
  color: #fff;
}

/* 收起态仅显示单字 */
.sidebar-title--mini {
  font-size: 18px;
  text-align: center;
}

/* ========== 菜单列表 ========== */
.sidebar-menu {
  flex: 1;
  padding: 12px 0;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
  margin: 2px 10px;
  border-radius: 6px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.75);
  text-decoration: none;
  transition: background-color 0.2s, color 0.2s;
}

.menu-item:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

/* 菜单选中高亮 */
.menu-item.is-active {
  background: #5d87b5;
  color: #fff;
}

.menu-icon {
  display: flex;
  align-items: center;
  flex: none;
}

/* 收起态：菜单项居中 */
.layout.is-collapsed .menu-item {
  justify-content: center;
  padding: 12px 0;
  margin: 2px 8px;
}

/* ========== 侧边栏底部 ========== */
.sidebar-footer {
  padding: 12px 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
}

/* 收起/展开按钮 */
.collapse-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 8px 0;
  margin-bottom: 8px;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: rgba(255, 255, 255, 0.6);
  font-size: 12px;
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s;
}

.collapse-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.collapse-arrow {
  display: inline-block;
  transition: transform 0.25s;
}

/* 收起后箭头翻转 */
.collapse-arrow.is-flipped {
  transform: rotate(180deg);
}

.layout.is-collapsed .collapse-btn {
  justify-content: center;
}

/* 退出登录按钮 */
.logout-btn {
  width: 100%;
  padding: 9px 0;
  font-size: 13px;
  color: #fff;
  background: rgba(214, 106, 106, 0.55);
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.logout-btn:hover {
  background: #d66a6a;
}

/* ========== 右侧主内容区 ========== */
.layout-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

/* 顶部导航栏 */
.layout-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 52px;
  padding: 0 24px;
  background: #fff;
  border-bottom: 1px solid #e3eaf2;
}

/* 面包屑导航 */
.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #8496a9;
}

.breadcrumb-item.is-current {
  color: #2b4a6f;
  font-weight: 500;
}

.breadcrumb-sep {
  color: #c0ccdb;
}

/* 右上角用户信息 */
.user-info {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-name {
  font-size: 13px;
  color: #2c3e50;
}

/* 角色标签 */
.user-role {
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  color: #fff;
}

.user-role.is-admin {
  background: #5d87b5;
}

.user-role.is-user {
  background: #9db4cc;
}

/* 教师角色标签：青蓝描边风格，区别于管理员与学生 */
.user-role.is-teacher {
  color: #3f6a99;
  background: #eaf1f8;
  border: 1px solid #cfdce9;
}

/* ========== 主体内容 ========== */
.layout-content {
  position: relative;
  flex: 1;
  padding: 20px 24px;
  overflow: auto;
  /* 侧边栏收起/展开时，内容区留白平滑过渡，布局无跳变 */
  transition: padding 0.25s;
}

/* 页面切换 loading 遮罩 */
.route-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: rgba(244, 246, 249, 0.7);
  z-index: 10;
}

.route-loading-spinner {
  width: 20px;
  height: 20px;
  box-sizing: border-box;
  border: 3px solid rgba(93, 135, 181, 0.25);
  border-top-color: #5d87b5;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.route-loading-text {
  font-size: 13px;
  color: #6e94bd;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* ========== 响应式：平板适配 ========== */
@media (max-width: 900px) {
  /* 窄屏默认收起侧边栏 */
  .layout {
    flex-direction: row;
  }

  .layout-sidebar {
    flex-basis: 64px;
  }

  .sidebar-title,
  .menu-text,
  .collapse-text {
    display: none;
  }
}
</style>
