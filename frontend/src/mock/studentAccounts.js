/**
 * studentAccounts.js — 前端模拟账号
 * 前端模拟账号，账号为学号，密码统一123456。
 *
 * 生成规则（只读 @/mock/archiveData，不修改任何档案数据）：
 * - 遍历 100 条档案，每条提取一位学生 → 生成一个登录账号：
 *   · account    登录账号 = 学号 studentNo
 *   · password   统一 '123456'
 *   · name       学生姓名 = owner
 *   · role       固定 'user'
 *   · department 院系 / major 专业 / className 班级（与档案一致）
 * - 唯一性修复：若 studentNo 为空 或 与其他账号重复，则改用档案编号 archiveNo
 *   作为 account 兜底，保证 100 个账号互不重复（登录页 findStudentAccount 可稳定命中）
 */
import archiveList from './archiveData'

/**
 * 生成唯一账号：
 * - studentNo 有效（非空且未被占用）→ 直接使用
 * - studentNo 为空 或 重复 → 改用 archiveNo 作为账号兜底
 * @param {string} studentNo 学号
 * @param {string} archiveNo 档案编号（兜底账号）
 * @param {Set<string>} usedSet 已占用账号集合
 * @returns {string} 唯一的登录账号
 */
function buildUniqueAccount(studentNo, archiveNo, usedSet) {
  // 学号非空且未重复：直接使用
  if (studentNo && !usedSet.has(studentNo)) {
    usedSet.add(studentNo)
    return studentNo
  }
  // 学号为空或重复：用档案编号兜底；若 archiveNo 也冲突则追加后缀防极端情况
  let unique = archiveNo
  while (usedSet.has(unique)) {
    unique += '-x'
  }
  usedSet.add(unique)
  return unique
}

/* ---------- 遍历 100 条档案生成学生账号（档案数据只读） ---------- */
/** 已占用账号集合（保证账号互不重复） */
const usedAccounts = new Set()

const studentAccounts = archiveList.map((item) => ({
  // 登录账号：学号；为空或重复时用档案编号兜底
  account: buildUniqueAccount(item.studentNo, item.archiveNo, usedAccounts),
  // 统一演示密码
  password: '123456',
  // 学生姓名：档案所属学生
  name: item.owner,
  // 学生账号固定为普通用户角色
  role: 'user',
  // 院系 / 专业 / 班级：与档案信息一致
  department: item.department,
  major: item.major,
  className: item.className
}))

/**
 * 根据输入账号查找学生
 * @param {string} account 登录账号（学号）
 * @returns {Object|null} 学生账号对象；找不到返回 null
 */
export function findStudentAccount(account) {
  return studentAccounts.find(item => item.account === account) || null
}

/**
 * 获取全部学生账号
 * @returns {Array<Object>} 100 个学生账号数组
 */
export function getAllStudentAccounts() {
  return studentAccounts
}

export default studentAccounts
