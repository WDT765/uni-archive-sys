/**
 * currentUser.js — 当前登录学生（前端 mock 唯一学生用户）
 *
 * 设计约定：
 * - 本文件是系统中唯一的学生用户数据源，个人中心 / 我的档案 / 侧边栏用户名均读取它
 * - 登录成功后由 Login.vue 将完整对象写入 localStorage['currentUser']（token 单独存 token key）
 * - 字段与 archiveData.js 中档案记录保持一致（owner / studentNo / gender / department / major / className），
 *   另含登录所需 username / password / role，不改造后端表结构
 * - 不再新增其他 mock 学生账号，也不再用「学生 + 学号」拼接姓名，避免多个学生串号
 *
 * 注意：password 仅为前端演示数据，真实项目禁止把明文密码写入 localStorage。
 */

import archiveList from './archiveData'

/** localStorage 中保存当前登录学生完整信息的 key */
export const CURRENT_USER_STORAGE_KEY = 'currentUser'

/** 当前登录学生（演示账号：guoyatong / 123456） */
export const currentUser = Object.freeze({
  username: 'guoyatong',
  password: '123456',
  role: 'user',
  owner: '郭雅彤',
  studentNo: '2022001001',
  gender: '女',
  department: '计算机学院',
  major: '计算机科学与技术',
  className: '计科2201班'
})

/**
 * 从 localStorage 读取登录时写入的 currentUser（唯一数据源）
 * - 只读取已登录时保存的完整对象，不在业务页面重新拼装姓名
 * - 解析失败 / 未登录时返回 null，由调用方自行兜底
 * @returns {Object|null} 当前登录学生信息，或 null
 */
export function readCurrentUser() {
  try {
    const raw = localStorage.getItem(CURRENT_USER_STORAGE_KEY)
    if (!raw) return null
    const user = JSON.parse(raw)
    return user && typeof user === 'object' && user.owner ? user : null
  } catch (error) {
    // JSON 损坏时视为未登录，避免脏数据导致页面崩溃
    return null
  }
}

/**
 * 判断一条档案是否属于当前学生（行级归属匹配）
 * - 用 className（班级）+ owner / studentNo 与 archiveData.js 记录匹配，不新增字段
 * @param {Object} archive 档案记录
 * @param {Object} user 当前登录学生
 * @returns {boolean} 是否本人档案
 */
export function isOwnArchive(archive, user) {
  if (!archive || !user) return false
  return (
    archive.className === user.className &&
    archive.owner === user.owner &&
    archive.studentNo === user.studentNo
  )
}

/**
 * 从 archiveData.js 中取出当前学生的档案（只读，不修改 mock 数据）
 * @param {Object} user 当前登录学生
 * @returns {Array} 本人档案列表
 */
export function getOwnArchivesFromMock(user) {
  const list = Array.isArray(archiveList) ? archiveList : []
  return list.filter((a) => isOwnArchive(a, user))
}
