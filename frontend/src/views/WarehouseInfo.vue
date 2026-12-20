<template>
  <!--
    WarehouseInfo.vue：库房管理 → 库房信息（后端联调版）
    - 左侧：库房架构树来自 /api/system/warehouses
    - 右侧：存放档案来自 /api/system/warehouses/:id/archives（archive.warehouse_key）
    - 新增 / 编辑 / 删除库房节点均走后端接口
    - 表格：档案编号 / 档案名称 / 档案类型 / 状态
  -->
  <div class="warehouse-info">
    <!-- ========== 左侧：库房架构树 ========== -->
    <div class="table-card tree-card">
      <div class="tree-head">
        <h2 class="table-title">库房架构</h2>
        <button class="tree-add-btn" @click="handleAddWarehouse">新增库房</button>
      </div>

      <div class="tree-body">
        <template v-for="zone in warehouseTree" :key="zone.id">
          <!-- 第一级：库房区 -->
          <div
            class="tree-node"
            :class="{ 'is-active': selectedId === zone.id }"
            @click="selectNode(zone)"
          >
            <span
              class="tree-arrow"
              :class="{ 'is-open': zone._open }"
              @click.stop="zone._open = !zone._open"
            >›</span>
            <span class="tree-icon is-zone">
              <svg viewBox="0 0 24 24" width="15" height="15"><path d="M3 9l9-6 9 6v11a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1V9z" fill="currentColor"/></svg>
            </span>
            <span class="tree-label">{{ zone.name }}</span>
            <span class="tree-count">{{ zone.count }}份</span>
          </div>

          <!-- 第二级：档案柜 / 密集柜 -->
          <template v-if="zone._open">
            <template v-for="cabinet in zone.children" :key="cabinet.id">
              <div
                class="tree-node is-level2"
                :class="{ 'is-active': selectedId === cabinet.id }"
                @click="selectNode(cabinet)"
              >
                <span
                  v-if="cabinet.children && cabinet.children.length"
                  class="tree-arrow"
                  :class="{ 'is-open': cabinet._open }"
                  @click.stop="cabinet._open = !cabinet._open"
                >›</span>
                <span v-else class="tree-arrow is-placeholder"></span>
                <span class="tree-icon is-cabinet">
                  <svg viewBox="0 0 24 24" width="13" height="13"><path d="M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="currentColor"/><path d="M8 8h8M8 13h8" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>
                </span>
                <span class="tree-label">{{ cabinet.name }}</span>
                <span class="tree-count">{{ cabinet.count }}份</span>
              </div>

              <!-- 第三级：层 -->
              <template v-if="cabinet._open && cabinet.children && cabinet.children.length">
                <div
                  v-for="layer in cabinet.children"
                  :key="layer.id"
                  class="tree-node is-level3"
                  :class="{ 'is-active': selectedId === layer.id }"
                  @click="selectNode(layer)"
                >
                  <span class="tree-arrow is-placeholder"></span>
                  <span class="tree-icon is-layer">
                    <svg viewBox="0 0 24 24" width="11" height="11"><rect x="3" y="4" width="18" height="7" rx="1" fill="currentColor"/><rect x="3" y="13" width="18" height="7" rx="1" fill="currentColor" opacity="0.55"/></svg>
                  </span>
                  <span class="tree-label">{{ layer.name }}</span>
                  <span class="tree-count">{{ layer.count }}份</span>
                </div>
              </template>
            </template>
          </template>
        </template>
      </div>
    </div>

    <!-- ========== 右侧：存放档案列表 ========== -->
    <div class="table-card list-card">
      <div class="list-head">
        <div class="list-head-left">
          <h2 class="table-title">{{ listTitle }}</h2>
          <span class="list-sub">共 {{ currentFiles.length }} 份档案</span>
        </div>
        <div class="list-head-actions">
          <!-- 编辑 / 删除：后端接口（PUT/DELETE /system/warehouses/{id}） -->
          <button class="edit-btn" @click="handleEditNode">编辑</button>
          <button class="delete-btn" @click="handleDeleteNode">删除</button>
        </div>
      </div>

      <!-- 档案表格 -->
      <div class="table-wrap">
        <table class="file-table">
          <thead>
            <tr>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>档案类型</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in currentFiles" :key="row.no" class="file-row">
              <td class="cell-no">{{ row.no }}</td>
              <td>{{ row.name }}</td>
              <td>
                <span class="type-tag">{{ row.type }}</span>
              </td>
              <td>
                <span class="file-status" :class="statusClass(row.status)">
                  {{ row.status }}
                </span>
              </td>
            </tr>
            <!-- 空数据提示 -->
            <tr v-if="currentFiles.length === 0">
              <td colspan="4" class="empty-cell">该节点暂无存放档案</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ========== 新增库房弹窗（淡入淡出） ========== -->
    <Transition name="modal-fade">
      <div v-if="addVisible" class="modal-mask" @click.self="addVisible = false">
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title">新增库房</h3>
            <button class="modal-close" title="关闭" @click="addVisible = false">✕</button>
          </div>
          <div class="modal-body">
            <div class="form-row">
              <label class="form-label">库房名称</label>
              <input class="form-input" v-model.trim="addForm.name" placeholder="如：D区 档案库房（必填）" />
            </div>
            <div class="form-row">
              <label class="form-label">存放容量</label>
              <input class="form-input" v-model.number="addForm.count" type="number" min="0" placeholder="如：5000" />
            </div>
            <p v-if="addError" class="form-error">{{ addError }}</p>
          </div>
          <div class="modal-footer">
            <button class="modal-btn is-plain" @click="addVisible = false">取消</button>
            <button class="modal-btn" @click="handleSaveWarehouse">确认新增</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 库房信息页逻辑（后端联调版）
 * - 库房树：GET /api/system/warehouses
 * - 节点档案：GET /api/system/warehouses/:id/archives（来自 archive.warehouse_key）
 * - 新增/编辑/删除：POST/PUT/DELETE /api/system/warehouses
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const warehouseTree = ref([])
const selectedId = ref(null)
const fileCache = ref({})

const buildTree = (rows) => {
  const map = {}
  rows.forEach((r) => { map[r.id] = { ...r, key: r.nodeKey, count: r.count, _open: false, children: [] } })
  const roots = []
  rows.forEach((r) => {
    const node = map[r.id]
    if (r.parentId && map[r.parentId]) map[r.parentId].children.push(node)
    else roots.push(node)
  })
  roots.forEach((r) => { r._open = true })
  return roots
}

const findNode = (id) => {
  const walk = (list) => {
    for (const n of list) {
      if (n.id === id) return n
      if (n.children && n.children.length) {
        const hit = walk(n.children)
        if (hit) return hit
      }
    }
    return null
  }
  return walk(warehouseTree.value)
}

const loadArchives = async (node) => {
  if (!node || fileCache.value[node.id]) return
  try {
    const data = await request.get(`/system/warehouses/${node.id}/archives`)
    fileCache.value = { ...fileCache.value, [node.id]: data.list || [] }
  } catch (e) {
    showToast(e.message || '加载库房档案失败', 'error')
  }
}

const pickFirstLeaf = () => {
  const walk = (list) => {
    for (const n of list) {
      if (!n.children || !n.children.length) return n
      const hit = walk(n.children)
      if (hit) return hit
    }
    return null
  }
  return walk(warehouseTree.value)
}

const loadTree = async () => {
  try {
    const data = await request.get('/system/warehouses')
    warehouseTree.value = buildTree(data.list || [])
    const first = pickFirstLeaf()
    if (first) await selectNode(first)
  } catch (e) {
    showToast(e.message || '加载库房失败', 'error')
  }
}
onMounted(loadTree)

const selectedNode = computed(() => findNode(selectedId.value))
const listTitle = computed(() => selectedNode.value ? `${selectedNode.value.name} · 存放档案列表` : '存放档案列表')
const currentFiles = computed(() => (selectedId.value && fileCache.value[selectedId.value]) || [])

const selectNode = async (node) => {
  selectedId.value = node.id
  await loadArchives(node)
}

const statusClass = (status) => {
  if (status === '已归档') return 'is-ok'
  if (status === '电子存档') return 'is-electron'
  return 'is-warn'
}

/* ---------- 新增库房 ---------- */
const addVisible = ref(false)
const addForm = ref({ name: '', count: 0 })
const addError = ref('')

const handleAddWarehouse = () => {
  addForm.value = { name: '', count: 0 }
  addError.value = ''
  addVisible.value = true
}

const handleSaveWarehouse = async () => {
  if (!addForm.value.name) { addError.value = '库房名称不能为空'; return }
  addError.value = ''
  try {
    await request.post('/system/warehouses', {
      parentId: 0,
      nodeKey: `NEW-${Date.now().toString().slice(-6)}`,
      name: addForm.value.name,
      count: Number(addForm.value.count) || 0
    })
    showToast(`库房【${addForm.value.name}】新增成功`, 'success')
    addVisible.value = false
    await loadTree()
  } catch (e) {
    addError.value = e.message || '新增失败'
  }
}

const handleEditNode = async () => {
  const node = selectedNode.value
  if (!node) { showToast('请先在左侧选择一个节点', 'info'); return }
  const name = window.prompt('请输入新的库房节点名称', node.name)
  if (!name) return
  try {
    await request.put(`/system/warehouses/${node.id}`, {
      parentId: node.parentId,
      nodeKey: node.nodeKey,
      name,
      count: node.count,
      sort: node.sort || 0
    })
    showToast('库房节点已更新', 'success')
    await loadTree()
  } catch (e) {
    showToast(e.message || '更新失败', 'error')
  }
}

const handleDeleteNode = async () => {
  const node = selectedNode.value
  if (!node) { showToast('请先在左侧选择一个节点', 'info'); return }
  if (!window.confirm(`确定删除库房节点【${node.name}】吗？`)) return
  try {
    await request.delete(`/system/warehouses/${node.id}`)
    showToast('库房节点已删除', 'success')
    selectedId.value = null
    fileCache.value = {}
    await loadTree()
  } catch (e) {
    showToast(e.message || '删除失败', 'error')
  }
}
</script>

<style scoped>
.warehouse-info {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 16px;
  align-items: start;
  max-width: 1080px;
}

/* ========== 左侧：库房架构树卡片 ========== */
.tree-card {
  padding: 18px 16px;
}

.tree-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.tree-head .table-title {
  margin: 0;
  font-size: 15px;
}

/* 新增库房按钮：蓝色实底 */
.tree-add-btn {
  padding: 6px 12px;
  font-size: 12px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.tree-add-btn:hover {
  background: #6e94bd;
}

/* 树主体：可滚动 */
.tree-body {
  max-height: 560px;
  overflow-y: auto;
}

/* 树节点行 */
.tree-node {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.tree-node:hover {
  background: #f0f4f9;
}

/* 选中态：浅蓝底 + 主色文字 */
.tree-node.is-active {
  background: #eaf1f8;
  color: #3f6a99;
  font-weight: 500;
}

/* 二级 / 三级节点缩进 */
.tree-node.is-level2 {
  padding-left: 28px;
}

.tree-node.is-level3 {
  padding-left: 50px;
}

/* 展开/收起箭头 */
.tree-arrow {
  flex: none;
  width: 14px;
  font-size: 14px;
  color: #8496a9;
  text-align: center;
  transition: transform 0.2s;
  user-select: none;
}

.tree-arrow.is-open {
  transform: rotate(90deg);
}

.tree-arrow.is-placeholder {
  visibility: hidden;
}

/* 节点图标 */
.tree-icon {
  flex: none;
  display: flex;
  color: #5d87b5;
}

.tree-icon.is-cabinet,
.tree-icon.is-layer {
  color: #8496a9;
}

/* 节点文字 */
.tree-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 存量份数：弱化灰 */
.tree-count {
  flex: none;
  font-size: 11px;
  color: #a6b4c4;
  white-space: nowrap;
}

/* ========== 右侧：存放档案列表卡片 ========== */
.list-card {
  padding: 20px 24px;
}

.list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}

.list-head-left {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.list-head-left .table-title {
  margin: 0;
  font-size: 15px;
}

.list-sub {
  font-size: 12px;
  color: #8496a9;
}

.list-head-actions {
  display: flex;
  gap: 10px;
}

/* 编辑按钮：白底描边 */
.edit-btn {
  padding: 7px 16px;
  font-size: 13px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.edit-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 删除按钮：低饱和红 */
.delete-btn {
  padding: 7px 16px;
  font-size: 13px;
  color: #fff;
  background: #d66a6a;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.delete-btn:hover {
  background: #e07d7d;
}

/* ========== 表格 ========== */
.table-wrap {
  overflow-x: auto;
  border: 1px solid #e3eaf2;
  border-radius: 8px;
}

.file-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

/* 表头：灰色背景 */
.file-table th {
  padding: 12px 14px;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #6e83a0;
  background: #f2f5f9;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.file-table td {
  padding: 12px 14px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
}

.file-table tr:last-child td {
  border-bottom: none;
}

/* 行 hover 高亮 */
.file-row {
  transition: background-color 0.15s;
}

.file-row:hover {
  background: #f7fafd;
}

/* 档案编号列：主色 */
.cell-no {
  color: #5d87b5;
  font-weight: 500;
  white-space: nowrap;
}

/* 档案类型标签：浅蓝胶囊 */
.type-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #eaf1f8;
  border-radius: 10px;
  white-space: nowrap;
}

/* 状态标签：已归档绿 / 借出中蓝 / 电子存档青 */
.file-status {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.file-status.is-ok {
  color: #4d8a6d;
  background: #e8f4ec;
}

.file-status.is-warn {
  color: #4a76a8;
  background: #e7eff8;
}

.file-status.is-electron {
  color: #3f8fa8;
  background: #e6f3f7;
}

/* 空数据 */
.empty-cell {
  text-align: center;
  color: #a6b4c4;
  padding: 36px 0 !important;
}

/* ========== 新增库房弹窗（与系统弹窗风格统一） ========== */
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
  gap: 12px;
}

.form-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.form-label {
  flex: none;
  width: 72px;
  font-size: 13px;
  color: #6e83a0;
  text-align: right;
}

.form-input {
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

.form-input:focus {
  border-color: #5d87b5;
}

.form-error {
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

/* 响应式：窄屏单列堆叠 */
@media (max-width: 900px) {
  .warehouse-info {
    grid-template-columns: 1fr;
  }
}
</style>
