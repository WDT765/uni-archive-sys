/**
 * borrow.js — 档案借阅共享存储（前端演示用，联调时替换为后端接口）
 * 本文件为前端演示用模拟存储，联调时替换为真实接口返回
 *
 * 借阅记录字段：
 * - id         记录唯一标识
 * - archiveNo  档案编号
 * - archiveName 档案名称
 * - applicant  申请人（登录用户名，行级权限过滤依据）
 * - applyTime  申请时间
 * - status     状态：待审批 / 借出中 / 已归还
 */
import { ref } from 'vue'
import { addLog, LOG_TYPES } from './operLog.js'

/** 借阅记录（模块级单例，跨页面共享） */
const borrowList = ref([
  { id: 1, archiveNo: 'DA2026001', archiveName: '王浩轩-学籍档案', applicant: 'user', applyTime: '2026-11-10 09:30:00', status: '待审批' },
  { id: 2, archiveNo: 'DA2026003', archiveName: '李涵-成绩档案', applicant: 'user', applyTime: '2026-11-09 14:20:00', status: '借出中' },
  { id: 3, archiveNo: 'DA2026050', archiveName: '周子宁-党团档案', applicant: 'admin', applyTime: '2026-11-08 11:05:00', status: '已归还' }
])

let nextId = 4

/** 获取借阅记录（响应式引用） */
export function getBorrowList() {
  return borrowList
}

/**
 * 发起借阅申请（user/admin 均可申请自己可见的档案）
 * @param {Object} archive 档案对象
 * @param {string} userName 申请人用户名
 */
export function applyBorrow(archive, userName) {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const timeStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  borrowList.value = [
    { id: nextId++, archiveNo: archive.archiveNo, archiveName: archive.archiveName, applicant: userName, applyTime: timeStr, status: '待审批' },
    ...borrowList.value
  ]
  addLog(LOG_TYPES.BORROW, `${userName} 发起档案【${archive.archiveName}】的借阅申请`, userName)
}

/**
 * 审批借阅申请（仅 admin）：通过 → 借出中；驳回 → 已归还（演示口径）
 * @param {number} id 借阅记录 id
 * @param {boolean} approve true=通过 false=驳回
 */
export function reviewBorrow(id, approve) {
  const target = borrowList.value.find((b) => b.id === id)
  if (!target) return
  target.status = approve ? '借出中' : '已驳回'
  addLog(LOG_TYPES.BORROW, `管理员${approve ? '通过' : '驳回'}档案【${target.archiveName}】的借阅申请（申请人：${target.applicant}）`)
}

/**
 * 归还（仅 admin 操作借出中的记录）
 * @param {number} id 借阅记录 id
 */
export function returnBorrow(id) {
  const target = borrowList.value.find((b) => b.id === id)
  if (!target) return
  target.status = '已归还'
  addLog(LOG_TYPES.BORROW, `档案【${target.archiveName}】已归还（借阅人：${target.applicant}）`)
}

export default borrowList
