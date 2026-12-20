/**
 * recycleBin.js — 档案列表 + 回收站 共享存储（前端演示用，联调时替换为后端接口）
 * 本文件为前端演示用模拟存储，联调时替换为真实接口返回
 *
 * 作用：
 * - 档案列表 archiveList：ArchiveList 页面的运行时数据（初始化自 mock 的 100 条）
 * - 回收站 recycleList：ArchiveList 删除的档案暂存处
 * - 使用模块级 ref 实现单例共享：列表页删除 → 回收站可见；回收站还原 → 列表页可见
 *
 * 回收站数据结构（在档案原字段基础上追加删除信息，不新增后端字段）：
 * - 档案原有字段：archiveNo / archiveName / archiveType / owner / ... 等
 * - 删除信息（前端临时追加）：deletedBy（删除人）、deletedAt（删除时间）
 *
 * 仅 admin 使用：删除入站 / 还原 / 彻底删除 / 批量操作
 */
import { ref } from 'vue'
import archiveList from '../mock/studentArchiveData'

/**
 * 单条档案 ownerUser 字段兜底：保证每条档案都有行级权限归属字段
 * - 优先保留原有 ownerUser
 * - 缺失时补 studentNo（学生学号），再退化为 admin（历史数据兼容）
 * @param {Object} row 档案对象
 * @returns {Object} 补齐 ownerUser 后的档案对象
 */
function withOwnerUser(row) {
  return { ...row, ownerUser: row.ownerUser || row.studentNo || 'admin' }
}

/** 正式档案列表（模块级单例，ArchiveList 与回收站还原共用）；
 *  数据源：mock/studentArchiveData（20 名学生 × 5 类 = 100 条）
 *  初始化时逐条保证 ownerUser 存在（缺失补 studentNo），避免行级过滤时数据"丢失"
 *  ★ 模块内统一使用 storeList 作为响应式源，getArchiveStore() 对外返回它 */
const storeList = ref([...archiveList].map(withOwnerUser))

/** 回收站数据（模块级单例，跨页面共享） */
const recycleList = ref([])

/**
 * 获取正式档案列表（响应式引用）
 * @returns {import('vue').Ref<Array>} 档案数组
 */
export function getArchiveStore() {
  return archiveList
}

/**
 * 获取回收站数据（响应式引用）
 * @returns {import('vue').Ref<Array>} 回收站数组
 */
export function getRecycleList() {
  return recycleList
}

/**
 * 将档案移入回收站（ArchiveList 删除时调用）
 * - 给每条档案追加 deletedBy（删除人）/ deletedAt（删除时间）
 * - 注意：同时需由调用方从正式列表移除
 * @param {Array<Object>} rows 被删除的档案数组
 * @param {string} operator 删除人（当前登录用户）
 */
export function moveToRecycle(rows, operator) {
  // 当前时间字符串（YYYY-MM-DD HH:mm:ss）
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const timeStr =
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
    `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`

  // 头部插入，最近删除的排在最前；
  // ownerUser 兜底补齐，确保移入/还原全程不丢失档案归属
  const moved = rows.map((r) => ({
    ...withOwnerUser(r),
    deletedBy: operator || 'admin',
    deletedAt: timeStr
  }))
  recycleList.value = [...moved, ...recycleList.value]
}

/**
 * 还原：从回收站移除指定编号，并放回正式档案列表头部
 * @param {Array<string>} nos 档案编号列表
 * @returns {number} 实际还原的条数
 */
export function restoreFromRecycle(nos) {
  const restored = recycleList.value.filter((r) => nos.includes(r.archiveNo))
  if (!restored.length) return 0
  // 从回收站移除
  recycleList.value = recycleList.value.filter((r) => !nos.includes(r.archiveNo))
  // 放回正式列表最前面，并剥离前端临时追加的删除信息（deletedBy/deletedAt）；
  // 剥离仅删除删除信息字段，ownerUser 归属字段完整保留（展开透传），并做兜底补齐
  const clean = restored
    .map(({ deletedBy, deletedAt, ...archive }) => archive)
    .map(withOwnerUser)
  archiveList.value = [...clean, ...archiveList.value]
  return restored.length
}

/**
 * 彻底删除：从回收站永久清除指定编号
 * @param {Array<string>} nos 档案编号列表
 */
export function purgeFromRecycle(nos) {
  recycleList.value = recycleList.value.filter((r) => !nos.includes(r.archiveNo))
}

export default recycleList

/* ==================== 新增档案归属写入（阶段：权限7-4） ==================== */

/**
 * 新增档案归属字段写入（admin 新增档案时由页面 doSave 调用）：
 * - ownerUser = 表单填写的"归属学生学号"（选填）；留空则归当前登录账号
 *   （admin 登录时当前账号即 'admin'，满足"留空归 admin"的口径）
 * - studentNo = 档案学号（表单必填的"学号"字段），归属与学生信息保持一致
 * @param {Object} archive 新档案对象（已含 studentNo 等字段）
 * @param {string} [ownerStudentNo] 表单选填的"归属学生学号"
 * @param {string} [loginUser] 当前登录账号（admin / 学号），缺省从 localStorage 读取
 * @returns {Object} 补齐 ownerUser / studentNo 后的档案对象（返回新对象，不修改入参）
 */
export function applyFormOwnership(archive, ownerStudentNo, loginUser) {
  const user = loginUser || localStorage.getItem('userName') || 'admin'
  return {
    ...archive,
    ownerUser: ownerStudentNo || user,
    studentNo: archive.studentNo || ownerStudentNo || user
  }
}

/* ==================== 行级数据权限（阶段：权限重构） ==================== */

/**
 * 行级数据权限过滤（核心亮点函数，答辩讲解位置）
 * - admin：不受 ownerUser 限制，返回全部档案
 * - user：只返回 ownerUser === 当前登录用户名 的档案（行级过滤）
 * @param {Array<Object>} list 档案数组
 * @param {string} role 当前角色（admin / user）
 * @param {string} userName 当前登录用户名
 * @returns {Array<Object>} 当前角色可见的档案
 */
export function filterByOwner(list, role, userName) {
  if (role === 'admin') return list
  return list.filter((r) => r.ownerUser === userName)
}

/** 收藏数据本地存储 key（我的收藏页面数据源） */
const FAVORITE_KEY = 'favoriteNos'

/**
 * 读取收藏的档案编号列表（localStorage 持久化）
 * @returns {string[]} 编号数组
 */
export function getFavorites() {
  try {
    return JSON.parse(localStorage.getItem(FAVORITE_KEY)) || []
  } catch {
    return []
  }
}

/**
 * 切换收藏状态（已收藏则取消，未收藏则加入）
 * @param {string} archiveNo 档案编号
 * @returns {boolean} 操作后的收藏状态
 */
export function toggleFavoriteNo(archiveNo) {
  const favs = getFavorites()
  const idx = favs.indexOf(archiveNo)
  if (idx >= 0) favs.splice(idx, 1)
  else favs.push(archiveNo)
  localStorage.setItem(FAVORITE_KEY, JSON.stringify(favs))
  return idx < 0
}
