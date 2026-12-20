<template>
  <!--
    SystemPlaceholder.vue：系统管理模块占位页（框架搭建阶段）
    - 各系统管理子页面开发前的统一占位展示，仅渲染页面标题 + 建设中提示
    - 页面标题取自路由 meta.title
  -->
  <div class="system-placeholder">
    <div class="table-card placeholder-card">
      <span class="placeholder-icon">
        <svg viewBox="0 0 24 24" width="42" height="42"><path d="M12 2l7 4v5c0 4.4-3 8.2-7 9-4-.8-7-4.6-7-9V6l7-4z" fill="none" stroke="#5d87b5" stroke-width="1.8"/><path d="M12 8v4M12 15.5v.5" stroke="#5d87b5" stroke-width="2" stroke-linecap="round"/></svg>
      </span>
      <h2 class="placeholder-title">{{ pageTitle }}</h2>
      <p class="placeholder-tip">页面建设中，敬请期待…</p>
    </div>
  </div>
</template>

<script setup>
/**
 * SystemPlaceholder.vue 占位页逻辑
 * - 无业务逻辑，仅读取路由 meta.title 展示对应页面名
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const pageTitle = computed(() => route.meta?.title || '系统管理')
</script>

<style scoped>
.system-placeholder {
  max-width: 1080px;
}

.placeholder-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 80px 20px;
  text-align: center;
}

.placeholder-icon {
  display: flex;
  margin-bottom: 6px;
  opacity: 0.85;
}

.placeholder-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #2b4a6f;
}

.placeholder-tip {
  margin: 0;
  font-size: 13px;
  color: #a6b4c4;
}
</style>
