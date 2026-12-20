/**
 * permission.js — 权限工具函数（统一权限/过滤规则入口）
 * - localStorage key 约定与 Login.vue / Layout.vue / router/index.js 保持一致：
 *   TOKEN_KEY = 'token'，TOKEN_EXPIRE_KEY = 'tokenExpire'，USER_ROLE_KEY = 'userRole'
 *   userName 单独存储：localStorage.getItem('userName')（admin / user / 学号）
 *   currentUser 单独存储：localStorage.getItem('currentUser')（登录时写入的学生完整信息，姓名取 owner）
 *   currentTeacher 单独存储：localStorage.getItem('currentTeacher')（教师完整信息，姓名取 owner）
 * - 角色三种：admin（管理员）/ teacher（教师）/ user（学生）
 * - admin 权限与过滤逻辑保持原样；teacher 仅可看任教班级，user 仅可看本人
 * - 本文件为前端演示用权限实现，联调时替换为后端权限接口
 */

/* ---------- 本地存储 key 约定 ---------- */
export const TOKEN_KEY = 'token'
export const TOKEN_EXPIRE_KEY = 'tokenExpire'
export const USER_ROLE_KEY = 'userRole'
export const USER_NAME_KEY = 'userName'
export const CURRENT_USER_KEY = 'currentUser'
export const CURRENT_TEACHER_KEY = 'currentTeacher'

/**
 * 读取当前登录角色（未登录返回空字符串）
 * @returns {string} 'admin' | 'teacher' | 'user' | ''
 */
export function getRole() {
  return localStorage.getItem(USER_ROLE_KEY) || ''
}

/**
 * 读取当前登录账号（未登录返回空字符串）
 * - admin → 'admin'；user 演示账号 → 'user'；学生 → 学号
 * @returns {string} 账号字符串
 */
export function getUserName() {
  return localStorage.getItem(USER_NAME_KEY) || ''
}

/**
 * 判断当前是否已登录（存在 token 且未过期）
 * @returns {boolean}
 */
export function isLoggedIn() {
  const token = localStorage.getItem(TOKEN_KEY)
  const expire = localStorage.getItem(TOKEN_EXPIRE_KEY)
  if (!token) return false
  if (expire && Date.now() > Number(expire)) return false
  return true
}

/**
 * 是否已登录（isLogin 为 isLoggedIn 的语义化别名，供模板/业务页简写使用）
 * @returns {boolean}
 */
export function isLogin() {
  return isLoggedIn()
}

/**
 * 是否管理员
 * @returns {boolean} userRole === 'admin' 时为 true
 */
export function isAdmin() {
  return getRole() === 'admin'
}

/**
 * 获取当前登录用户信息（未登录返回 null）
 * @returns {{account: string, name: string, role: string} | null}
 *   account 登录账号（admin / user / 学号）
 *   name    展示姓名（学生/教师取对应 currentUser/currentTeacher 的 owner，管理员沿用账号）
 *   role    角色（admin / teacher / user）
 */
export function getCurrentUser() {
  const account = getUserName()
  if (!account) return null
  const role = getRole()
  const storageKey = role === 'teacher' ? CURRENT_TEACHER_KEY : CURRENT_USER_KEY
  let currentUserInfo = null
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw) currentUserInfo = JSON.parse(raw)
  } catch (error) {
    currentUserInfo = null
  }
  return {
    account,
    name: role === 'admin'
      ? account
      : role === 'teacher'
        ? (currentUserInfo && currentUserInfo.teacherName) || account
        : (currentUserInfo && currentUserInfo.owner) || account,
    role
  }
}

/**
 * 统计权限判断（页面/图表是否渲染统计内容的统一入口）
 * 档案总数、待审核、借出、已归还、档案分布、档案类型占比等全局统计，
 * 仅管理员可见：只有 userRole === 'admin' 返回 true，user、未登录一律 false
 * @returns {boolean} 是否允许查看统计
 */
export function canViewStatistics() {
  if (!isLoggedIn()) return false
  return getRole() === 'admin'
}
