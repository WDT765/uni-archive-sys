/**
 * notice.js — 消息公告共享存储（前端演示用，联调时替换为后端接口）
 * 本文件为前端演示用模拟存储，联调时替换为真实接口返回
 *
 * 作用：
 * - NoticeBell.vue 铃铛组件读取/操作公告数据（跨页面共享单例）
 * - 假公告数据覆盖两类提醒：档案待审核提醒、借阅审批提醒
 *
 * 公告字段（与后端约定一致，不新增字段）：
 * - id        公告唯一标识
 * - type      公告类型：审核提醒 / 借阅审批 / 系统公告
 * - title     公告标题
 * - content   公告内容
 * - time      发布时间 "YYYY-MM-DD HH:mm:ss"
 * - read      是否已读（true / false）
 */
import { ref } from 'vue'

/** 公告列表（模块级单例，最新公告排在最前） */
const noticeList = ref([
  { id: 1, type: '审核提醒', title: '档案待审核提醒', content: '有 30 条档案处于待审核状态，请及时处理。', time: '2026-11-11 09:00:00', read: false },
  { id: 2, type: '借阅审批', title: '借阅审批提醒', content: '档案 DA2026003（借出中）有待处理的借阅审批申请。', time: '2026-11-11 08:42:10', read: false },
  { id: 3, type: '审核提醒', title: '档案待审核提醒', content: '档案 DA2026010 提交审核已超过 24 小时，请尽快审核。', time: '2026-11-10 17:30:00', read: false },
  { id: 4, type: '借阅审批', title: '借阅审批提醒', content: '档案 DA2026021 的借阅申请已到期，请确认归还情况。', time: '2026-11-10 10:15:26', read: true },
  { id: 5, type: '系统公告', title: '系统维护公告', content: '系统将于本周末 22:00-24:00 进行例行维护，请提前保存数据。', time: '2026-11-09 16:00:00', read: true }
])

/** 公告 id 自增基数（admin 发布新公告时生成） */
let nextId = 6

/**
 * 获取公告列表（响应式引用）
 * @returns {import('vue').Ref<Array>} 公告数组
 */
export function getNoticeList() {
  return noticeList
}

/**
 * 未读公告数量（响应式计算由组件侧完成，这里提供数据）
 * 组件侧：noticeList.value.filter(n => !n.read).length
 */

/**
 * 标记单条公告为已读
 * @param {number} id 公告 id
 */
export function markNoticeRead(id) {
  const target = noticeList.value.find((n) => n.id === id)
  if (target) target.read = true
}

/**
 * 全部标记为已读
 */
export function markAllRead() {
  noticeList.value.forEach((n) => {
    n.read = true
  })
}

/**
 * admin 发布公告：追加到列表最前（默认未读）
 * @param {Object} notice { type, title, content }（time 自动生成，read 默认 false）
 */
export function publishNotice(notice) {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const timeStr =
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
    `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`

  noticeList.value = [
    { id: nextId++, read: false, time: timeStr, ...notice },
    ...noticeList.value
  ]
}

export default noticeList
