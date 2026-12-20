<template>
  <!--
    Profile.vue：个人中心
    - 学生：基本信息 / 登录日志 / 数据概览 / 我的档案均来自后端接口
    - 管理员：暂沿用原有展示口径，待管理端批次继续改造
    - 头像与消息开关仍为本地浏览器偏好，不上传服务器
    - 所有字段缺失时统一显示「—」，保证不出现空白页
  -->
  <div class="profile">
    <!-- ========== 基本信息卡片 ========== -->
    <div class="profile-card">
      <div class="card-head">
        <h2 class="card-title">{{ isAdmin ? '管理员信息' : '基本信息' }}</h2>
        <!-- 学生可修改登录密码，但学籍基础信息只读 -->
        <button v-if="!isAdmin" class="pwd-btn" @click="openPwdDialog">修改登录密码</button>
      </div>
      <p v-if="!isAdmin" class="readonly-tip">学籍基础信息仅供查看，学生不可编辑或修改</p>

      <!-- 新增：头像设置（本地模拟，不影响基础信息字段） -->
      <div v-if="!isAdmin" class="avatar-row">
        <div class="avatar-box">
          <img v-if="avatarUrl" class="avatar-img" :src="avatarUrl" alt="个人头像" />
          <span v-else class="avatar-placeholder">{{ avatarInitial }}</span>
        </div>
        <div class="avatar-actions">
          <input class="avatar-input" type="file" accept="image/*" @change="handleAvatarChange" />
          <button v-if="avatarUrl" class="avatar-clear" @click="clearAvatar">移除头像</button>
          <p class="avatar-tip">仅保存在本地浏览器，不上传服务器</p>
        </div>
      </div>

      <!-- 管理员信息：保持原有字段与展示不变 -->
      <div v-if="isAdmin" class="info-grid">
        <div class="info-row">
          <span class="info-label">名字</span>
          <span class="info-value">{{ displayName }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">账号</span>
          <span class="info-value">{{ displayAccount }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">性别</span>
          <span class="info-value">{{ display(info.gender) }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">院系</span>
          <span class="info-value">{{ display(info.department) }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">专业</span>
          <span class="info-value">{{ display(info.major) }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">班级</span>
          <span class="info-value">{{ display(info.className) }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">角色</span>
          <span class="info-value">
            <span class="role-tag is-admin">管理员</span>
          </span>
        </div>
      </div>

      <!-- 学生基本信息：与「学籍档案 · 基础信息」字段一一对应，均来自 currentUser -->
      <div v-else class="info-grid">
        <div class="info-row">
          <span class="info-label">姓名</span>
          <span class="info-value">{{ displayName }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">学号</span>
          <span class="info-value">{{ displayAccount }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">性别</span>
          <span class="info-value">{{ display(info.gender) }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">院系</span>
          <span class="info-value">{{ display(info.department) }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">专业</span>
          <span class="info-value">{{ display(info.major) }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">班级</span>
          <span class="info-value">{{ display(info.className) }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">入学时间</span>
          <span class="info-value">{{ display(info.enrollDate) }}</span>
        </div>
      </div>
    </div>

    <!-- ========== 数据概览卡片（只算自己的；admin 为全系统口径） ========== -->
    <div class="profile-card">
      <h2 class="card-title">{{ isAdmin ? '全系统数据概览' : '我的数据概览' }}</h2>

      <div class="overview-grid">
        <div v-for="item in overview" :key="item.label" class="overview-item">
          <p class="overview-value">{{ item.value }}</p>
          <p class="overview-label">{{ item.label }}</p>
        </div>
      </div>
    </div>

    <!-- 登录日志（后端真实记录） -->
    <div v-if="!isAdmin" class="profile-card">
      <h2 class="card-title">登录日志</h2>
      <div class="table-wrap">
        <table class="log-table">
          <thead>
            <tr>
              <th>登录时间</th>
              <th>设备记录</th>
              <th>IP 地址</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in loginLogs" :key="row.time" class="log-row">
              <td class="cell-time">{{ row.time }}<span v-if="row.current" class="current-tag">本次</span></td>
              <td>{{ row.device }}</td>
              <td>{{ row.ip }}</td>
              <td><span class="log-status">{{ row.status }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 新增：系统设置（消息开关） -->
    <div v-if="!isAdmin" class="profile-card">
      <h2 class="card-title">系统设置</h2>
      <div class="setting-row">
        <div>
          <p class="setting-name">重要消息弹窗提醒</p>
          <p class="setting-desc">关闭后，消息中心将不再自动弹出重要消息提醒</p>
        </div>
        <button
          class="switch-btn"
          :class="{ 'is-on': messageEnabled }"
          @click="toggleMessageEnabled"
        >{{ messageEnabled ? '已开启' : '已关闭' }}</button>
      </div>
    </div>

    <!-- ========== 我的档案简表（只读，点击进入档案页） ========== -->
    <div class="profile-card">
      <h2 class="card-title">{{ isAdmin ? '档案列表（最近 10 条）' : '我的档案' }}</h2>

      <table class="mini-table">
        <thead>
          <tr>
            <th>档案编号</th>
            <th>档案类型</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in myArchives"
            :key="row.archiveNo"
            class="mini-row"
            @click="$router.push(isAdmin ? '/archive' : '/student/archive')"
          >
            <td>{{ row.archiveNo }}</td>
            <td>{{ row.archiveType }}</td>
            <td>
              <span class="status-tag" :class="statusClass(row.status)">{{ row.status }}</span>
            </td>
          </tr>
          <!-- 空数据兜底 -->
          <tr v-if="myArchives.length === 0">
            <td colspan="3" class="empty-cell">暂无档案数据</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- ========== 修改登录密码弹窗（学生端，后端校验） ========== -->
    <Transition name="modal-fade">
      <div v-if="pwdVisible" class="modal-mask" @click.self="pwdVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">修改登录密码</h3>
            <button class="modal-close" title="关闭" @click="pwdVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <div class="pwd-row">
              <label class="pwd-label"><i class="req">*</i>旧密码</label>
              <input class="pwd-input" v-model="pwdForm.oldPwd" type="password" placeholder="请输入旧密码" />
            </div>
            <div class="pwd-row">
              <label class="pwd-label"><i class="req">*</i>新密码</label>
              <input class="pwd-input" v-model="pwdForm.newPwd" type="password" placeholder="至少 6 位" />
            </div>
            <div class="pwd-row">
              <label class="pwd-label"><i class="req">*</i>确认新密码</label>
              <input class="pwd-input" v-model="pwdForm.confirmPwd" type="password" placeholder="请再次输入新密码" />
            </div>
            <p v-if="pwdError" class="pwd-error">{{ pwdError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="pwdVisible = false">取消</button>
            <button class="modal-btn" @click="handleChangePwd">确认修改</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 个人中心逻辑（学生端后端联调版）
 * - 学生信息：GET /api/auth/profile
 * - 登录日志：GET /api/auth/login-logs
 * - 数据概览：/api/dashboard/student、/api/archive、/api/favorites
 * - 修改密码：POST /api/auth/change-password
 * - admin 端仍沿用原有展示数据，待管理端批次继续改造
 */
import { ref, computed, inject, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'
import {
  getAvatar,
  setAvatar,
  getMessageEnabled,
  setMessageEnabled
} from '../store/studentProfileExtras'
import { isAdmin as checkAdmin } from '@/utils/permission'

const asArray = (data) => (Array.isArray(data) ? data : [])

/** 本地身份仅用于头像与消息开关的本地键，不作为业务数据来源 */
const readStudentIdentity = () => {
  try { return JSON.parse(localStorage.getItem('currentUser') || 'null') } catch (e) { return null }
}

const userName = localStorage.getItem('userName') || ''
const role = inject('userRole', null) || localStorage.getItem('userRole') || 'user'
const isAdmin = computed(() => role === 'admin' || checkAdmin())

const studentProfile = ref({})
const loginLogs = ref([])
const studentArchives = ref([])
const dashboard = ref({})
const favoriteTotal = ref(0)
/** 管理员端数据：档案列表 + 全系统统计 */
const adminArchives = ref([])
const adminDashboard = ref({})

const currentUserInfo = computed(() => readStudentIdentity())
const display = (v) => (v === undefined || v === null || v === '' ? '—' : v)

const displayName = computed(() => {
  if (isAdmin.value) return display('系统管理员')
  return display(studentProfile.value.owner || '')
})
const displayAccount = computed(() => {
  if (isAdmin.value) return display(userName)
  return display(studentProfile.value.studentNo || '')
})

/* ---------- 头像 / 消息开关（本地偏好） ---------- */
const avatarUrl = ref(getAvatar(currentUserInfo.value))
const avatarInitial = computed(() => {
  const name = displayName.value
  return name === '—' ? '学' : String(name).slice(0, 1)
})

const handleAvatarChange = (event) => {
  const file = event.target.files && event.target.files[0]
  if (!file) return
  if (file.size > 1024 * 1024) {
    showToast('头像图片请小于 1MB', 'warning')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    const dataUrl = String(reader.result || '')
    setAvatar(currentUserInfo.value, dataUrl)
    avatarUrl.value = dataUrl
    showToast('头像已保存到本地', 'success')
  }
  reader.onerror = () => showToast('头像读取失败', 'error')
  reader.readAsDataURL(file)
}

const clearAvatar = () => {
  setAvatar(currentUserInfo.value, '')
  avatarUrl.value = ''
  showToast('已移除头像', 'success')
}

const messageEnabled = ref(getMessageEnabled(currentUserInfo.value))
const toggleMessageEnabled = () => {
  messageEnabled.value = !messageEnabled.value
  setMessageEnabled(currentUserInfo.value, messageEnabled.value)
  showToast(`重要消息提醒已${messageEnabled.value ? '开启' : '关闭'}`, 'success')
}

const info = computed(() => {
  if (isAdmin.value) {
    return { gender: '', department: '教学档案管理中心', major: '', className: '', enrollDate: '' }
  }
  const user = studentProfile.value || {}
  return {
    gender: display(user.gender),
    department: display(user.department),
    major: display(user.major),
    className: display(user.className),
    enrollDate: display(user.enrollDate)
  }
})

const loadStudentData = async () => {
  try {
    const [profile, logs, archives, dash, fav] = await Promise.all([
      request.get('/auth/profile'),
      request.get('/auth/login-logs'),
      request.get('/archive', { params: { page: 1, size: 1000 } }),
      request.get('/dashboard/student'),
      request.get('/favorites')
    ])
    studentProfile.value = profile || {}
    loginLogs.value = (logs.list || []).map((row, index) => ({ ...row, current: index === 0 }))
    studentArchives.value = archives.list || []
    dashboard.value = dash || {}
    favoriteTotal.value = fav.total || 0
  } catch (e) {
    showToast(e.message || '加载个人中心失败', 'error')
  }
}
const loadAdminData = async () => {
  try {
    const [archives, dash] = await Promise.all([
      request.get('/archive', { params: { page: 1, size: 1000 } }),
      request.get('/dashboard/admin')
    ])
    adminArchives.value = archives.list || []
    adminDashboard.value = dash || {}
  } catch (e) {
    showToast(e.message || '加载个人中心失败', 'error')
  }
}
onMounted(() => { isAdmin.value ? loadAdminData() : loadStudentData() })

/* ---------- 我的档案简表（admin / 学生均来自后端接口） ---------- */
const myArchives = computed(() => {
  if (isAdmin.value) return adminArchives.value.slice(0, 10)
  return studentArchives.value
})

/* ---------- 数据概览（学生：后端统计；admin：全系统口径） ---------- */
const overview = computed(() => {
  if (isAdmin.value) {
    const d = adminDashboard.value
    return [
      { label: '档案总数', value: d.archiveCount ?? adminArchives.value.length },
      { label: '借阅待审', value: d.borrowPending ?? 0 },
      { label: '材料待审', value: d.materialPending ?? 0 },
      { label: '用户总数', value: d.userCount ?? 0 }
    ]
  }
  return [
    { label: '档案数量', value: dashboard.value.archiveCount ?? studentArchives.value.length },
    { label: '待审材料', value: dashboard.value.materialPending ?? 0 },
    { label: '待办申请', value: dashboard.value.applicationPending ?? 0 },
    { label: '收藏数量', value: favoriteTotal.value }
  ]
})

/** 状态标签样式映射 */
const statusClass = (s) =>
  ({ 已归档: 'is-archived', 待审核: 'is-pending', 借出中: 'is-borrowed' }[s] || '')

/* ---------- 修改登录密码（学生端后端接口） ---------- */
const pwdVisible = ref(false)
const pwdForm = ref({ oldPwd: '', newPwd: '', confirmPwd: '' })
const pwdError = ref('')

const openPwdDialog = () => {
  pwdForm.value = { oldPwd: '', newPwd: '', confirmPwd: '' }
  pwdError.value = ''
  pwdVisible.value = true
}

const handleChangePwd = async () => {
  const f = pwdForm.value
  if (!f.oldPwd) { pwdError.value = '请输入旧密码'; return }
  if (f.newPwd.length < 6) { pwdError.value = '新密码长度不能少于 6 位'; return }
  if (f.newPwd !== f.confirmPwd) { pwdError.value = '两次输入的新密码不一致'; return }
  pwdError.value = ''
  try {
    await request.post('/auth/change-password', {
      oldPassword: f.oldPwd,
      newPassword: f.newPwd
    })
    showToast('登录密码修改成功，下次登录生效', 'success')
    pwdVisible.value = false
  } catch (e) {
    pwdError.value = e.message || '修改密码失败'
  }
}
</script>

<style scoped>
.profile {
  max-width: 880px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 卡片通用样式 */
.profile-card {
  padding: 24px 28px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

/* 卡片头：标题 + 修改密码按钮 */
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.card-title {
  margin: 0 0 18px;
  font-size: 16px;
  font-weight: 600;
  color: #2b4a6f;
}

/* 修改登录密码按钮：蓝色实底 */
.pwd-btn {
  padding: 7px 18px;
  margin-bottom: 12px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.pwd-btn:hover {
  background: #6e94bd;
}

/* 学籍只读提示 */
.readonly-tip {
  margin: -6px 0 16px;
  font-size: 12px;
  color: #a6b4c4;
}

/* 基本信息：两列布局 */
.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 32px;
}

.info-row {
  display: flex;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid #eef3f8;
}

.info-label {
  flex: 0 0 90px;
  font-size: 13px;
  color: #8496a9;
}

.info-value {
  font-size: 14px;
  color: #2c3e50;
  word-break: break-all;
}

/* 角色标签 */
.role-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
}

.role-tag.is-admin {
  color: #5d87b5;
  background: #eaf1f8;
}

.role-tag.is-user {
  color: #6da287;
  background: #eaf4ee;
}

/* 数据概览：四宫格 */
.overview-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.overview-item {
  padding: 16px 12px;
  text-align: center;
  background: #f7fafd;
  border: 1px solid #eaf1f8;
  border-radius: 8px;
}

.overview-value {
  margin: 0 0 6px;
  font-size: 22px;
  font-weight: 600;
  color: #5d87b5;
}

.overview-label {
  margin: 0;
  font-size: 12px;
  color: #8496a9;
}

/* 新增：头像设置 */
.avatar-row {
  display: flex;
  align-items: center;
  gap: 16px;
  margin: -4px 0 16px;
  padding: 12px 14px;
  background: #f7fafd;
  border: 1px solid #eaf1f8;
  border-radius: 8px;
}

.avatar-box {
  flex: none;
  width: 64px;
  height: 64px;
  overflow: hidden;
  border: 2px solid #cfdce9;
  border-radius: 50%;
  background: #eaf1f8;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  font-size: 24px;
  font-weight: 600;
  color: #5d87b5;
}

.avatar-actions {
  min-width: 0;
}

.avatar-input {
  display: block;
  max-width: 260px;
  font-size: 12px;
  color: #6e83a0;
}

.avatar-clear {
  margin-top: 6px;
  padding: 0;
  font-size: 12px;
  color: #d66a6a;
  background: none;
  border: none;
  cursor: pointer;
}

.avatar-tip {
  margin: 6px 0 0;
  font-size: 12px;
  color: #a6b4c4;
}

/* 新增：登录日志 */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.log-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.log-table th {
  padding: 10px 12px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #8496a9;
  background: #f7fafd;
}

.log-table td {
  padding: 10px 12px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.log-table tr:last-child td {
  border-bottom: none;
}

.cell-time {
  white-space: nowrap;
  color: #8496a9;
}

.current-tag {
  margin-left: 8px;
  padding: 1px 6px;
  font-size: 11px;
  color: #fff;
  background: #5d87b5;
  border-radius: 8px;
}

.log-status {
  color: #4d8a6d;
}

/* 新增：系统设置 */
.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 14px;
  background: #f7fafd;
  border: 1px solid #eaf1f8;
  border-radius: 8px;
}

.setting-name {
  margin: 0 0 4px;
  font-size: 14px;
  color: #2c3e50;
}

.setting-desc {
  margin: 0;
  font-size: 12px;
  color: #8496a9;
}

.switch-btn {
  flex: none;
  min-width: 76px;
  padding: 7px 14px;
  font-size: 13px;
  color: #8496a9;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.switch-btn.is-on {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 档案简表 */
.mini-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.mini-table th {
  padding: 10px 12px;
  text-align: left;
  font-weight: 500;
  color: #8496a9;
  background: #f7fafd;
}

.mini-table td {
  padding: 10px 12px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.mini-row {
  cursor: pointer;
  transition: background-color 0.2s;
}

.mini-row:hover {
  background: #f7fafd;
}

.empty-cell {
  padding: 24px 12px;
  text-align: center;
  color: #a6b4c4;
}

/* 状态标签 */
.status-tag {
  display: inline-block;
  padding: 2px 8px;
  font-size: 12px;
  border-radius: 10px;
}

.status-tag.is-archived {
  color: #6da287;
  background: #eaf4ee;
}

.status-tag.is-pending {
  color: #c9a227;
  background: #fbf5e3;
}

.status-tag.is-borrowed {
  color: #5d87b5;
  background: #eaf1f8;
}

/* ========== 修改密码弹窗（与系统弹窗风格统一） ========== */
.modal-mask {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(43, 74, 111, 0.4);
  z-index: 1000;
}

.modal-box {
  width: 440px;
  max-width: 92vw;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 10px 40px rgba(43, 74, 111, 0.25);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid #eef3f8;
}

.modal-title {
  margin: 0;
  font-size: 15px;
  color: #2b4a6f;
}

.modal-close {
  padding: 0;
  font-size: 14px;
  color: #a6b4c4;
  background: none;
  border: none;
  cursor: pointer;
}

.modal-close:hover {
  color: #5d87b5;
}

.modal-body {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pwd-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pwd-label {
  flex: none;
  width: 76px;
  font-size: 13px;
  color: #6e83a0;
  text-align: right;
}

.pwd-label .req {
  color: #d66a6a;
  font-style: normal;
  margin-right: 2px;
}

.pwd-input {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

.pwd-input:focus {
  border-color: #5d87b5;
}

.pwd-error {
  margin: 0;
  font-size: 12px;
  color: #d66a6a;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid #eef3f8;
}

.modal-btn {
  padding: 8px 20px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: 1px solid #5d87b5;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.modal-btn:hover {
  background: #6e94bd;
  border-color: #6e94bd;
}

.modal-btn.is-plain {
  color: #5d87b5;
  background: #fff;
  border-color: #cfdce9;
}

.modal-btn.is-plain:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 弹窗淡入淡出过渡 */
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}

/* 窄屏：单列 */
@media (max-width: 860px) {
  .info-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .overview-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
