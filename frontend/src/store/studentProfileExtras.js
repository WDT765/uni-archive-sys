/**
 * studentProfileExtras.js — 学生端个人中心辅助数据（本地模拟）
 *
 * 作用：
 * - 头像、消息开关、登录日志统一 localStorage 持久化
 * - 所有 key 均按 currentUser.studentNo 隔离，学生之间互不串号
 * - 不新增后端接口，不修改 currentUser 的既有字段
 */

/** 读取 JSON（解析失败返回 fallback） */
function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch (error) {
    return fallback
  }
}

/** 写入 JSON */
function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (error) {
    // 隐私模式 / 容量超限：静默降级为内存态
  }
}

/** 当前学生 key 后缀 */
const suffix = (user) => (user && user.studentNo ? user.studentNo : 'guest')

/* ---------- 头像 ---------- */
/** 读取头像 Data URL（无头像返回空字符串） */
export function getAvatar(user) {
  try {
    return localStorage.getItem(`studentAvatar_${suffix(user)}`) || ''
  } catch (error) {
    return ''
  }
}

/**
 * 保存头像（本地模拟，仅 Data URL）
 * @param {Object} user 当前学生
 * @param {string} dataUrl 头像 Data URL
 */
export function setAvatar(user, dataUrl) {
  try {
    if (dataUrl) localStorage.setItem(`studentAvatar_${suffix(user)}`, String(dataUrl))
    else localStorage.removeItem(`studentAvatar_${suffix(user)}`)
  } catch (error) {
    // 静默降级
  }
}

/* ---------- 消息开关 ---------- */
/** 读取消息开关（默认开启） */
export function getMessageEnabled(user) {
  const settings = readJson(`studentSettings_${suffix(user)}`, {})
  return settings.messageEnabled !== false
}

/**
 * 设置消息开关
 * @param {Object} user 当前学生
 * @param {boolean} enabled 是否开启
 */
export function setMessageEnabled(user, enabled) {
  const settings = readJson(`studentSettings_${suffix(user)}`, {})
  writeJson(`studentSettings_${suffix(user)}`, { ...settings, messageEnabled: !!enabled })
}

/* ---------- 登录日志 ---------- */
/** 生成时间字符串 */
const nowText = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** 简易设备识别（前端演示，不引入依赖） */
function deviceName() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  if (/Windows/i.test(ua)) return 'Windows 桌面端'
  if (/Mac/i.test(ua)) return 'macOS 桌面端'
  if (/Android/i.test(ua)) return 'Android 移动端'
  if (/iPhone|iPad/i.test(ua)) return 'iOS 移动端'
  return 'Web 浏览器'
}

/**
 * 读取登录日志，首次访问时补充演示记录与本次登录记录
 * @param {Object} user 当前学生
 * @returns {Array} 登录日志（最新在前）
 */
export function getLoginLogs(user) {
  const key = `studentLoginLogs_${suffix(user)}`
  let logs = readJson(key, [])
  if (!Array.isArray(logs)) logs = []
  if (logs.length === 0) {
    logs = [
      { time: '2026-11-08 09:12:40', device: 'Windows 桌面端 · Chrome', ip: '192.168.1.100', status: '成功' },
      { time: '2026-11-05 14:36:18', device: 'Android 移动端 · Chrome', ip: '192.168.1.102', status: '成功' }
    ]
  }
  const today = nowText().slice(0, 10)
  if (!logs.some((item) => item.time && item.time.slice(0, 10) === today)) {
    logs = [
      { time: nowText(), device: `${deviceName()} · Web`, ip: '192.168.1.100', status: '成功', current: true },
      ...logs
    ]
    writeJson(key, logs)
  }
  return logs
}
