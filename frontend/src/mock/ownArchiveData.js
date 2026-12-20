/**
 * ownArchiveData.js — 当前登录学生本人档案 mock（前端演示）
 *
 * 设计约定：
 * - 不写死姓名/学号，所有档案均以 currentUser 为唯一身份源动态生成
 * - 字段沿用 archiveData.js（archiveNo/archiveName/archiveType/owner/studentNo/gender/
 *   department/major/className/createUser/createTime/status/remark/fileUrl）
 * - 只生成 owner === currentUser.owner 且 studentNo === currentUser.studentNo 的记录，
 *   学生端任何查询都不会拿到他人档案
 * - fileUrl 指向 public/static/archive 下的演示材料，支持在线预览
 */

/** 档案类型与演示材料映射（与系统既有 5 类档案一致） */
const ARCHIVE_TEMPLATES = [
  { type: '学籍档案', status: '已归档', sample: 1, remark: '学籍信息登记表、入学材料齐全，已核验归档' },
  { type: '成绩档案', status: '已归档', sample: 2, remark: '在校课程成绩单，已加盖教务处章' },
  { type: '奖惩档案', status: '已归档', sample: 3, remark: '校级表彰与奖学金材料，已登记归档' },
  { type: '党团档案', status: '已归档', sample: 4, remark: '入团志愿书及思想汇报材料归档完整' },
  { type: '体检档案', status: '已归档', sample: 5, remark: '入学体检报告，体检结论正常' }
]

/**
 * 根据当前登录学生生成本人档案列表
 * @param {Object} user 当前登录学生（currentUser）
 * @returns {Array} 仅本人档案
 */
export function buildOwnArchives(user) {
  if (!user || !user.owner || !user.studentNo) return []
  return ARCHIVE_TEMPLATES.map((item, index) => ({
    archiveNo: `DA-${user.studentNo}-${String(index + 1).padStart(2, '0')}`,
    archiveName: `${user.owner}-${item.type}`,
    archiveType: item.type,
    owner: user.owner,
    studentNo: user.studentNo,
    gender: user.gender || '',
    department: user.department || '',
    major: user.major || '',
    className: user.className || '',
    createUser: 'admin',
    createTime: `2026-0${index + 1}-15 09:30:00`,
    status: item.status,
    remark: item.remark,
    fileUrl: `/static/archive/sample${item.sample}.jpg`
  }))
}

/**
 * 判断一条档案是否属于当前学生（行级权限核心）
 * - 必须同时满足 owner 与 studentNo 精确匹配
 * @param {Object} archive 档案记录
 * @param {Object} user 当前登录学生
 * @returns {boolean} 是否本人档案
 */
export function isOwnArchive(archive, user) {
  if (!archive || !user) return false
  return archive.owner === user.owner && archive.studentNo === user.studentNo
}

/**
 * 从给定数据源中取当前学生档案（先过滤再返回）
 * @param {Array} list 档案数据源
 * @param {Object} user 当前登录学生
 * @returns {Array} 本人档案
 */
export function filterOwnArchives(list, user) {
  const rows = Array.isArray(list) ? list : []
  return rows.filter((a) => isOwnArchive(a, user))
}
