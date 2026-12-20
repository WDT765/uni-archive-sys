<template>
  <!--
    登录页（后端联调版：调用 /api/auth/login、角色跳转、弹窗提示、免登录兜底）
    - 布局：左右分栏，左侧系统信息区（固定占比），右侧登录卡片居中
    - 校验：账号/密码/验证码 blur 触发，提交时全量校验，回车快捷提交
    - 验证码：前端模拟生成 4 位（大写字母+数字），点击验证码块刷新
    - 记住账号：登录成功后把 currentUser 完整对象写入 localStorage（前端演示用，真实项目禁止明文存储密码）
    - 登录请求：传参 account / password / code，返回 token + 当前用户完整信息
    - 角色跳转：admin -> 管理员档案管理页；user -> 普通用户档案查询页
    - 免登录兜底：localStorage 中存在未过期 token 时，直接按角色跳转
  -->
  <div class="login-page">
    <!-- ========== 左侧系统信息区 ========== -->
    <aside class="login-aside">
      <div class="aside-content">
        <!-- 系统大标题 -->
        <h1 class="system-title">高校教学档案管理系统</h1>
        <!-- 简短项目介绍 -->
        <p class="system-desc">
          面向高校教学管理场景，提供教学档案的统一归档、分类检索与权限化管理，
          保障教学资料规范留存、便捷调用。
        </p>
        <!-- 学校名称占位 -->
        <p class="school-name">XX大学</p>
      </div>
      <!-- 底部版权信息 -->
      <p class="copyright">©2026 软件工程课程设计</p>
    </aside>

    <!-- ========== 右侧登录表单区 ========== -->
    <main class="login-main">
      <!-- 登录卡片：页面初始化 loading 时内容弱化 -->
      <div class="login-card" :class="{ 'is-page-loading': pageLoading }">
        <!-- 页面初始化 loading：卡片中央旋转圆圈 -->
        <div v-if="pageLoading" class="page-spinner-wrap">
          <span class="page-spinner"></span>
        </div>
        <!-- 卡片小标题 -->
        <h2 class="card-title">用户登录</h2>

        <!-- 登录表单：submit 事件与回车统一走 handleSubmit -->
        <form class="login-form" @submit.prevent="handleSubmit">
          <!-- 账号输入 -->
          <div class="form-item">
            <label class="form-label" for="login-account">账号 / 学号</label>
            <input
              id="login-account"
              class="form-input"
              :class="{ 'is-error': errors.account }"
              type="text"
              v-model.trim="form.account"
              placeholder="请输入账号或学号"
              :disabled="loading"
              @blur="validateAccount"
              @input="clearError('account')"
              @keyup.enter="handleSubmit"
            />
            <!-- 账号错误提示（红色文字，位于输入框下方） -->
            <p v-if="errors.account" class="error-text">{{ errors.account }}</p>
            <!-- 登录提示：浅灰小字，学生使用唯一 mock 账号登录 -->
            <p v-else class="field-hint">学生 guoyatong / 教师 teacher，初始密码 123456</p>
          </div>

          <!-- 密码输入 -->
          <div class="form-item">
            <label class="form-label" for="login-password">密码</label>
            <!-- 密码输入容器：承载输入框 + 眼睛图标 -->
            <div class="password-wrap">
              <input
                id="login-password"
                class="form-input password-input"
                :class="{ 'is-error': errors.password }"
                :type="showPassword ? 'text' : 'password'"
                v-model="form.password"
                placeholder="请输入密码"
                :disabled="loading"
                @blur="validatePassword"
                @input="clearError('password')"
                @keyup.enter="handleSubmit"
              />
              <!-- 眼睛图标按钮：点击切换明文/密文 -->
              <button
                type="button"
                class="eye-btn"
                :title="showPassword ? '隐藏密码' : '显示密码'"
                @click="togglePassword"
              >
                <!-- 睁眼（明文状态） -->
                <svg v-if="showPassword" class="eye-icon" viewBox="0 0 24 24" width="18" height="18">
                  <path
                    d="M12 4.5C7 4.5 2.7 7.6 1 12c1.7 4.4 6 7.5 11 7.5s9.3-3.1 11-7.5c-1.7-4.4-6-7.5-11-7.5z
                       M12 16.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z
                       M12 9.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z"
                    fill="currentColor"
                  />
                </svg>
                <!-- 闭眼（密文状态） -->
                <svg v-else class="eye-icon" viewBox="0 0 24 24" width="18" height="18">
                  <path
                    d="M12 4.5C7 4.5 2.7 7.6 1 12c1.7 4.4 6 7.5 11 7.5s9.3-3.1 11-7.5c-1.7-4.4-6-7.5-11-7.5z
                       M12 16.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z
                       M12 9.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z"
                    fill="currentColor"
                  />
                  <!-- 闭眼斜线 -->
                  <line x1="4" y1="20" x2="20" y2="4" stroke="currentColor" stroke-width="2" />
                </svg>
              </button>
            </div>
            <!-- 密码错误提示 -->
            <p v-if="errors.password" class="error-text">{{ errors.password }}</p>
          </div>

          <!-- 验证码输入 + 验证码展示块 -->
          <div class="form-item">
            <label class="form-label" for="login-captcha">验证码</label>
            <div class="captcha-row">
              <input
                id="login-captcha"
                class="form-input captcha-input"
                :class="{ 'is-error': errors.captcha }"
                type="text"
                v-model.trim="form.captcha"
                placeholder="请输入验证码"
                maxlength="4"
                :disabled="loading"
                @blur="validateCaptcha"
                @input="clearError('captcha')"
                @keyup.enter="handleSubmit"
              />
              <!-- 验证码展示块：点击刷新重新生成随机验证码 -->
              <div
                class="captcha-box"
                :title="'验证码：' + captchaCode + '，点击刷新'"
                @click="refreshCaptcha"
              >{{ captchaCode }}</div>
            </div>
            <!-- 验证码错误提示 -->
            <p v-if="errors.captcha" class="error-text">{{ errors.captcha }}</p>
          </div>

          <!-- 记住账号复选框：勾选后回填账号；用户信息由登录态统一保存 -->
          <div class="form-item remember-item">
            <label class="remember-label" for="login-remember">
              <input
                id="login-remember"
                class="remember-checkbox"
                type="checkbox"
                v-model="form.remember"
              />
              <span>记住账号</span>
            </label>
          </div>

          <!-- 登录提交按钮：loading 时置灰防重复点击 -->
          <button
            class="login-btn"
            type="submit"
            :class="{ 'is-loading': loading }"
            :disabled="loading"
          >
            <!-- 加载动画圆圈 -->
            <span v-if="loading" class="loading-spinner"></span>
            {{ loading ? '登录中…' : '登 录' }}
          </button>
        </form>
      </div>
    </main>
  </div>
</template>

<script setup>
/**
 * 登录页交互逻辑（完整版）
 * 校验规则：
 *  - 账号：不能为空；不能包含特殊非法符号（仅允许字母、数字、下划线、中文）
 *  - 密码：不能为空
 *  - 验证码：不能为空；且需与前端生成的验证码一致
 * 交互：
 *  - 验证码：前端模拟 4 位（大写字母+数字），点击验证码块刷新
 *  - 记住账号：登录成功后回填账号；完整用户信息由 currentUser 登录态统一保存
 *  - loading 防重复提交：按钮置灰 + 文案切换，请求返回后恢复
 * 登录：
 *  - 调用后端 POST /api/auth/login，传参 username / password（验证码仍由前端校验）
 *  - 成功：按角色跳转（admin -> /dashboard，teacher -> /teacher/home，user -> /student-dashboard）
 *  - 失败：按错误码分级弹窗提示
 * 免登录兜底：
 *  - 页面初始化时若 localStorage 中存在未过期 token，直接按角色跳转，免登录
 */
import { reactive, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from '../utils/message.js'
import { addLog, LOG_TYPES } from '../store/operLog.js'
import request from '../utils/request.js'
import { CURRENT_USER_STORAGE_KEY } from '../mock/currentUser'
import { CURRENT_TEACHER_STORAGE_KEY } from '../mock/teachers'

const router = useRouter()

/* ---------- 本地存储 key 约定（与路由守卫保持一致） ---------- */
const REMEMBER_ACCOUNT_KEY = 'rememberAccount' // 记住的账号
const TOKEN_KEY = 'token'                      // 登录凭证
const TOKEN_EXPIRE_KEY = 'tokenExpire'         // token 过期时间戳（毫秒）
const USER_ROLE_KEY = 'userRole'               // 登录角色（admin / teacher / user）
const USER_NAME_KEY = 'userName'               // 登录账号（admin / teacher / currentUser.username）

/**
 * 清空全部登录态（退出登录 / token 过期统一调用）
 * - currentUser / currentTeacher 保存完整用户身份信息，必须一并清除
 * - studentName 为旧版展示字段，兼容清理，避免退出后残留旧姓名
 */
const clearLoginState = () => {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(TOKEN_EXPIRE_KEY)
  localStorage.removeItem(USER_ROLE_KEY)
  localStorage.removeItem(USER_NAME_KEY)
  localStorage.removeItem(CURRENT_USER_STORAGE_KEY)
  localStorage.removeItem(CURRENT_TEACHER_STORAGE_KEY)
  localStorage.removeItem('studentWorkspace')
  localStorage.removeItem('studentName')
}

/* ---------- 表单数据 ---------- */
const form = reactive({
  account: '',    // 账号
  password: '',   // 密码
  captcha: '',    // 验证码
  remember: false // 记住账号
})

/* ---------- 错误提示信息 ---------- */
const errors = reactive({
  account: '',
  password: '',
  captcha: ''
})

/* ---------- 密码显隐状态 ---------- */
const showPassword = ref(false)

/* ---------- loading 状态（防重复提交） ---------- */
const loading = ref(false)

/* ---------- 页面初始化 loading（兜底校验期间展示） ---------- */
const pageLoading = ref(true)

/* ---------- 前端模拟验证码 ---------- */
const captchaCode = ref('')

/**
 * 生成 4 位随机验证码（大写字母 + 数字混合）
 * 字符集：A-Z 与 0-9
 */
const generateCaptcha = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let code = ''
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  captchaCode.value = code
}

/** 点击验证码块刷新：重新生成随机码并清空输入与错误提示 */
const refreshCaptcha = () => {
  generateCaptcha()
  form.captcha = ''
  clearError('captcha')
}

/** 切换密码明文/密文 */
const togglePassword = () => {
  showPassword.value = !showPassword.value
}

/** 清除指定字段的错误提示（输入时自动清除） */
const clearError = (field) => {
  errors[field] = ''
}

/* ---------- 校验规则 ---------- */

/**
 * 校验账号：不能为空，不能含特殊非法符号
 * 合法字符：中文、字母、数字、下划线
 * @returns {boolean} 是否通过
 */
const validateAccount = () => {
  const value = form.account
  if (!value) {
    errors.account = '账号不能为空'
  } else if (/[^\u4e00-\u9fa5a-zA-Z0-9_]/.test(value)) {
    errors.account = '账号不能包含特殊符号'
  } else {
    errors.account = ''
  }
  return !errors.account
}

/**
 * 校验密码：不能为空
 * @returns {boolean} 是否通过
 */
const validatePassword = () => {
  errors.password = form.password ? '' : '密码不能为空'
  return !errors.password
}

/**
 * 校验验证码：不能为空；需与生成的验证码一致（忽略大小写）
 * 不一致时提示并自动刷新验证码
 * @returns {boolean} 是否通过
 */
const validateCaptcha = () => {
  if (!form.captcha) {
    errors.captcha = '验证码不能为空'
  } else if (form.captcha.toUpperCase() !== captchaCode.value) {
    errors.captcha = '验证码错误，请重新输入'
    // 校验失败自动刷新验证码
    refreshCaptcha()
  } else {
    errors.captcha = ''
  }
  return !errors.captcha
}

/* ---------- 角色跳转 ---------- */

/**
 * 根据角色返回登录成功后的首页（三端首页互相隔离）
 * - admin   -> /dashboard（管理员端首页，保持原样）
 * - teacher -> /teacher/dashboard（教师端首页，仅看任教班级）
 * - user    -> /student-dashboard（学生端首页，仅看本人）
 * @param {string} role 当前登录角色
 * @returns {string} 对应角色首页路径
 */
const ROLE_HOME = {
  admin: '/dashboard',
  teacher: '/teacher/home',
  user: '/student-dashboard'
}
const getRoleHome = (role) => ROLE_HOME[role] || '/login'

/* ---------- 后端登录请求 ---------- */

/**
 * 调用后端登录接口
 * - request 拦截器自动解包 data；业务失败（code≠200）以 Error(msg) 抛出
 * - 返回结构与 saveLoginState 约定一致：token / userName / role / user / teacher / expiresIn
 * @param {{account: string, password: string}} params 登录参数
 * @returns {Promise<Object>} 登录成功的数据对象
 */
const loginRequest = ({ account, password }) =>
  request.post('/auth/login', { username: account, password })

/**
 * 保存登录态：token + 过期时间（24h）+ 角色 + 账号 + 当前身份完整信息，写入 localStorage
 * - 教师：完整 currentTeacher 写入 currentTeacher key（含任教班级）
 * - 学生：完整 currentUser 写入 currentUser key
 * - 管理员：清除学生/教师身份，避免管理员端读到其他角色数据；管理员原有逻辑不变
 */
const saveLoginState = (data) => {
  // 以服务端返回的 expiresIn 为准（毫秒），未返回时兼容原 24h 约定
  const expire = Date.now() + (Number(data.expiresIn) || 24 * 60 * 60 * 1000)
  localStorage.setItem(TOKEN_KEY, data.token)
  localStorage.setItem(TOKEN_EXPIRE_KEY, String(expire))
  localStorage.setItem(USER_ROLE_KEY, data.role)
  // 保留账号 key，供路由守卫、操作日志等既有逻辑使用
  localStorage.setItem(USER_NAME_KEY, data.userName)
  // 旧版姓名 key 不再写入，兼容清理历史残留
  localStorage.removeItem('studentName')

  // 教师与学生身份互斥写入，防止跨角色数据残留
  if (data.teacher) {
    localStorage.setItem(CURRENT_TEACHER_STORAGE_KEY, JSON.stringify(data.teacher))
  } else {
    localStorage.removeItem(CURRENT_TEACHER_STORAGE_KEY)
  }
  if (data.user) {
    localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(data.user))
  } else {
    localStorage.removeItem(CURRENT_USER_STORAGE_KEY)
  }
}

/**
 * 全量校验并尝试提交（调用后端登录接口）
 * - 账号/密码为空 → 提示【账号密码不能为空】
 * - 登录成功 → 存储后端返回的登录态，提示成功并按角色跳转
 * - 登录失败 → 展示后端返回的错误信息并刷新验证码
 * - 校验通过后进入 loading 态（按钮置灰防重复点击）
 */
const handleSubmit = async () => {
  // loading 中直接忽略，防止重复提交
  if (loading.value) return

  // 空值兜底校验：账号或密码为空 → 统一提示
  if (!form.account.trim() || !form.password.trim()) {
    showToast('账号密码不能为空', 'warning')
    return
  }

  // 全量校验（输入格式 + 验证码，任一失败即阻止提交）
  const valid =
    validateAccount() && validatePassword() && validateCaptcha()
  if (!valid) return

  // 进入 loading 状态：按钮置灰、文案切换、输入框禁用
  loading.value = true
  try {
    // 调用后端登录接口：拦截器已解包 data，失败时抛出携带后端 msg 的 Error
    const data = await loginRequest({
      account: form.account,
      password: form.password
    })

    // 登录成功：保存 token + 完整身份信息；记住账号仅影响输入框回填
    saveLoginState(data)
    if (form.remember) {
      localStorage.setItem(REMEMBER_ACCOUNT_KEY, form.account)
    } else {
      localStorage.removeItem(REMEMBER_ACCOUNT_KEY)
    }
    showToast('登录成功', 'success')
    // 记录登录日志（三端角色文案区分）
    const roleLabel = { admin: '管理员', teacher: '教师', user: '普通用户' }[data.role] || '普通用户'
    addLog(
      LOG_TYPES.LOGIN,
      `${roleLabel} ${data.userName} 登录系统成功`,
      data.userName,
      data.role
    )
    // 按角色进入对应首页
    router.push(getRoleHome(data.role))
  } catch (e) {
    // 后端业务错误在 Error.message；网络异常单独兜底
    const message = (e && e.message) ? e.message : '登录失败，请稍后重试'
    showToast(message, 'error')
    refreshCaptcha()
  } finally {
    // 结束后解除 loading，恢复按钮可点击
    loading.value = false
  }
}

/* ---------- 免登录兜底 ---------- */

/**
 * 判断 localStorage 中是否存在未过期 token
 * key 约定与路由守卫保持一致
 */
const hasValidToken = () => {
  const token = localStorage.getItem(TOKEN_KEY)
  const expire = localStorage.getItem(TOKEN_EXPIRE_KEY)
  if (!token) return false
  if (expire && Date.now() > Number(expire)) {
    // token 已过期：彻底清除登录态（五个 key 全清，避免角色/身份/姓名信息残留）
    clearLoginState()
    return false
  }
  return true
}

/**
 * 页面初始化流程：
 *  1. 读取 localStorage 回填记住的账号
 *  2. 生成验证码
 *  3. 免登录兜底：存在未过期 token 时直接按角色跳转，无需再次登录
 */
onMounted(async () => {
  // 记住账号回填
  const saved = localStorage.getItem(REMEMBER_ACCOUNT_KEY)
  if (saved) {
    form.account = saved
    form.remember = true
  }
  // 生成验证码
  generateCaptcha()

  // 免登录兜底：本地存在未过期 token，直接校验角色并跳转
  if (hasValidToken()) {
    // 已登录免跳：按本地角色进入对应首页
    showToast('已登录，自动跳转…', 'success')
    router.push(getRoleHome(localStorage.getItem(USER_ROLE_KEY)))
    return
  }

  // 关闭页面初始化 loading
  pageLoading.value = false
})
</script>

<style scoped>
/* ========== 整体页面：左右分栏 ========== */
.login-page {
  display: flex;
  min-height: 100vh;
  width: 100%;
}

/* ========== 左侧信息区：固定占比，蓝灰渐变背景 ========== */
.login-aside {
  flex: 0 0 38%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 60px 48px;
  box-sizing: border-box;
  /* 低饱和度蓝灰渐变 */
  background: linear-gradient(160deg, #eef3f8 0%, #dce6f0 55%, #c9d8e8 100%);
  color: #2c3e50;
}

.aside-content {
  margin-top: 8vh;
}

.system-title {
  font-size: 30px;
  font-weight: 600;
  letter-spacing: 2px;
  margin: 0 0 20px;
  color: #2b4a6f;
}

.system-desc {
  font-size: 14px;
  line-height: 1.9;
  color: #5a6b80;
  margin: 0 0 32px;
  max-width: 420px;
}

.school-name {
  font-size: 16px;
  font-weight: 500;
  color: #3d5a80;
  margin: 0;
  padding-left: 12px;
  border-left: 3px solid #6e94bd;
}

.copyright {
  font-size: 12px;
  color: #8496a9;
  margin: 0;
}

/* ========== 右侧表单区 ========== */
.login-main {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: #f4f6f9;
}

/* ========== 登录卡片：圆角 + 柔和阴影 + 磨砂玻璃 ========== */
.login-card {
  width: 400px;
  max-width: 100%;
  padding: 40px 36px;
  box-sizing: border-box;
  border-radius: 12px;
  /* 磨砂玻璃效果 */
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.6);
  box-shadow: 0 8px 30px rgba(43, 74, 111, 0.12);
}

/* 页面初始化 loading 时：卡片内容半透明弱化 */
.login-card.is-page-loading {
  opacity: 0.4;
  pointer-events: none;
}

.card-title {
  font-size: 20px;
  font-weight: 600;
  color: #2b4a6f;
  text-align: center;
  margin: 0 0 28px;
}

/* ========== 表单项 ========== */
.form-item {
  margin-bottom: 18px;
}

.form-label {
  display: block;
  font-size: 13px;
  color: #4a5b70;
  margin-bottom: 6px;
}

/* 统一输入框样式：低饱和蓝主色 */
.form-input {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  font-size: 14px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.form-input::placeholder {
  color: #a6b4c4;
}

/* focus 高亮聚焦样式 */
.form-input:focus {
  border-color: #6e94bd;
  box-shadow: 0 0 0 3px rgba(110, 148, 189, 0.15);
}

/* 校验失败状态：红色边框 */
.form-input.is-error {
  border-color: #d66a6a;
}

.form-input.is-error:focus {
  box-shadow: 0 0 0 3px rgba(214, 106, 106, 0.12);
}

/* 禁用态：loading 期间输入框置灰 */
.form-input:disabled {
  background: #f0f3f7;
  cursor: not-allowed;
}

/* 错误提示文字：红色，位于输入框下方 */
.error-text {
  margin: 6px 0 0;
  font-size: 12px;
  color: #d66a6a;
  line-height: 1.4;
}

/* 输入框下方浅灰小字提示（学生账号说明） */
.field-hint {
  margin: 6px 0 0;
  font-size: 12px;
  color: #a6b4c4;
  line-height: 1.4;
}

/* 密码输入容器：输入框 + 眼睛图标 */
.password-wrap {
  position: relative;
}

/* 为眼睛图标预留右侧空间 */
.password-input {
  padding-right: 40px;
}

/* 眼睛图标按钮 */
.eye-btn {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  background: transparent;
  border: none;
  color: #8496a9;
  cursor: pointer;
  transition: color 0.2s;
}

.eye-btn:hover {
  color: #5d87b5;
}

.eye-icon {
  display: block;
}

/* 验证码行：输入框 + 展示块 */
.captcha-row {
  display: flex;
  gap: 10px;
}

.captcha-input {
  flex: 1;
}

/* 验证码展示块：模拟画布样式，点击刷新 */
.captcha-box {
  flex: 0 0 110px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 700;
  font-family: Georgia, 'Times New Roman', serif;
  font-style: italic;
  letter-spacing: 4px;
  color: #3d5a80;
  text-shadow: 1px 1px 0 rgba(255, 255, 255, 0.6);
  user-select: none;
  cursor: pointer;
  background: repeating-linear-gradient(
    -45deg,
    #e7eef6,
    #e7eef6 8px,
    #dde7f1 8px,
    #dde7f1 16px
  );
  border: 1px solid #cfdce9;
  border-radius: 6px;
  transition: opacity 0.2s;
}

.captcha-box:hover {
  opacity: 0.85;
}

/* 记住账号复选框 */
.remember-item {
  margin-bottom: 22px;
}

.remember-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #4a5b70;
  cursor: pointer;
}

.remember-checkbox {
  accent-color: #6e94bd;
  cursor: pointer;
}

/* ========== 登录按钮：低饱和蓝主色 ========== */
.login-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 11px 0;
  font-size: 15px;
  letter-spacing: 6px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.login-btn:hover {
  background: #6e94bd;
}

/* loading 态：按钮置灰、禁止点击 */
.login-btn.is-loading {
  background: #9db4cc;
  cursor: not-allowed;
}

/* loading 加载动画圆圈 */
.loading-spinner {
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

/* 页面初始化 loading：卡片中央旋转圆圈容器 */
.page-spinner-wrap {
  display: flex;
  justify-content: center;
  padding-bottom: 16px;
}

.page-spinner {
  width: 22px;
  height: 22px;
  box-sizing: border-box;
  border: 3px solid rgba(93, 135, 181, 0.25);
  border-top-color: #5d87b5;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* ========== 响应式：平板适配 ========== */
@media (max-width: 900px) {
  /* 窄屏下改为上下布局，左侧信息区压缩为顶部横幅 */
  .login-page {
    flex-direction: column;
  }

  .login-aside {
    flex: none;
    padding: 32px 24px;
  }

  .aside-content {
    margin-top: 0;
  }

  .system-title {
    font-size: 22px;
    margin-bottom: 12px;
  }

  .system-desc {
    margin-bottom: 16px;
  }

  .login-main {
    flex: 1;
  }
}

/* 手机极窄屏：卡片撑满留边 */
@media (max-width: 480px) {
  .login-card {
    padding: 28px 20px;
  }
}
</style>
