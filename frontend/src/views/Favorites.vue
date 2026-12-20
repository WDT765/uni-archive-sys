<template>
  <!--
    Favorites.vue：我的收藏页面
    - 数据源：后端 /api/favorites，按当前账号行级过滤
    - user 只能查看/取消本人收藏；admin 全量
    - 分页每页 10 条
    - 面包屑由 Layout 自动展示"首页 / 我的收藏"
  -->
  <div class="favorites-page">
    <div class="table-card">
      <div class="toolbar">
        <span class="toolbar-tip">共 {{ total }} 条收藏档案</span>
      </div>

      <!-- 收藏档案表格 -->
      <div class="table-wrap" style="overflow-x: auto">
        <table class="fav-table">
          <thead>
            <tr>
              <th>档案编号</th>
              <th>档案名称</th>
              <th>档案类型</th>
              <th>所属学生</th>
              <th>状态</th>
              <th>收藏时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in pageList" :key="row.archiveNo">
              <td>{{ row.archiveNo }}</td>
              <td class="cell-ellipsis" :title="row.archiveName">{{ row.archiveName }}</td>
              <td>{{ row.archiveType }}</td>
              <td>{{ row.owner }}</td>
              <td>
                <span class="status-tag" :class="statusClass(row.status)">{{ row.status }}</span>
              </td>
              <td>{{ favTimes[row.archiveNo] || '—' }}</td>
              <td>
                <button class="op-btn is-view" @click="$router.push('/archive')">查看详情</button>
                <button class="op-btn is-remove" @click="removeFav(row)">取消收藏</button>
              </td>
            </tr>
            <!-- 空状态 -->
            <tr v-if="pageList.length === 0">
              <td colspan="7" class="empty-cell">
                <div class="empty-state">
                  <svg class="empty-icon" viewBox="0 0 24 24" width="34" height="34"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z" fill="#cfdce9"/></svg>
                  <p class="empty-text">暂无收藏档案，去档案列表点击"收藏"添加</p>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 分页 -->
      <div class="pager" v-if="totalPages > 1">
        <button class="pager-btn" :disabled="page === 1" @click="page--">上一页</button>
        <span
          v-for="p in totalPages"
          :key="p"
          class="pager-num"
          :class="{ 'is-active': p === page }"
          @click="page = p"
        >{{ p }}</span>
        <button class="pager-btn" :disabled="page === totalPages" @click="page++">下一页</button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Favorites.vue 我的收藏逻辑（后端联调版）
 * - 收藏列表：GET /api/favorites（后端按当前账号行级过滤）
 * - 取消收藏：DELETE /api/favorites/:archiveNo
 */
import { ref, computed, onMounted } from 'vue'
import request from '../utils/request.js'
import { showToast } from '../utils/message.js'

const favList = ref([])
const favTimes = ref({})

const loadList = async () => {
  try {
    const data = await request.get('/favorites')
    favList.value = data.list || []
    const times = {}
    favList.value.forEach((r) => { times[r.archiveNo] = r.favoriteTime || '—' })
    favTimes.value = times
  } catch (e) {
    showToast(e.message || '加载收藏失败', 'error')
  }
}
onMounted(loadList)

const total = computed(() => favList.value.length)

/* ---------- 分页（每页 10 条） ---------- */
const PAGE_SIZE = 10
const page = ref(1)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const pageList = computed(() =>
  favList.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE)
)

const removeFav = async (row) => {
  try {
    await request.delete(`/favorites/${row.archiveNo}`)
    await loadList()
    if (page.value > totalPages.value) page.value = totalPages.value
    showToast('已取消收藏', 'success')
  } catch (e) {
    showToast(e.message || '取消收藏失败', 'error')
  }
}

const statusClass = (s) =>
  ({ 已归档: 'is-archived', 待审核: 'is-pending', 借出中: 'is-borrowed' }[s] || '')
</script>

<style scoped>
.favorites-page {
  position: relative;
}

.table-card {
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
  padding: 18px 20px;
}

.toolbar {
  margin-bottom: 14px;
}

.toolbar-tip {
  font-size: 13px;
  color: #6e94bd;
}

/* 表格 */
.fav-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  min-width: 680px;
}

.fav-table th {
  text-align: left;
  padding: 10px 12px;
  background: #f0f5fa;
  color: #8496a9;
  font-weight: 500;
  border-bottom: 1px solid #e3eaf2;
  white-space: nowrap;
}

.fav-table td {
  padding: 11px 12px;
  color: #2c3e50;
  border-bottom: 1px solid #eef3f8;
  white-space: nowrap;
}

.fav-table tbody tr:hover {
  background: #eef3f8;
}

/* 状态标签 */
.status-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 12px;
  color: #fff;
}

.status-tag.is-archived {
  background: #5d87b5;
}

.status-tag.is-pending {
  background: #c99a4b;
}

.status-tag.is-borrowed {
  background: #8a9bb0;
}

/* 操作按钮 */
.op-btn {
  padding: 4px 12px;
  margin-right: 6px;
  font-size: 12px;
  border: none;
  border-radius: 4px;
  color: #fff;
  cursor: pointer;
}

.op-btn:hover {
  opacity: 0.85;
}

.op-btn.is-view {
  background: #5d87b5;
}

.op-btn.is-remove {
  background: #d66a6a;
}

/* 空状态 */
.empty-cell {
  padding: 40px 0 !important;
  text-align: center;
  color: #a6b4c4;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.empty-text {
  margin: 0;
  font-size: 13px;
}

/* 分页 */
.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding-top: 16px;
}

.pager-btn {
  padding: 6px 14px;
  font-size: 12px;
  color: #5d87b5;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
}

.pager-btn:disabled {
  color: #c0ccdb;
  cursor: not-allowed;
}

.pager-num {
  min-width: 28px;
  padding: 5px 0;
  text-align: center;
  font-size: 12px;
  color: #5a6b80;
  border-radius: 6px;
  cursor: pointer;
}

.pager-num.is-active {
  color: #fff;
  background: #5d87b5;
}
</style>
