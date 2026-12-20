/**
 * teachers.js — 教师端当前登录用户与任教班级映射（前端 mock 唯一教师身份源）
 *
 * 设计约定：
 * - 教师账号字段按需求固定：teacherName / teacherNo / title / department / taughtClasses
 * - 登录成功后由 Login.vue 将完整对象写入 localStorage['currentTeacher']
 * - 教师档案可见范围由 taughtClasses + archiveData.js 的 className / owner / studentNo 共同决定
 * - 不新增后端字段、不新增表结构，纯前端 mock 映射
 */

import archiveList from './archiveData'

/** localStorage 中保存当前登录教师完整信息的 key */
export const CURRENT_TEACHER_STORAGE_KEY = 'currentTeacher'

/** 当前登录教师（演示账号：teacher / 123456） */
export const currentTeacher = Object.freeze({
  username: 'teacher',
  password: '123456',
  role: 'teacher',
  teacherName: '李建国',
  teacherNo: 'T2022001',
  title: '讲师',
  department: '计算机学院',
  taughtClasses: ['计科2201班', '计科2403班']
})

/**
 * 从 localStorage 读取登录时写入的 currentTeacher
 * - 解析失败 / 未登录时返回 null，由页面自行兜底
 * @returns {Object|null} 当前登录教师信息，或 null
 */
export function readCurrentTeacher() {
  try {
    const raw = localStorage.getItem(CURRENT_TEACHER_STORAGE_KEY)
    if (!raw) return null
    const teacher = JSON.parse(raw)
    return teacher && typeof teacher === 'object' && teacher.teacherName ? teacher : null
  } catch (error) {
    return null
  }
}

/**
 * 获取教师任教班级内的学生身份映射（className + owner + studentNo）
 * - 数据源固定为 archiveData.js，不新增字段
 * - 用 Map 按班级分组，便于 O(1) 校验档案是否属于该教师任教范围
 * @param {Object} teacher 当前登录教师
 * @returns {Map<string, Set<string>>} 班级 → "owner|studentNo" 集合
 */
export function getTaughtStudentMap(teacher) {
  const result = new Map()
  if (!teacher || !Array.isArray(teacher.taughtClasses)) return result

  // 先建立任教班级索引，避免遍历无关档案
  const classSet = new Set(teacher.taughtClasses)
  const list = Array.isArray(archiveList) ? archiveList : []
  list.forEach((a) => {
    if (!a || !classSet.has(a.className) || !a.owner || !a.studentNo) return
    if (!result.has(a.className)) result.set(a.className, new Set())
    result.get(a.className).add(`${a.owner}|${a.studentNo}`)
  })
  return result
}

/**
 * 判断一条档案是否属于当前教师任教班级的学生
 * - 条件①：className ∈ teacher.taughtClasses
 * - 条件②：owner + studentNo 能与 archiveData.js 中该班级的学生身份匹配
 * @param {Object} archive 档案记录（来自 archiveData.js）
 * @param {Object} teacher 当前登录教师
 * @returns {boolean} 是否可见
 */
export function isTaughtArchive(archive, teacher) {
  if (!archive || !teacher) return false
  const studentMap = getTaughtStudentMap(teacher)
  const keys = studentMap.get(archive.className)
  if (!keys) return false
  return keys.has(`${archive.owner}|${archive.studentNo}`)
}

/**
 * 教师端档案查询层（前端 mock 版）：先做任教班级行级过滤，再返回列表
 * - 教师端所有页面/搜索/详情/导出都必须经过本层，禁止直接读取 archiveData 原数组
 * - 非任教班级档案在此层即被剔除，不会进入页面状态
 * @param {Object} teacher 当前登录教师
 * @returns {Array} 仅当前教师任教班级的档案
 */
export function getTeacherArchives(teacher) {
  const list = Array.isArray(archiveList) ? archiveList : []
  return list.filter((a) => isTaughtArchive(a, teacher))
}

/**
 * 按档案编号查询详情（教师端专用查询层）
 * - 先从任教班级行级过滤结果中查找，非任教班级档案编号返回 undefined
 * - 即使手动在地址栏输入 archiveNo，也拿不到无权档案
 * @param {string} archiveNo 档案编号
 * @param {Object} teacher 当前登录教师
 * @returns {Object|undefined} 可见档案，或 undefined
 */
export function getTeacherArchiveByNo(archiveNo, teacher) {
  if (!archiveNo || !teacher) return undefined
  return getTeacherArchives(teacher).find((a) => a.archiveNo === archiveNo)
}
