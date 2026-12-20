<template>
  <div class="teacher-profile">
    <!-- ========== 基础信息 ========== -->
    <div class="profile-card">
      <div class="card-head">
        <h2 class="card-title">个人信息</h2>
        <span class="readonly-tag">只读展示</span>
      </div>
      <div class="info-grid">
        <div class="info-item">
          <span class="info-label">姓名</span>
          <span class="info-value is-name">{{ info.teacherName }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">工号</span>
          <span class="info-value is-no">{{ info.teacherNo }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">职称</span>
          <span class="info-value">{{ info.title }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">院系</span>
          <span class="info-value">{{ info.department }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">角色</span>
          <span class="info-value"><span class="role-tag">教师</span></span>
        </div>
        <div class="info-item">
          <span class="info-label">上次登录</span>
          <span class="info-value">{{ lastLoginTime }}</span>
        </div>
        <div class="info-item is-full">
          <span class="info-label">任教班级</span>
          <span class="class-tags">
            <span v-for="c in info.classes" :key="c" class="class-tag">{{ c }}</span>
            <span v-if="info.classes.length === 0" class="muted">—</span>
          </span>
        </div>
      </div>
    </div>

    <!-- ========== 修改密码 ========== -->
    <div class="profile-card">
      <div class="card-head">
        <h2 class="card-title">修改登录密码</h2>
      </div>
      <div class="pwd-form">
        <div class="pwd-row">
          <label class="pwd-label">当前密码</label>
          <input class="pwd-input" type="password" v-model="pwdForm.oldPassword" placeholder="请输入当前登录密码" />
        </div>
        <div class="pwd-row">
          <label class="pwd-label">新密码</label>
          <input
            class="pwd-input"
            type="password"
            v-model="pwdForm.newPassword"
            placeholder="8-20位，需包含大小写字母和数字"
          />
          <div v-if="pwdForm.newPassword" class="pwd-strength">
            <span class="strength-bar" :style="{ width: strengthPercent + '%' }" :class="strengthClass"></span>
            <span class="strength-text" :class="strengthClass">{{ strengthText }}</span>
          </div>
        </div>
        <div class="pwd-row">
          <label class="pwd-label">确认新密码</label>
          <input class="pwd-input" type="password" v-model="pwdForm.confirmPassword" placeholder="请再次输入新密码" />
        </div>
        <div v-if="pwdError" class="form-error">{{ pwdError }}</div>
        <button class="submit-btn" type="button" @click="submitChangePassword">确认修改</button>
        <p class="form-note">🔐 密码由后端校验并加密存储，修改成功后下次登录生效。</p>
      </div>
    </div>

    <!-- ========== 登录日志 ========== -->
    <div class="profile-card">
      <div class="card-head">
        <h2 class="card-title">登录日志</h2>
        <span class="readonly-tag">最近 {{ loginLogs.length }} 条</span>
      </div>
      <div class="log-wrap">
        <table class="log-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>设备</th>
              <th>IP 地址</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, idx) in loginLogs" :key="row.time + idx">
              <td class="log-time">{{ display(row && row.time) }}</td>
              <td>{{ display(row && row.device) }}</td>
              <td class="mono">{{ display(row && row.ip) }}</td>
              <td>
                <span class="status-tag is-done">{{ display(row && row.status) }}</span>
                <span v-if="row && row.current" class="current-mark">（本次）</span>
              </td>
            </tr>
            <tr v-if="loginLogs.length === 0">
              <td colspan="4" class="empty-cell">暂无登录记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 退出登录 ========== -->
    <div class="logout-area">
      <button class="logout-btn" type="button" @click="confirmLogout">🚪 退出登录</button>
      <p class="logout-hint">退出后将清空本地登录态（localStorage），返回登录页。</p>
    </div>

    <!-- ========== 确认退出弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="logoutConfirmVisible" class="modal-mask" @click.self="logoutConfirmVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">确认退出</h3>
          </div>
          <div class="modal-body">
            <p class="confirm-text">确定要退出当前账号吗？</p>
            <p class="confirm-sub">退出后将清空本地登录数据，需要重新登录才能访问系统。</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="logoutConfirmVisible = false">取消</button>
            <button class="modal-btn is-danger" @click="doLogout">确认退出</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 教师个人中心（后端联调版）
 * - 个人信息：GET /api/auth/profile
 * - 登录日志：GET /api/auth/login-logs
 * - 修改密码：POST /api/auth/change-password
 * - 退出登录：POST /api/auth/logout
 */
import { ref, computed, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import request from '@/utils/request.js'
import { showToast } from '@/utils/message.js'

const router = useRouter()

const STORAGE_KEYS = [
  'token', 'tokenExpire', 'userRole', 'userName', 'currentUser', 'currentTeacher',
  'studentName', 'teacherWorkspace', 'studentWorkspace',
  'archive_token', 'archive_token_expire', 'archive_user_role'
]

const display = (v) => (v === undefined || v === null || v === '' ? '—' : v)
const teacher = ref({})
const loginLogs = ref([])

const info = computed(() => {
  const u = teacher.value || {}
  return {
    teacherName: display(u.teacherName),
    teacherNo: display(u.teacherNo),
    title: display(u.title),
    department: display(u.department),
    classes: Array.isArray(u.taughtClasses) && u.taughtClasses.length ? u.taughtClasses : []
  }
})

const lastLoginTime = computed(() => {
  const logs = loginLogs.value || []
  const today = new Date().toISOString().slice(0, 10)
  const prev = logs.find((l) => l && l.time && l.time.slice(0, 10) !== today)
  return prev ? prev.time : '首次登录'
})

const loadPage = async () => {
  try {
    const [profile, logs] = await Promise.all([
      request.get('/auth/profile'),
      request.get('/auth/login-logs')
    ])
    teacher.value = profile || {}
    loginLogs.value = (logs.list || []).map((row, index) => ({ ...row, current: index === 0 }))
  } catch (e) {
    showToast(e.message || '加载个人中心失败', 'error')
  }
}
onMounted(loadPage)

/* ========== 修改密码 ========== */
const pwdForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
})
const pwdError = ref('')

const PWD_PATTERNS = [
  { test: (s) => s.length >= 8, text: '长度 ≥ 8' },
  { test: (s) => s.length <= 20, text: '长度 ≤ 20' },
  { test: (s) => /[a-z]/.test(s), text: '含小写字母' },
  { test: (s) => /[A-Z]/.test(s), text: '含大写字母' },
  { test: (s) => /\d/.test(s), text: '含数字' }
]
const strengthCount = computed(() => PWD_PATTERNS.filter((p) => p.test(pwdForm.newPassword)).length)
const strengthPercent = computed(() => Math.min(100, strengthCount.value * 20))
const strengthClass = computed(() => {
  if (strengthCount.value <= 1) return 'is-weak'
  if (strengthCount.value <= 3) return 'is-mid'
  return 'is-strong'
})
const strengthText = computed(() => {
  if (strengthCount.value === 0) return ''
  if (strengthCount.value <= 1) return '弱'
  if (strengthCount.value <= 3) return '中'
  return '强'
})

const submitChangePassword = async () => {
  pwdError.value = ''
  if (!pwdForm.oldPassword) { pwdError.value = '请输入当前密码'; return }
  if (!pwdForm.newPassword) { pwdError.value = '请输入新密码'; return }
  if (!pwdForm.confirmPassword) { pwdError.value = '请确认新密码'; return }
  if (pwdForm.newPassword !== pwdForm.confirmPassword) { pwdError.value = '两次输入的新密码不一致'; return }
  const invalid = PWD_PATTERNS.find((p) => !p.test(pwdForm.newPassword))
  if (invalid) { pwdError.value = `新密码不满足要求：${invalid.text}`; return }
  if (pwdForm.newPassword === pwdForm.oldPassword) { pwdError.value = '新密码不能与当前密码相同'; return }

  try {
    await request.post('/auth/change-password', {
      oldPassword: pwdForm.oldPassword,
      newPassword: pwdForm.newPassword
    })
    showToast('密码修改成功，下次登录生效', 'success')
    pwdForm.oldPassword = ''
    pwdForm.newPassword = ''
    pwdForm.confirmPassword = ''
  } catch (e) {
    pwdError.value = e.message || '修改密码失败'
  }
}

/* ========== 退出登录 ========== */
const logoutConfirmVisible = ref(false)
const confirmLogout = () => { logoutConfirmVisible.value = true }
const doLogout = async () => {
  const name = info.value.teacherName === '—' ? '教师' : info.value.teacherName
  try {
    await request.post('/auth/logout')
  } catch (e) {
    // 即使后端退出接口失败，也要清理本地登录态，避免卡在已登录界面
  }
  STORAGE_KEYS.forEach((key) => localStorage.removeItem(key))
  logoutConfirmVisible.value = false
  showToast(`已退出登录，再见，${name}`, 'success')
  setTimeout(() => router.push('/login'), 400)
}
</script>

<style scoped>
.teacher-profile {
  display: flex; flex-direction: column; gap: 16px; max-width: 880px;
}

.profile-card {
  padding: 24px 28px; background: #fff;
  border: 1px solid #e3eaf2; border-radius: 10px;
}

.card-head {
  display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px;
}
.card-title { margin: 0; font-size: 16px; font-weight: 600; color: #2b4a6f; }
.readonly-tag {
  padding: 3px 12px; font-size: 12px; color: #8496a9;
  background: #f7fafd; border: 1px solid #e3eaf2; border-radius: 10px;
}

.muted { color: #a6b4c4; }

/* === 基础信息网格 === */
.info-grid {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 32px;
}
.info-item {
  display: flex; flex-direction: column; gap: 6px;
  padding: 12px 0; border-bottom: 1px solid #eef3f8;
}
.info-item.is-full { grid-column: 1 / -1; }
.info-label { font-size: 12px; color: #8496a9; }
.info-value { font-size: 14px; color: #2c3e50; }
.info-value.is-name { color: #2b4a6f; font-size: 16px; font-weight: 600; }
.info-value.is-no { color: #5d87b5; font-weight: 500; font-family: Consolas, Menlo, monospace; }

.role-tag {
  display: inline-block; padding: 2px 10px; font-size: 12px;
  color: #3f6a99; background: #eaf1f8; border-radius: 10px;
}
.class-tags { display: flex; flex-wrap: wrap; gap: 8px; }
.class-tag {
  padding: 2px 10px; font-size: 12px;
  color: #4d8a6d; background: #e8f4ec; border-radius: 10px;
}

/* === 修改密码 === */
.pwd-form { display: flex; flex-direction: column; gap: 14px; max-width: 460px; }
.pwd-row { display: flex; flex-direction: column; gap: 6px; }
.pwd-label { font-size: 13px; color: #6e83a0; }
.pwd-input {
  padding: 9px 12px; font-size: 14px; color: #2c3e50;
  border: 1px solid #cfdce9; border-radius: 6px; outline: none;
  font-family: inherit;
}
.pwd-input:focus { border-color: #5d87b5; box-shadow: 0 0 0 2px rgba(93, 135, 181, 0.15); }

.pwd-strength { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
.strength-bar {
  flex: 1; height: 4px; background: #eef3f8; border-radius: 2px; transition: all 0.3s;
}
.strength-bar.is-weak { background: #d66a6a; }
.strength-bar.is-mid  { background: #c99a4b; }
.strength-bar.is-strong { background: #4d8a6d; }
.strength-text { font-size: 12px; min-width: 18px; }
.strength-text.is-weak { color: #d66a6a; }
.strength-text.is-mid  { color: #c99a4b; }
.strength-text.is-strong { color: #4d8a6d; }

.form-error { margin-top: 4px; font-size: 12px; color: #d66a6a; }
.form-note { margin: -4px 0 0; font-size: 11px; color: #a6b4c4; line-height: 1.6; }

.submit-btn {
  padding: 9px 28px; font-size: 13px; color: #fff;
  background: #5d87b5; border: 1px solid #5d87b5; border-radius: 6px;
  cursor: pointer; align-self: flex-start; transition: background 0.15s;
}
.submit-btn:hover { background: #4f7aa8; }

/* === 登录日志 === */
.log-wrap { overflow-x: auto; }
.log-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.log-table th {
  padding: 10px 12px; text-align: left; font-size: 12px; font-weight: 500;
  color: #6e83a0; background: #f2f5f9; border-bottom: 1px solid #e3eaf2;
}
.log-table td {
  padding: 10px 12px; color: #2c3e50; border-bottom: 1px solid #eef3f8;
}
.log-table tr:hover td { background: #f7fafd; }

.log-time { color: #2b4a6f; white-space: nowrap; }
.mono { font-family: Consolas, Menlo, monospace; font-size: 12px; color: #6e83a0; }

.status-tag {
  display: inline-block; padding: 2px 10px; font-size: 11px; border-radius: 10px;
}
.status-tag.is-done { color: #4d8a6d; background: #e8f4ec; }
.current-mark { font-size: 11px; color: #c99a4b; margin-left: 6px; }

.empty-cell { text-align: center; color: #a6b4c4; padding: 30px 0 !important; }

/* === 退出登录 === */
.logout-area { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 4px 0; }
.logout-btn {
  padding: 10px 32px; font-size: 14px; color: #fff;
  background: linear-gradient(135deg, #d66a6a 0%, #c25555 100%);
  border: none; border-radius: 6px; cursor: pointer;
  transition: transform 0.15s, box-shadow 0.15s;
}
.logout-btn:hover { box-shadow: 0 4px 12px rgba(214, 106, 106, 0.35); transform: translateY(-1px); }
.logout-hint { margin: 0; font-size: 11px; color: #a6b4c4; }

/* === 弹窗 === */
.modal-mask {
  position: fixed; inset: 0; display: flex; align-items: center; justify-content: center;
  background: rgba(43, 74, 111, 0.4); z-index: 1000;
}
.modal-box {
  width: 420px; max-width: 92vw; background: #fff; border-radius: 10px;
  box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25); overflow: hidden;
}
.modal-header { padding: 14px 20px; border-bottom: 1px solid #eef3f8; }
.modal-title { margin: 0; font-size: 15px; color: #2b4a6f; }
.modal-body { padding: 20px; }
.confirm-text { margin: 0; font-size: 14px; color: #2c3e50; font-weight: 500; }
.confirm-sub { margin: 8px 0 0; font-size: 12px; color: #8496a9; line-height: 1.6; }
.modal-footer {
  display: flex; justify-content: flex-end; gap: 10px;
  padding: 12px 20px; border-top: 1px solid #eef3f8;
}
.modal-btn {
  padding: 7px 20px; font-size: 13px; color: #fff;
  background: #5d87b5; border: 1px solid #5d87b5; border-radius: 6px; cursor: pointer;
}
.modal-btn.is-plain { color: #5d87b5; background: #fff; border-color: #cfdce9; }
.modal-btn.is-danger { background: linear-gradient(135deg, #d66a6a 0%, #c25555 100%); border-color: #c25555; }

.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.2s; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }

@media (max-width: 860px) {
  .info-grid { grid-template-columns: 1fr; }
}
</style>
