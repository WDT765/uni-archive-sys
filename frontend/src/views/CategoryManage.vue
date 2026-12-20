<template>
  <!--
    CategoryManage.vue：档案编目管理 → 分类管理（左右分栏）
    - 左侧：档案分类树（党群/行政/教学/科研/基建/财务 六大类，含子分类），点击节点选中
      顶部【新增根分类】按钮：在树中追加一个新根分类并选中
    - 右侧：分类详情表单——名称/编码/关联档案类型/默认保管期限/默认密级/启用开关/说明
      按钮：【新增子分类】（在当前选中分类下追加子分类）、【保存修改】（回写树数据）
    - 数据：来自 /api/system/categories；新增/保存均写入后端分类树
    - 样式与系统蓝色后台风格统一（#5d87b5 主色、白卡片圆角描边）
  -->
  <div class="category-manage">
    <!-- ========== 左侧：档案分类树 ========== -->
    <div class="table-card tree-card">
      <div class="tree-head">
        <h2 class="table-title">档案分类树</h2>
        <button class="tree-add-root-btn" @click="addRootCategory">新增根分类</button>
      </div>

      <div class="tree-body">
        <!-- 递归渲染分类树：默认展开第一层 -->
        <template v-for="root in categoryTree" :key="root.id">
          <!-- 根节点 -->
          <div
            class="tree-node"
            :class="{ 'is-active': selectedId === root.id }"
            @click="selectNode(root)"
          >
            <!-- 展开箭头：有子分类才显示 -->
            <span
              v-if="root.children && root.children.length"
              class="tree-arrow"
              :class="{ 'is-open': root._open }"
              @click.stop="root._open = !root._open"
            >›</span>
            <span v-else class="tree-arrow is-placeholder"></span>
            <span class="tree-icon">
              <svg viewBox="0 0 24 24" width="15" height="15"><path d="M4 4h9l3 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor"/></svg>
            </span>
            <span class="tree-label">{{ root.name }}</span>
            <span class="tree-status-dot" :class="root.enabled ? 'is-on' : 'is-off'" :title="root.enabled ? '启用' : '停用'"></span>
          </div>

          <!-- 子节点（展开时渲染） -->
          <template v-if="root._open && root.children && root.children.length">
            <div
              v-for="child in root.children"
              :key="child.id"
              class="tree-node is-child"
              :class="{ 'is-active': selectedId === child.id }"
              @click="selectNode(child)"
            >
              <span class="tree-arrow is-placeholder"></span>
              <span class="tree-icon is-child-icon">
                <svg viewBox="0 0 24 24" width="13" height="13"><path d="M7 3h8l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="currentColor"/></svg>
              </span>
              <span class="tree-label">{{ child.name }}</span>
              <span class="tree-status-dot" :class="child.enabled ? 'is-on' : 'is-off'" :title="child.enabled ? '启用' : '停用'"></span>
            </div>
          </template>
        </template>
      </div>
    </div>

    <!-- ========== 右侧：分类详情表单 ========== -->
    <div class="table-card form-card">
      <h2 class="table-title">分类详情</h2>
      <p class="form-tip">
        当前编辑：<b>{{ selectedNode ? selectedNode.name : '未选择' }}</b>
        <span v-if="selectedNode" class="form-tip-path">（路径：{{ selectedPath }}）</span>
      </p>

      <div class="category-form">
        <!-- 分类名称 -->
        <div class="form-row">
          <label class="form-label">分类名称</label>
          <input class="form-input" v-model.trim="form.name" placeholder="请输入分类名称" />
        </div>
        <!-- 分类编码 -->
        <div class="form-row">
          <label class="form-label">分类编码</label>
          <input class="form-input" v-model.trim="form.code" placeholder="如：DQ / XZ / JX" />
        </div>
        <!-- 关联档案类型 -->
        <div class="form-row">
          <label class="form-label">关联档案类型</label>
          <select class="form-input" v-model="form.archiveType">
            <option value="">请选择档案类型</option>
            <option v-for="t in archiveTypes" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
        <!-- 默认保管期限 -->
        <div class="form-row">
          <label class="form-label">默认保管期限</label>
          <select class="form-input" v-model="form.retention">
            <option v-for="r in retentionList" :key="r" :value="r">{{ r }}</option>
          </select>
        </div>
        <!-- 默认密级 -->
        <div class="form-row">
          <label class="form-label">默认密级</label>
          <select class="form-input" v-model="form.secretLevel">
            <option v-for="s in secretLevels" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
        <!-- 启用/停用开关 -->
        <div class="form-row">
          <label class="form-label">启用状态</label>
          <div class="switch-wrap">
            <button
              class="switch-btn"
              :class="{ 'is-on': form.enabled }"
              role="switch"
              :aria-checked="String(form.enabled)"
              @click="form.enabled = !form.enabled"
            >
              <span class="switch-dot"></span>
            </button>
            <span class="switch-text">{{ form.enabled ? '启用' : '停用' }}</span>
          </div>
        </div>
        <!-- 分类说明 -->
        <div class="form-row form-row--top">
          <label class="form-label">分类说明</label>
          <textarea
            class="form-textarea"
            v-model.trim="form.description"
            rows="4"
            placeholder="请输入分类说明（选填）"
          ></textarea>
        </div>

        <!-- 校验错误提示 -->
        <p v-if="formError" class="form-error">{{ formError }}</p>

        <!-- 操作按钮：新增子分类 / 保存修改 -->
        <div class="form-actions">
          <button class="form-btn is-plain" @click="addChildCategory">新增子分类</button>
          <button class="form-btn" @click="saveCategory">保存修改</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 分类管理页逻辑（后端联调版）
 * - 列表：GET /api/system/categories（后端返回平铺树，前端组装为 children）
 * - 新增根/子分类、保存修改：POST/PUT /api/system/categories
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const archiveTypes = ['学籍档案', '成绩档案', '奖惩档案', '党团档案', '体检档案', '教学档案', '科研档案']
const retentionList = ['永久', '30年', '10年']
const secretLevels = ['公开', '内部', '秘密', '机密']

const categoryTree = ref([])
const selectedId = ref(null)

const buildTree = (rows) => {
  const map = {}
  rows.forEach((r) => { map[r.id] = { ...r, _open: false, children: [] } })
  const roots = []
  rows.forEach((r) => {
    const node = map[r.id]
    if (r.parentId && map[r.parentId]) map[r.parentId].children.push(node)
    else roots.push(node)
  })
  roots.forEach((r) => { r._open = true })
  return roots
}

const loadList = async (keepOpenIds = []) => {
  try {
    const data = await request.get('/system/categories')
    categoryTree.value = buildTree(data.list || [])
    categoryTree.value.forEach((root) => {
      if (keepOpenIds.includes(root.id)) root._open = true
    })
    if (selectedId.value === null && categoryTree.value.length) {
      selectNode(categoryTree.value[0])
    }
  } catch (e) {
    showToast(e.message || '加载分类失败', 'error')
  }
}
onMounted(() => loadList())

const selectedNode = computed(() => findNode(selectedId.value))

const findNode = (id) => {
  if (id === null) return null
  const stack = [...categoryTree.value]
  while (stack.length) {
    const node = stack.shift()
    if (node.id === id) return node
    if (node.children && node.children.length) stack.push(...node.children)
  }
  return null
}

const selectedPath = computed(() => {
  const node = selectedNode.value
  if (!node) return '—'
  const path = []
  const walk = (list, trail) => {
    for (const n of list) {
      const next = [...trail, n.name]
      if (n.id === node.id) { path.push(next); return true }
      if (n.children && walk(n.children, next)) return true
    }
    return false
  }
  walk(categoryTree.value, [])
  return path.length ? path[0].join(' / ') : node.name
})

const form = ref({
  name: '', code: '', archiveType: '', retention: '永久',
  secretLevel: '内部', enabled: true, description: ''
})
const formError = ref('')

const selectNode = (node) => {
  selectedId.value = node.id
  formError.value = ''
  form.value = {
    name: node.name,
    code: node.code,
    archiveType: node.archiveType || '',
    retention: node.retention || '永久',
    secretLevel: node.secretLevel || '内部',
    enabled: node.enabled !== false,
    description: node.description || ''
  }
}

const validateForm = () => {
  if (!form.value.name) { formError.value = '分类名称不能为空'; return false }
  if (!form.value.code) { formError.value = '分类编码不能为空'; return false }
  formError.value = ''
  return true
}

const payload = () => ({
  name: form.value.name,
  code: form.value.code,
  archiveType: form.value.archiveType,
  retention: form.value.retention,
  secretLevel: form.value.secretLevel,
  enabled: form.value.enabled,
  description: form.value.description
})

const addRootCategory = async () => {
  try {
    const result = await request.post('/system/categories', {
      parentId: 0,
      name: '新根分类',
      code: `NEW-${Date.now().toString().slice(-6)}`,
      archiveType: '',
      retention: '永久',
      secretLevel: '内部',
      enabled: true,
      description: ''
    })
    await loadList()
    const node = findNode(result.id)
    if (node) selectNode(node)
    showToast('已新增根分类，请在右侧完善信息后保存', 'success')
  } catch (e) {
    showToast(e.message || '新增失败', 'error')
  }
}

const addChildCategory = async () => {
  const parent = selectedNode.value
  if (!parent) { showToast('请先在左侧选择一个分类', 'info'); return }
  if (!validateForm()) return
  try {
    const result = await request.post('/system/categories', {
      parentId: parent.id,
      name: `${form.value.name}子类`,
      code: `${form.value.code}-${Date.now().toString().slice(-4)}`,
      archiveType: form.value.archiveType,
      retention: form.value.retention,
      secretLevel: form.value.secretLevel,
      enabled: true,
      description: form.value.description
    })
    await loadList([parent.id])
    const node = findNode(result.id)
    if (node) selectNode(node)
    showToast(`已在【${parent.name}】下新增子分类`, 'success')
  } catch (e) {
    showToast(e.message || '新增失败', 'error')
  }
}

const saveCategory = async () => {
  const node = selectedNode.value
  if (!node) { showToast('请先在左侧选择一个分类', 'info'); return }
  if (!validateForm()) return
  try {
    await request.put(`/system/categories/${node.id}`, payload())
    await loadList()
    const updated = findNode(node.id)
    if (updated) selectNode(updated)
    showToast('分类信息已保存', 'success')
  } catch (e) {
    showToast(e.message || '保存失败', 'error')
  }
}
</script>

<style scoped>
.category-manage {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 16px;
  align-items: start;
  max-width: 1080px;
}

/* ========== 左侧：分类树卡片 ========== */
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

/* 新增根分类按钮：描边浅蓝（与批量导入按钮风格一致） */
.tree-add-root-btn {
  padding: 6px 12px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.tree-add-root-btn:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 树主体：占满卡片高度，窄节点可滚动 */
.tree-body {
  max-height: 520px;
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

/* 子节点：缩进 */
.tree-node.is-child {
  padding-left: 34px;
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

.tree-icon.is-child-icon {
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

/* 启用/停用状态小圆点 */
.tree-status-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.tree-status-dot.is-on {
  background: #6da287;
}

.tree-status-dot.is-off {
  background: #d66a6a;
}

/* ========== 右侧：详情表单卡片 ========== */
.form-card {
  padding: 20px 24px;
}

.form-card .table-title {
  margin: 0 0 8px;
  font-size: 15px;
}

.form-tip {
  margin: 0 0 16px;
  font-size: 13px;
  color: #8496a9;
}

.form-tip b {
  color: #3f6a99;
}

.form-tip-path {
  margin-left: 6px;
  font-size: 12px;
}

/* 表单栅格：两列布局（说明/开关行整行） */
.category-form {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 24px;
}

.form-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

/* 多行文本域行：顶部对齐 */
.form-row--top {
  grid-column: 1 / -1;
  align-items: flex-start;
}

.form-row--top .form-label {
  padding-top: 8px;
}

/* 标签 */
.form-label {
  flex: none;
  width: 96px;
  font-size: 13px;
  color: #6e83a0;
  text-align: right;
}

/* 输入框 / 下拉框（沿用系统表单风格） */
.form-input {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  transition: border-color 0.2s;
}

.form-input:focus {
  border-color: #5d87b5;
}

/* 多行文本域 */
.form-textarea {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
  resize: vertical;
  font-family: inherit;
  transition: border-color 0.2s;
}

.form-textarea:focus {
  border-color: #5d87b5;
}

/* 启用/停用开关（自定义滑块按钮） */
.switch-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.switch-btn {
  width: 40px;
  height: 22px;
  padding: 0;
  background: #c9cfd6;
  border: none;
  border-radius: 11px;
  cursor: pointer;
  position: relative;
  transition: background-color 0.2s;
}

.switch-btn.is-on {
  background: #5d87b5;
}

.switch-dot {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  background: #fff;
  border-radius: 50%;
  transition: left 0.2s;
}

.switch-btn.is-on .switch-dot {
  left: 20px;
}

.switch-text {
  font-size: 13px;
  color: #8496a9;
}

/* 校验错误提示（整行） */
.form-error {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 12px;
  color: #d66a6a;
}

/* 操作按钮行（整行，右对齐） */
.form-actions {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 4px;
}

/* 按钮：主色实底 / 描边（与新增档案、批量导入风格一致） */
.form-btn {
  padding: 9px 20px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: 1px solid #5d87b5;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.form-btn:hover {
  background: #6e94bd;
  border-color: #6e94bd;
}

.form-btn.is-plain {
  color: #5d87b5;
  background: #fff;
  border-color: #cfdce9;
}

.form-btn.is-plain:hover {
  color: #fff;
  background: #5d87b5;
  border-color: #5d87b5;
}

/* 响应式：窄屏单列堆叠 */
@media (max-width: 900px) {
  .category-manage {
    grid-template-columns: 1fr;
  }

  .category-form {
    grid-template-columns: 1fr;
  }

  .form-row--top .form-label,
  .form-label {
    width: 84px;
  }
}
</style>
