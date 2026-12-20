/**
 * 轻量弹窗提示工具（不引入第三方依赖）— 阶段5-1 美化版
 * - 支持类型：success 成功 / error 错误 / warning 警告
 * - 顶部居中展示，带图标（✓ / ✕ / !）、滑入滑出动画，2.5s 自动消失
 * - 可在任意模块（如路由守卫）中直接调用，无 Vue 实例依赖
 */

/** 各类型图标与配色（低饱和配色，与系统主色一致） */
const TOAST_THEME = {
  success: { icon: '✓', bg: '#6da287' },  // 成功绿
  error: { icon: '✕', bg: '#d66a6a' },    // 危险红
  warning: { icon: '!', bg: '#c99a4b' }   // 警告橙
}

/**
 * 显示弹窗提示
 * @param {string} message 提示文字
 * @param {'success'|'error'|'warning'} type 提示类型，默认 warning
 */
export function showToast(message, type = 'warning') {
  // 主题（未知类型回退 warning）
  const theme = TOAST_THEME[type] || TOAST_THEME.warning

  // 创建弹窗容器
  const toast = document.createElement('div')
  toast.className = `app-toast app-toast--${type}`

  // 结构：图标圆点 + 文字
  toast.innerHTML =
    `<span class="app-toast__icon">${theme.icon}</span>` +
    `<span class="app-toast__text"></span>`
  toast.querySelector('.app-toast__text').textContent = message

  // 内联样式（保证独立可用，不依赖全局 css）
  Object.assign(toast.style, {
    position: 'fixed',
    top: '60px',
    left: '50%',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    zIndex: '9999',
    padding: '10px 20px',
    borderRadius: '8px',
    fontSize: '14px',
    color: '#fff',
    background: theme.bg,
    boxShadow: '0 6px 20px rgba(43, 74, 111, 0.25)',
    opacity: '0',
    transform: 'translate(-50%, -12px)', // 初始位置偏上，配合滑入动画
    transition: 'opacity 0.25s ease, transform 0.25s ease',
    pointerEvents: 'none'
  })

  // 图标圆点样式
  const icon = toast.querySelector('.app-toast__icon')
  Object.assign(icon.style, {
    flex: 'none',
    width: '18px',
    height: '18px',
    lineHeight: '18px',
    textAlign: 'center',
    fontSize: '12px',
    fontWeight: '700',
    color: theme.bg,
    background: '#fff',
    borderRadius: '50%'
  })

  document.body.appendChild(toast)

  // 淡入 + 下滑到位
  requestAnimationFrame(() => {
    toast.style.opacity = '1'
    toast.style.transform = 'translate(-50%, 0)'
  })

  // 2.5s 后淡出上滑并移除
  setTimeout(() => {
    toast.style.opacity = '0'
    toast.style.transform = 'translate(-50%, -12px)'
    setTimeout(() => toast.remove(), 300)
  }, 2500)
}
