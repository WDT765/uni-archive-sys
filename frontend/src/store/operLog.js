/**
 * operLog.js — 操作日志共享存储（前端演示用，联调时替换为后端接口）
 * 本文件为前端演示用模拟存储，联调时替换为真实接口返回
 *
 * 作用：
 * - 各页面（Login / Layout / ArchiveList / RecycleBin / Borrow…）执行动作时调用
 *   addLog 自动写入一条操作日志
 * - Log.vue 页面只读展示（不可编辑/删除），支持筛选与分页
 *
 * 日志字段（与表格字段一致）：
 * - time    操作时间 "YYYY-MM-DD HH:mm:ss"
 * - user    操作人（localStorage.userName，缺省 admin）
 * - role    操作角色（localStorage.userRole，缺省 admin）
 * - type    操作类型：登录 / 退出 / 新增档案 / 编辑档案 / 删除档案 / 还原档案 / 彻底删除 / 批量操作 / 借阅审批
 * - content 操作内容描述
 * - ip      操作 IP（前端演示假数据，联调时由后端记录真实 IP）
 */
import { ref } from 'vue'

/** 当前操作 IP（演示用假数据，整个会话固定；联调时由后端返回真实 IP） */
const FAKE_IP = '192.168.1.100'

/** 操作日志列表（模块级单例，跨页面共享，最新日志排在最前） */
const logList = ref([
  { time: '2026-11-10 08:30:12', user: 'admin', role: 'admin', type: '登录', content: '管理员 admin 登录系统', ip: FAKE_IP }
])

/** 时间格式化工具（YYYY-MM-DD HH:mm:ss） */
const formatTime = () => {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return (
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
    `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  )
}

/**
 * 写入一条操作日志（各页面动作发生时自动调用）
 * @param {string} type  操作类型
 * @param {string} content 操作内容描述
 * @param {string} [user]  操作人（不传则读 localStorage.userName，缺省 admin）
 * @param {string} [role]  操作角色（不传则读 localStorage.userRole，缺省 admin）
 */
export function addLog(type, content, user, role) {
  logList.value = [
    {
      time: formatTime(),
      user: user || localStorage.getItem('userName') || 'admin',
      role: role || localStorage.getItem('userRole') || 'admin',
      type,
      content,
      ip: FAKE_IP
    },
    ...logList.value
  ]
}

/**
 * 获取日志列表（响应式引用，Log.vue 只读展示）
 * @returns {import('vue').Ref<Array>} 日志数组
 */
export function getLogList() {
  return logList
}

/** 操作类型常量（埋点处统一引用，避免拼写不一致） */
export const LOG_TYPES = {
  LOGIN: '登录',
  LOGOUT: '退出',
  ADD: '新增档案',
  EDIT: '编辑档案',
  DELETE: '删除档案',
  RESTORE: '还原档案',
  PURGE: '彻底删除',
  BATCH: '批量操作',
  BORROW: '借阅审批',
  VIEW: '查看档案' // 教师端只读访问档案时记录，不新增管理员端页面或字段
}

export default logList
