<template>
  <!--
    SystemConfig.vue：系统管理 → 系统配置（后端联调版）
    - 选项卡：基本配置 / 业务参数
    - 基础数据与业务参数均从 /api/system/configs 读写
    - Logo 为本地 FileReader 预览，暂不上传服务器
    - 业务参数保存前做范围校验，成功后写入后端配置表
  -->
  <div class="system-config">
    <div class="table-card config-card">
      <!-- ========== 选项卡 ========== -->
      <div class="tab-bar">
        <button
          v-for="t in TABS"
          :key="t.value"
          class="tab-btn"
          :class="{ 'is-active': activeTab === t.value }"
          @click="switchTab(t.value)"
        >{{ t.label }}</button>
      </div>

      <!-- ========== 基本配置 ========== -->
      <div v-if="activeTab === 'basic'" class="config-body">
        <div class="form-row">
          <label class="form-label">学校名称</label>
          <input class="form-input" :value="basicForm.schoolName" disabled title="学校名称为固定默认值，不可修改" />
          <span class="form-tip">固定默认值，不可修改</span>
        </div>
        <div class="form-row">
          <label class="form-label"><i class="req">*</i>系统名称</label>
          <input class="form-input" v-model.trim="basicForm.systemName" placeholder="请输入系统名称" />
        </div>
        <div class="form-row">
          <label class="form-label">系统Logo</label>
          <!-- Logo 上传框：未上传时显示占位，已上传显示预览 -->
          <div class="logo-upload">
            <div
              v-if="!logoPreview"
              class="logo-placeholder"
              title="点击上传 Logo"
              @click="triggerLogoSelect"
            >
              <span class="logo-plus">+</span>
              <span class="logo-hint">上传Logo</span>
            </div>
            <div v-else class="logo-preview-box">
              <img :src="logoPreview" class="logo-preview" alt="系统Logo预览" />
              <button class="logo-remove" title="移除Logo" @click="removeLogo">✕</button>
            </div>
            <!-- 隐藏的文件选择控件 -->
            <input
              ref="logoInputRef"
              type="file"
              accept="image/png, image/jpeg, image/svg+xml"
              class="logo-input"
              @change="handleLogoChange"
            />
          </div>
          <span class="form-tip">支持 PNG / JPG / SVG，建议尺寸 128×128</span>
        </div>
        <div class="form-row is-top">
          <label class="form-label">版权信息</label>
          <textarea
            class="form-textarea"
            v-model.trim="basicForm.copyright"
            rows="3"
            placeholder="请输入版权信息"
          ></textarea>
        </div>
        <p v-if="basicError" class="form-error">{{ basicError }}</p>

        <!-- 保存按钮 -->
        <div class="config-actions">
          <button class="save-btn" @click="handleSaveBasic">保存</button>
        </div>
      </div>

      <!-- ========== 业务参数 ========== -->
      <div v-else class="config-body">
        <div class="form-row">
          <label class="form-label">借阅默认期限</label>
          <div class="num-input">
            <input class="form-input is-num" v-model.number="bizForm.borrowDays" type="number" min="1" max="365" />
            <span class="num-unit">天</span>
          </div>
          <span class="form-tip">档案借出后的默认归还期限（1 ~ 365 天）</span>
        </div>
        <div class="form-row">
          <label class="form-label">延期次数上限</label>
          <div class="num-input">
            <input class="form-input is-num" v-model.number="bizForm.renewLimit" type="number" min="0" max="10" />
            <span class="num-unit">次</span>
          </div>
          <span class="form-tip">单次借阅允许在线申请延期的最多次数（0 ~ 10 次）</span>
        </div>
        <div class="form-row">
          <label class="form-label">档案到期提醒天数</label>
          <div class="num-input">
            <input class="form-input is-num" v-model.number="bizForm.remindDays" type="number" min="1" max="90" />
            <span class="num-unit">天</span>
          </div>
          <span class="form-tip">到期前提前多少天在预警中心提醒（1 ~ 90 天）</span>
        </div>
        <div class="form-row">
          <label class="form-label">在线续借开关</label>
          <!-- 开关：点击切换 -->
          <button
            class="switch"
            :class="{ 'is-on': bizForm.renewEnabled }"
            type="button"
            :title="bizForm.renewEnabled ? '点击关闭' : '点击开启'"
            @click="bizForm.renewEnabled = !bizForm.renewEnabled"
          >
            <span class="switch-thumb"></span>
          </button>
          <span class="form-tip">{{ bizForm.renewEnabled ? '已开启：用户可在线申请续借' : '已关闭：续借需线下办理' }}</span>
        </div>
        <p v-if="bizError" class="form-error">{{ bizError }}</p>

        <!-- 保存参数按钮 -->
        <div class="config-actions">
          <button class="save-btn" @click="handleSaveBiz">保存参数</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 系统配置页逻辑（后端联调版）
 * - 配置读写：GET/PUT /api/system/configs
 * - Logo 仍为本地预览，不上传服务器
 */
import { ref, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const TABS = [
  { label: '基本配置', value: 'basic' },
  { label: '业务参数', value: 'biz' }
]
const activeTab = ref('basic')
const switchTab = (value) => { activeTab.value = value }

const basicForm = ref({ schoolName: '延安大学', systemName: '', copyright: '' })
const basicError = ref('')
const bizForm = ref({ borrowDays: 30, renewLimit: 2, remindDays: 15, renewEnabled: true })
const bizError = ref('')

const loadConfig = async () => {
  try {
    const data = await request.get('/system/configs')
    basicForm.value = {
      schoolName: data.basic.schoolName || '延安大学',
      systemName: data.basic.systemName || '',
      copyright: data.basic.copyright || ''
    }
    bizForm.value = {
      borrowDays: Number(data.biz.borrowDays || 30),
      renewLimit: Number(data.biz.renewLimit || 2),
      remindDays: Number(data.biz.remindDays || 15),
      renewEnabled: ['1', 'true'].includes(String(data.biz.renewEnabled || '1'))
    }
  } catch (e) {
    showToast(e.message || '加载系统配置失败', 'error')
  }
}
onMounted(loadConfig)

/* ---------- Logo 本地预览 ---------- */
const logoPreview = ref('')
const logoInputRef = ref(null)
const triggerLogoSelect = () => logoInputRef.value && logoInputRef.value.click()

const handleLogoChange = (e) => {
  const file = e.target.files && e.target.files[0]
  if (!file) return
  if (!/^image\/(png|jpe?g|svg\+xml)$/.test(file.type)) {
    showToast('仅支持 PNG / JPG / SVG 格式的图片', 'error')
    e.target.value = ''
    return
  }
  if (file.size > 2 * 1024 * 1024) {
    showToast('Logo 图片不能超过 2MB', 'error')
    e.target.value = ''
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    logoPreview.value = reader.result
    showToast('Logo 已上传（本地预览，暂不入库）', 'success')
  }
  reader.readAsDataURL(file)
  e.target.value = ''
}

const removeLogo = () => {
  logoPreview.value = ''
  showToast('Logo 已移除（本地预览）', 'info')
}

const saveAll = async () => {
  await request.put('/system/configs', {
    basic: { ...basicForm.value },
    biz: {
      ...bizForm.value,
      renewEnabled: bizForm.value.renewEnabled ? '1' : '0'
    }
  })
  await loadConfig()
}

const handleSaveBasic = async () => {
  if (!basicForm.value.systemName) { basicError.value = '系统名称不能为空'; return }
  basicError.value = ''
  try {
    await saveAll()
    showToast('基本配置保存成功', 'success')
  } catch (e) {
    basicError.value = e.message || '保存失败'
  }
}

const handleSaveBiz = async () => {
  const f = bizForm.value
  if (!Number.isFinite(Number(f.borrowDays)) || f.borrowDays < 1 || f.borrowDays > 365) {
    bizError.value = '借阅默认期限需在 1 ~ 365 天之间'; return
  }
  if (!Number.isFinite(Number(f.renewLimit)) || f.renewLimit < 0 || f.renewLimit > 10) {
    bizError.value = '延期次数上限需在 0 ~ 10 次之间'; return
  }
  if (!Number.isFinite(Number(f.remindDays)) || f.remindDays < 1 || f.remindDays > 90) {
    bizError.value = '档案到期提醒天数需在 1 ~ 90 天之间'; return
  }
  bizError.value = ''
  try {
    await saveAll()
    showToast('业务参数保存成功', 'success')
  } catch (e) {
    bizError.value = e.message || '保存失败'
  }
}
</script>

<style scoped>
.system-config {
  max-width: 860px;
}

.config-card {
  padding: 20px 24px;
}

/* ========== 选项卡 ========== */
.tab-bar {
  display: flex;
  gap: 4px;
  margin-bottom: 20px;
  border-bottom: 2px solid #eef3f8;
}

.tab-btn {
  padding: 10px 22px;
  font-size: 14px;
  color: #6e83a0;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s;
}

.tab-btn:hover {
  color: #5d87b5;
}

/* 激活标签：主色文字 + 底部主色横线 */
.tab-btn.is-active {
  color: #3f6a99;
  font-weight: 600;
  border-bottom-color: #5d87b5;
}

/* ========== 配置表单 ========== */
.config-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

/* 版权多行文本行：顶部对齐 */
.form-row.is-top {
  align-items: flex-start;
}

.form-row.is-top .form-label {
  margin-top: 8px;
}

.form-label {
  flex: none;
  width: 120px;
  font-size: 13px;
  color: #6e83a0;
  text-align: right;
}

.form-label .req {
  color: #d66a6a;
  font-style: normal;
  margin-right: 2px;
}

.form-input {
  flex: 1;
  min-width: 240px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

/* 学校名称：固定默认值，禁用态 */
.form-input:disabled {
  color: #8496a9;
  background: #f7fafd;
  cursor: not-allowed;
}

.form-input:focus {
  border-color: #5d87b5;
}

.form-input.is-num {
  flex: none;
  width: 110px;
  min-width: 0;
}

/* 版权多行文本 */
.form-textarea {
  flex: 1;
  min-width: 240px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  resize: vertical;
  font-family: inherit;
  line-height: 1.6;
  transition: border-color 0.2s;
}

.form-textarea:focus {
  border-color: #5d87b5;
}

/* 数值输入：输入框 + 单位 */
.num-input {
  display: flex;
  align-items: center;
  gap: 8px;
}

.num-unit {
  font-size: 13px;
  color: #8496a9;
}

/* 右侧灰色提示 */
.form-tip {
  flex: none;
  font-size: 12px;
  color: #a6b4c4;
}

.form-error {
  margin: 0;
  font-size: 12px;
  color: #d66a6a;
  padding-left: 132px;
}

/* ========== Logo 上传框 ========== */
.logo-upload {
  position: relative;
}

.logo-input {
  display: none;
}

/* 未上传占位框 */
.logo-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 96px;
  height: 96px;
  border: 1px dashed #cfdce9;
  border-radius: 8px;
  background: #f7fafd;
  cursor: pointer;
  transition: all 0.2s;
}

.logo-placeholder:hover {
  border-color: #5d87b5;
  background: #eaf1f8;
}

.logo-plus {
  font-size: 26px;
  line-height: 1;
  color: #a6b4c4;
}

.logo-hint {
  font-size: 12px;
  color: #8496a9;
}

/* 已上传预览框 */
.logo-preview-box {
  position: relative;
  width: 96px;
  height: 96px;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
  overflow: hidden;
  background: #f7fafd;
}

.logo-preview {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

/* 移除按钮：右上角悬浮 */
.logo-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  font-size: 11px;
  line-height: 20px;
  text-align: center;
  color: #fff;
  background: rgba(43, 74, 111, 0.55);
  border: none;
  border-radius: 50%;
  cursor: pointer;
  transition: background-color 0.2s;
}

.logo-remove:hover {
  background: #d66a6a;
}

/* ========== 开关按钮 ========== */
.switch {
  flex: none;
  position: relative;
  width: 44px;
  height: 24px;
  background: #cfd6de;
  border: none;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  background: #fff;
  border-radius: 50%;
  box-shadow: 0 1px 3px rgba(43, 74, 111, 0.25);
  transition: transform 0.2s;
}

/* 开启态：主色背景 + 滑块右移 */
.switch.is-on {
  background: #5d87b5;
}

.switch.is-on .switch-thumb {
  transform: translateX(20px);
}

/* ========== 保存按钮 ========== */
.config-actions {
  padding-left: 132px;
  margin-top: 4px;
}

.save-btn {
  padding: 9px 32px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.save-btn:hover {
  background: #6e94bd;
}

/* ========== 响应式：窄屏标签换行 ========== */
@media (max-width: 600px) {
  .form-label {
    width: 100%;
    text-align: left;
  }

  .form-row.is-top .form-label {
    margin-top: 0;
  }

  .config-actions,
  .form-error {
    padding-left: 0;
  }
}
</style>
