<template>
  <!--
    ArchiveSelfCheck.vue：学生端档案完整性自检（只读辅助组件）
    - 根据本人已归档档案 + 补充材料提交记录，自动识别缺失材料
    - 展示完整归档清单与「还差哪些材料」提醒，不修改任何档案数据
  -->
  <div class="self-check">
    <div class="check-head">
      <div>
        <h2 class="check-title">档案完整性自检</h2>
        <p class="check-sub">基于本人档案与补充材料自动核对，仅供提醒</p>
      </div>
      <span class="score-tag" :class="missingList.length === 0 ? 'is-good' : 'is-warn'">
        完整度 {{ percent }}%
      </span>
    </div>

    <ul class="check-list">
      <li v-for="item in checklist" :key="item.name" class="check-item" :class="{ 'is-missing': !item.done }">
        <span class="check-icon">{{ item.done ? '✓' : '!' }}</span>
        <span class="check-name">{{ item.name }}</span>
        <span class="check-status">{{ item.done ? '已归档' : item.hint }}</span>
      </li>
    </ul>

    <div class="missing-tip" :class="missingList.length === 0 ? 'is-good' : 'is-warn'">
      <template v-if="missingList.length === 0">
        恭喜，当前档案清单已齐全，可继续补充竞赛证书等辅助材料。
      </template>
      <template v-else>
        还差 {{ missingList.length }} 项材料：{{ missingList.join('、') }}。可通过「材料提交」页面补充。
      </template>
    </div>
  </div>
</template>

<script setup>
/**
 * 档案完整性自检逻辑
 * - props.archives：已按 owner + studentNo 行级过滤的本人档案
 * - props.materials：已按 currentUser 过滤的补充材料提交记录
 * - 纯前端计算，不写回任何数据、不新增档案字段
 */
import { computed } from 'vue'

const props = defineProps({
  archives: { type: Array, default: () => [] },
  materials: { type: Array, default: () => [] }
})

/** 必须归档材料清单 */
const REQUIRED_TYPES = ['学籍档案', '成绩档案', '奖惩档案', '党团档案', '体检档案']
/** 建议补充材料清单（提交即视为已有，状态待审核也计入提示） */
const SUGGESTED_TYPES = ['竞赛证书', '实践报告', '志愿证明', '实习证明']

/** 归档清单：必须项 + 建议项 */
const checklist = computed(() => {
  const archiveTypes = new Set((props.archives || []).map((a) => a.archiveType))
  const materialTypes = new Set((props.materials || []).map((m) => m.type))
  return [
    ...REQUIRED_TYPES.map((name) => ({
      name,
      done: archiveTypes.has(name),
      hint: '未归档'
    })),
    ...SUGGESTED_TYPES.map((name) => ({
      name,
      done: materialTypes.has(name),
      hint: '建议补充'
    }))
  ]
})

/** 缺失/建议补充项名称 */
const missingList = computed(() =>
  checklist.value.filter((i) => !i.done).map((i) => i.name)
)

/** 完整度（真实计算） */
const percent = computed(() => {
  const total = checklist.value.length
  if (!total) return 0
  return Math.round(((total - missingList.value.length) / total) * 100)
})
</script>

<style scoped>
.self-check {
  padding: 20px 24px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.check-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}

.check-title {
  margin: 0 0 4px;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.check-sub {
  margin: 0;
  font-size: 12px;
  color: #8496a9;
}

.score-tag {
  padding: 3px 12px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}

.score-tag.is-good {
  color: #4d8a6d;
  background: #e8f4ec;
}

.score-tag.is-warn {
  color: #c99a4b;
  background: #faf3e6;
}

.check-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px 16px;
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
}

.check-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: #f7fafd;
  border: 1px solid #eaf1f8;
  border-radius: 6px;
}

.check-icon {
  flex: none;
  width: 18px;
  height: 18px;
  line-height: 18px;
  text-align: center;
  font-size: 12px;
  color: #fff;
  background: #4d8a6d;
  border-radius: 50%;
}

.check-item.is-missing .check-icon {
  background: #c99a4b;
}

.check-name {
  flex: 1;
  font-size: 13px;
  color: #2c3e50;
}

.check-status {
  flex: none;
  font-size: 12px;
  color: #8496a9;
}

.missing-tip {
  padding: 10px 14px;
  font-size: 13px;
  line-height: 1.6;
  border-radius: 6px;
}

.missing-tip.is-good {
  color: #4d8a6d;
  background: #e8f4ec;
}

.missing-tip.is-warn {
  color: #c99a4b;
  background: #faf3e6;
}

@media (max-width: 900px) {
  .check-list {
    grid-template-columns: 1fr;
  }
}
</style>
