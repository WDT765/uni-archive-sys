<template>
  <!--
    CourseNotes.vue：学生端课程个人备忘（新增组件）
    - 对课程添加个人备忘标签，仅本人可见，不改动成绩记录本身
    - 使用 localStorage 按学号隔离保存，刷新后仍可查看
  -->
  <div class="course-notes">
    <div class="notes-head">
      <div>
        <h2 class="notes-title">课程备注</h2>
        <p class="notes-sub">仅为个人备忘，不影响成绩与申诉数据</p>
      </div>
      <span class="result-tip">共 {{ noteList.length }} 条</span>
    </div>

    <div class="note-form">
      <select class="form-select" v-model="form.courseNo">
        <option value="">请选择课程</option>
        <option v-for="row in scores" :key="row.no" :value="row.no">{{ row.course }}</option>
      </select>
      <input
        class="form-input"
        v-model.trim="form.text"
        type="text"
        placeholder="备忘标签，如：期中考试重点 / 需复核平时分"
        @keyup.enter="saveNote"
      />
      <button class="save-btn" @click="saveNote">保存备注</button>
    </div>
    <p v-if="errorText" class="error-text">{{ errorText }}</p>

    <ul class="note-list">
      <li v-for="item in noteList" :key="item.courseNo" class="note-item">
        <div class="note-main">
          <span class="note-course">{{ item.course }}</span>
          <span class="note-text">{{ item.text }}</span>
        </div>
        <span class="note-time">{{ item.time }}</span>
        <button class="delete-btn" @click="deleteNote(item.courseNo)">删除</button>
      </li>
      <li v-if="noteList.length === 0" class="empty-cell">暂无课程备注</li>
    </ul>
  </div>
</template>

<script setup>
/**
 * 课程备注逻辑（前端 mock）
 * - props.scores：本人课程成绩列表；props.user：currentUser
 * - 备注按 studentNo 存入 localStorage，不同学生互不干扰
 */
import { computed, ref, watch } from 'vue'
import { showToast } from '@/utils/message.js'

const props = defineProps({
  scores: { type: Array, default: () => [] },
  user: { type: Object, default: () => ({}) }
})

const STORAGE_KEY = 'studentCourseNotes'

/** 读取当前学生的备注表 */
function loadNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const all = raw ? JSON.parse(raw) : {}
    const key = props.user && props.user.studentNo ? props.user.studentNo : ''
    return key && all[key] && typeof all[key] === 'object' ? all[key] : {}
  } catch (error) {
    return {}
  }
}

const notes = ref(loadNotes())
const form = ref({ courseNo: '', text: '' })
const errorText = ref('')

/** 持久化当前学生备注表 */
watch(notes, (value) => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const all = raw ? JSON.parse(raw) : {}
    const key = props.user && props.user.studentNo ? props.user.studentNo : ''
    if (key) {
      all[key] = value
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
    }
  } catch (error) {
    // 隐私模式等场景静默降级为内存态
  }
}, { deep: true })

/** 备注列表（补齐课程名与时间） */
const noteList = computed(() =>
  Object.entries(notes.value).map(([courseNo, item]) => {
    const course = (props.scores || []).find((r) => r.no === courseNo)
    return {
      courseNo,
      course: course ? course.course : '未知课程',
      text: item.text || '',
      time: item.time || ''
    }
  })
)

/** 当前时间 */
const nowText = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 保存备注 */
const saveNote = () => {
  if (!form.value.courseNo) {
    errorText.value = '请选择课程'
    return
  }
  if (!form.value.text) {
    errorText.value = '请填写备注内容'
    return
  }
  errorText.value = ''
  notes.value[form.value.courseNo] = { text: form.value.text, time: nowText() }
  showToast('课程备注已保存', 'success')
  form.value = { courseNo: '', text: '' }
}

/**
 * 删除备注
 * @param {string} courseNo 课程编号
 */
const deleteNote = (courseNo) => {
  const next = { ...notes.value }
  delete next[courseNo]
  notes.value = next
  showToast('备注已删除', 'success')
}
</script>

<style scoped>
.course-notes {
  padding: 20px 24px;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 10px;
}

.notes-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
}

.notes-title {
  margin: 0 0 4px;
  font-size: 15px;
  font-weight: 600;
  color: #2b4a6f;
}

.notes-sub,
.result-tip {
  margin: 0;
  font-size: 12px;
  color: #8496a9;
}

.note-form {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.form-select,
.form-input {
  padding: 8px 10px;
  font-size: 13px;
  color: #2c3e50;
  background: #fff;
  border: 1px solid #cfdce9;
  border-radius: 6px;
  outline: none;
}

.form-select {
  width: 200px;
}

.form-input {
  flex: 1;
  min-width: 220px;
}

.form-select:focus,
.form-input:focus {
  border-color: #5d87b5;
}

.save-btn {
  padding: 8px 18px;
  font-size: 13px;
  color: #fff;
  background: #5d87b5;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

.save-btn:hover {
  background: #6e94bd;
}

.error-text {
  margin: 8px 0 0;
  font-size: 12px;
  color: #d66a6a;
}

.note-list {
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}

.note-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid #eef3f8;
}

.note-item:last-child {
  border-bottom: none;
}

.note-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 12px;
}

.note-course {
  flex: none;
  padding: 2px 10px;
  font-size: 12px;
  color: #5d87b5;
  background: #eaf1f8;
  border-radius: 10px;
}

.note-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: #2c3e50;
}

.note-time {
  flex: none;
  font-size: 12px;
  color: #8496a9;
}

.delete-btn {
  flex: none;
  padding: 3px 8px;
  font-size: 12px;
  color: #d66a6a;
  background: #fff;
  border: 1px solid #f0d3d3;
  border-radius: 4px;
  cursor: pointer;
}

.delete-btn:hover {
  color: #fff;
  background: #d66a6a;
  border-color: #d66a6a;
}

.empty-cell {
  padding: 24px 0;
  text-align: center;
  font-size: 13px;
  color: #a6b4c4;
}
</style>
