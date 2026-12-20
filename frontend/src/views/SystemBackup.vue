<template>
  <!--
    SystemBackup.vue：系统管理 → 数据备份恢复（后端联调版）
    - 备份配置区：自动备份开关 / 备份周期 / 备份时间 / 备份保留份数 / 存储位置 + 保存配置按钮
    - 功能按钮：立即备份（后端生成一条新的备份记录）
    - 备份记录表：备份名称/文件大小/备份类型/创建人/备份时间/状态
    - 操作列：下载备份清单 / 恢复（确认弹窗）/ 删除（二次确认弹窗）
    - 配置与记录均走 /api/system/backup 接口，操作日志由后端统一写入
  -->
  <div class="system-backup">
    <!-- ========== 备份配置区 ========== -->
    <div class="table-card config-card">
      <h2 class="table-title">备份配置</h2>
      <div class="config-grid">
        <!-- 自动备份开关 -->
        <div class="config-item">
          <label class="config-label">自动备份</label>
          <button
            class="switch"
            :class="{ 'is-on': config.autoBackup }"
            type="button"
            :title="config.autoBackup ? '点击关闭' : '点击开启'"
            @click="config.autoBackup = !config.autoBackup"
          >
            <span class="switch-thumb"></span>
          </button>
          <span class="config-tip">{{ config.autoBackup ? '已开启：按下方周期自动备份' : '已关闭：仅支持手动备份' }}</span>
        </div>
        <!-- 备份周期 -->
        <div class="config-item">
          <label class="config-label">备份周期</label>
          <select class="config-select" v-model="config.cycle" :disabled="!config.autoBackup">
            <option value="daily">每天</option>
            <option value="weekly">每周</option>
            <option value="monthly">每月</option>
          </select>
        </div>
        <!-- 备份时间 -->
        <div class="config-item">
          <label class="config-label">备份时间</label>
          <input class="config-input is-time" v-model="config.time" type="time" :disabled="!config.autoBackup" />
        </div>
        <!-- 备份保留份数 -->
        <div class="config-item">
          <label class="config-label">备份保留份数</label>
          <input class="config-input is-num" v-model.number="config.keepCount" type="number" min="1" max="30" :disabled="!config.autoBackup" />
          <span class="config-tip">超出后自动清理最旧备份（1 ~ 30 份）</span>
        </div>
        <!-- 存储位置 -->
        <div class="config-item">
          <label class="config-label">存储位置</label>
          <select class="config-select" v-model="config.storage">
            <option value="local">本地服务器磁盘</option>
            <option value="nas">校园网 NAS 存储</option>
            <option value="cloud">教育云备份中心</option>
          </select>
        </div>
      </div>
      <p v-if="configError" class="form-error">{{ configError }}</p>
      <div class="config-actions">
        <button class="save-btn" @click="handleSaveConfig">保存配置</button>
      </div>
    </div>

    <!-- ========== 备份记录区 ========== -->
    <div class="table-card record-card">
      <div class="list-header">
        <div class="list-header-left">
          <h2 class="table-title">备份记录</h2>
          <span class="result-tip">共 {{ backupList.length }} 条</span>
        </div>
        <button class="backup-btn" @click="handleBackupNow">立即备份</button>
      </div>

      <div class="table-wrap">
        <table class="backup-table">
          <thead>
            <tr>
              <th>备份名称</th>
              <th>文件大小</th>
              <th>备份类型</th>
              <th>创建人</th>
              <th>备份时间</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in backupList" :key="row.id" class="backup-row">
              <td class="cell-name">{{ row.name }}</td>
              <td class="cell-mono">{{ row.size }}</td>
              <td>
                <span class="type-tag" :class="row.type === 'auto' ? 'is-auto' : 'is-manual'">
                  {{ row.type === 'auto' ? '自动备份' : '手动备份' }}
                </span>
              </td>
              <td>{{ row.creator }}</td>
              <td class="cell-time">{{ row.time }}</td>
              <td>
                <span class="status-tag" :class="statusClass(row.status)">{{ statusText(row.status) }}</span>
              </td>
              <td>
                <button class="op-btn is-download" @click="handleDownload(row)">下载</button>
                <button
                  class="op-btn is-restore"
                  :disabled="row.status !== 'success'"
                  @click="handleRestore(row)"
                >恢复</button>
                <button class="op-btn is-delete" @click="handleDelete(row)">删除</button>
              </td>
            </tr>
            <tr v-if="backupList.length === 0">
              <td colspan="7" class="empty-cell">暂无备份记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 恢复确认弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="restoreVisible" class="modal-mask" @click.self="restoreVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">恢复数据</h3>
            <button class="modal-close" title="关闭" @click="restoreVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <p class="confirm-text">
              确定使用备份 <b class="is-highlight">{{ restoreTarget && restoreTarget.name }}</b> 恢复系统数据吗？
            </p>
            <p class="confirm-sub is-danger">恢复操作将覆盖当前全部数据，执行期间系统将暂停服务，请谨慎操作！</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="restoreVisible = false">取消</button>
            <button class="modal-btn is-warn" @click="handleConfirmRestore">确认恢复</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== 删除二次确认弹窗 ========== -->
    <Transition name="modal-fade">
      <div v-if="deleteVisible" class="modal-mask" @click.self="deleteVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">删除备份</h3>
            <button class="modal-close" title="关闭" @click="deleteVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <p class="confirm-text">
              确定删除备份 <b class="is-highlight">{{ deleteTarget && deleteTarget.name }}</b> 吗？
            </p>
            <p class="confirm-sub is-danger">删除后该备份文件不可恢复，请谨慎操作！</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="deleteVisible = false">取消</button>
            <button class="modal-btn is-danger" @click="handleConfirmDelete">确认删除</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 数据备份恢复页逻辑（后端联调版）
 * - 备份配置与备份记录来自 /api/system/backup/*
 * - 立即备份 / 下载 / 恢复 / 删除均走后端，操作日志由后端统一写入
 */
import { ref, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

/* ---------- 备份配置 ---------- */
const config = ref({ autoBackup: true, cycle: 'daily', time: '02:00', keepCount: 7, storage: 'local' })
const configError = ref('')

const loadConfig = async () => {
  try {
    config.value = await request.get('/system/backup/config')
  } catch (e) {
    console.error('加载备份配置失败:', e)
  }
}

const handleSaveConfig = async () => {
  const n = Number(config.value.keepCount)
  if (config.value.autoBackup && (!Number.isInteger(n) || n < 1 || n > 30)) {
    configError.value = '备份保留份数需在 1 ~ 30 份之间'
    return
  }
  configError.value = ''
  try {
    await request.put('/system/backup/config', { ...config.value })
    showToast('备份配置保存成功', 'success')
  } catch (e) {
    configError.value = e?.response?.data?.message || e?.message || '保存失败'
  }
}

/* ---------- 备份记录 ---------- */
const backupList = ref([])

const loadList = async () => {
  try {
    backupList.value = (await request.get('/system/backup/records')).list || []
  } catch (e) {
    console.error('加载备份记录失败:', e)
  }
}

const statusText = (s) => ({ success: '成功', failed: '失败', expired: '已过期' }[s] || s)
const statusClass = (s) => ({ success: 'is-success', failed: 'is-failed', expired: 'is-expired' }[s] || '')

const handleBackupNow = async () => {
  try {
    const data = await request.post('/system/backup/records')
    showToast(`备份任务已完成：${data.name}`, 'success')
    await loadList()
  } catch (e) {
    console.error('立即备份失败:', e)
  }
}

/* ---------- 下载备份清单 ---------- */
const handleDownload = async (row) => {
  try {
    const data = await request.get(`/system/backup/records/${row.id}/download`)
    const blob = new Blob([data.content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${data.name}.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    showToast(`备份【${row.name}】清单已下载`, 'success')
  } catch (e) {
    console.error('下载备份失败:', e)
  }
}

/* ---------- 恢复（确认弹窗） ---------- */
const restoreVisible = ref(false)
const restoreTarget = ref(null)

const handleRestore = (row) => {
  if (row.status !== 'success') {
    showToast('仅“成功”状态的备份可用于恢复', 'error')
    return
  }
  restoreTarget.value = row
  restoreVisible.value = true
}

const handleConfirmRestore = async () => {
  if (!restoreTarget.value) return
  try {
    const data = await request.post(`/system/backup/records/${restoreTarget.value.id}/restore`)
    showToast(`系统数据恢复任务已启动：${data.name}`, 'success')
  } catch (e) {
    console.error('恢复备份失败:', e)
  }
  restoreVisible.value = false
  restoreTarget.value = null
}

/* ---------- 删除（二次确认） ---------- */
const deleteVisible = ref(false)
const deleteTarget = ref(null)

const handleDelete = (row) => {
  deleteTarget.value = row
  deleteVisible.value = true
}

const handleConfirmDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await request.delete(`/system/backup/records/${deleteTarget.value.id}`)
    showToast(`备份【${deleteTarget.value.name}】已删除`, 'success')
    await loadList()
  } catch (e) {
    console.error('删除备份失败:', e)
  }
  deleteVisible.value = false
  deleteTarget.value = null
}

onMounted(() => {
  loadConfig()
  loadList()
})
</script>

<style scoped>
.system-backup {
  max-width: 1080px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* ========== 备份配置区 ========== */
.config-card {
  padding: 20px 24px;
}

.config-card .table-title {
  margin: 0 0 16px;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

/* 配置项栅格 */
.config-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 24px;
  margin-bottom: 8px;
}

.config-item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.config-label {
  flex: none;
  font-size: 13px;
  color: #6e83a0;
  white-space: nowrap;
}

.config-select {
  width: 170px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  cursor: pointer;
  transition: border-color 0.2s;
}

.config-select:focus {
  border-color: #5d87b5;
}

.config-select:disabled {
  color: #a6b4c4;
  background: #f7fafd;
  cursor: not-allowed;
}

.config-input {
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

/* 时间输入 */
.config-input.is-time {
  width: 120px;
}

/* 数字输入 */
.config-input.is-num {
  width: 90px;
}

.config-input:focus {
  border-color: #5d87b5;
}

.config-input:disabled {
  color: #a6b4c4;
  background: #f7fafd;
  cursor: not-allowed;
}

/* 右侧灰色提示 */
.config-tip {
  flex: none;
  font-size: 12px;
  color: #a6b4c4;
}

.form-error {
  margin: 0;
  font-size: 12px;
  color: #d66a6a;
}

.config-actions {
  margin-top: 10px;
}

/* 保存配置按钮：蓝色实底 */
.save-btn {
  padding: 8px 28px;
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

/* ========== 备份记录区 ========== */
.record-card {
  padding: 20px 24px;
}

.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}

.list-header-left {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.list-header .table-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.result-tip {
  font-size: 12px;
  color: #8496a9;
}

/* 立即备份按钮：蓝色实底 */
.backup-btn {
  padding: 8px 20px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.backup-btn:hover {
  background: #6e94bd;
}

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.backup-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.backup-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.backup-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.backup-table tr:last-child td {
  border-bottom: none;
}

.backup-row {
  transition: background-color 0.15s;
}

.backup-row:hover {
  background: #f7fafd;
}

/* 备份名称列：等宽字体 */
.cell-name {
  font-family: Consolas, Menlo, monospace;
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

/* 文件大小列：等宽字体 */
.cell-mono {
  font-family: Consolas, Menlo, monospace;
  white-space: nowrap;
}

/* 备份时间列：弱化灰 */
.cell-time {
  color: #8496a9;
  white-space: nowrap;
}

/* 备份类型标签：胶囊 */
.type-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

/* 自动备份：浅蓝 */
.type-tag.is-auto {
  color: #5d87b5;
  background: #eaf1f8;
}

/* 手动备份：金色 */
.type-tag.is-manual {
  color: #c99a4b;
  background: #faf3e6;
}

/* 状态标签：成功绿 / 失败红 / 已过期灰 */
.status-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.status-tag.is-success {
  color: #4d8a6d;
  background: #e8f4ec;
}

.status-tag.is-failed {
  color: #d66a6a;
  background: #fbecec;
}

.status-tag.is-expired {
  color: #a6b4c4;
  background: #f1f4f8;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
}

/* ========== 操作按钮 ========== */
.op-btn {
  padding: 4px 10px;
  font-size: 12px;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  margin-right: 6px;
}

.op-btn:last-child {
  margin-right: 0;
}

/* 下载：描边蓝 */
.op-btn.is-download {
  color: #5d87b5;
}

.op-btn.is-download:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 恢复：描边琥珀 */
.op-btn.is-restore {
  color: #c99a4b;
  border-color: #ecdcc0;
}

.op-btn.is-restore:hover:not(:disabled) {
  color: #fff;
  background: #c99a4b;
  border-color: #c99a4b;
}

/* 恢复按钮禁用态（非成功状态） */
.op-btn.is-restore:disabled {
  color: #c9cfd6;
  background: #f7fafd;
  border-color: #e3eaf2;
  cursor: not-allowed;
}

/* 删除：描边红 */
.op-btn.is-delete {
  color: #d66a6a;
  border-color: #f0d3d3;
}

.op-btn.is-delete:hover {
  color: #fff;
  background: #d66a6a;
  border-color: #d66a6a;
}

/* ========== 弹窗（与系统弹窗风格统一） ========== */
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
  gap: 10px;
}

/* 二次确认文案 */
.confirm-text {
  margin: 0;
  font-size: 13px;
  color: #2c3e50;
  line-height: 1.7;
}

.confirm-sub {
  margin: 0;
  font-size: 12px;
  color: #8496a9;
}

.confirm-sub.is-danger {
  color: #d66a6a;
}

.is-highlight {
  color: #3f6a99;
  font-weight: 600;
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

/* 恢复确认：琥珀色 */
.modal-btn.is-warn {
  background: #c99a4b;
  border-color: #c99a4b;
}

.modal-btn.is-warn:hover {
  background: #d4ab63;
  border-color: #d4ab63;
}

/* 删除确认：低饱和红 */
.modal-btn.is-danger {
  background: #d66a6a;
  border-color: #d66a6a;
}

.modal-btn.is-danger:hover {
  background: #e07d7d;
  border-color: #e07d7d;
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

/* 响应式：窄屏配置项换行 */
@media (max-width: 900px) {
  .config-item {
    flex-wrap: wrap;
  }
}
</style>
