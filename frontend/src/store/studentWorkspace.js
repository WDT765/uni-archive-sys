/**
 * studentWorkspace.js — 学生端提交类数据与消息中心（纯前端 mock 存储）
 *
 * 作用：
 * - 统一管理成绩申诉、补充材料、档案申请三类提交记录，以及由此产生的消息
 * - 所有记录都带 owner / studentNo，读取时按 currentUser 行级过滤，学生看不到他人数据
 * - 使用 localStorage 持久化，页面刷新后仍可查看提交记录与审核状态
 * - 不接后端、不改表结构，联调时替换为真实接口即可
 */
import { ref, watch } from 'vue'
import { currentUser } from '../mock/currentUser'

/** localStorage key */
const STORAGE_KEY = 'studentWorkspace'

/** 空数据兜底 */
const asArray = (v) => (Array.isArray(v) ? v : [])

/**
 * 初始申请记录 mock：覆盖待审核 / 审核中 / 通过 / 驳回 / 已办结五种状态
 * - 姓名/学号全部取 currentUser，不硬编码学生信息
 * - attachments 为佐证材料预览（沿用现有 static 演示图）
 * @returns {Array} 初始申请记录
 */
function buildInitialApplications() {
  if (!currentUser || !currentUser.owner) return []
  return [
    {
      no: 'SQ20261101001', type: '档案查阅', archiveName: `${currentUser.owner}-学籍档案`,
      reason: '核对本人学籍信息', status: '已办结',
      remark: '已完成查阅登记，档案已现场核验', time: '2026-11-01 09:20:00',
      attachments: [{ name: '身份证复印件.jpg', previewUrl: '/static/archive/sample1.jpg' }],
      owner: currentUser.owner, studentNo: currentUser.studentNo, submitTime: '2026-11-01 09:20:00'
    },
    {
      no: 'SQ20261103001', type: '在校证明', archiveName: '',
      reason: '申请办理实习单位要求的在校证明', status: '待审核',
      remark: '已提交，等待管理员审核', time: '2026-11-03 14:05:00',
      attachments: [],
      owner: currentUser.owner, studentNo: currentUser.studentNo, submitTime: '2026-11-03 14:05:00'
    },
    {
      no: 'SQ20261028001', type: '档案导出', archiveName: `${currentUser.owner}-成绩档案`,
      reason: '申请导出成绩单用于升学材料', status: '驳回',
      remark: '请补充接收单位证明后重新申请', time: '2026-10-28 10:40:00',
      attachments: [],
      owner: currentUser.owner, studentNo: currentUser.studentNo, submitTime: '2026-10-28 10:40:00'
    },
    {
      no: 'SQ20261106001', type: '档案借阅', archiveName: `${currentUser.owner}-奖惩档案`,
      reason: '评优材料复核需要借阅', status: '审核中',
      remark: '管理员正在核对借阅用途', time: '2026-11-06 11:30:00',
      attachments: [{ name: '借阅说明.pdf', previewUrl: '/static/archive/sample2.jpg' }],
      owner: currentUser.owner, studentNo: currentUser.studentNo, submitTime: '2026-11-06 11:30:00'
    },
    {
      no: 'SQ20261108001', type: '档案转出', archiveName: `${currentUser.owner}-党团档案`,
      reason: '转学手续需要转出党团材料', status: '通过',
      remark: '审核通过，请到馆办理转出手续', time: '2026-11-08 15:10:00',
      attachments: [{ name: '接收函.jpg', previewUrl: '/static/archive/sample3.jpg' }],
      owner: currentUser.owner, studentNo: currentUser.studentNo, submitTime: '2026-11-08 15:10:00'
    }
  ]
}

/**
 * 初始消息 mock：与申请状态对应的批复通知
 * @returns {Array} 初始消息
 */
function buildInitialMessages() {
  if (!currentUser || !currentUser.owner) return []
  return [
    {
      id: 'MSG-INIT-1', category: 'approval', title: '档案查阅申请已通过',
      content: '您的档案查阅申请已通过，请按备注到馆办理。', time: '2026-11-01 09:25:00',
      read: true, owner: currentUser.owner, studentNo: currentUser.studentNo
    },
    {
      id: 'MSG-INIT-2', category: 'approval', title: '档案导出申请被驳回',
      content: '档案导出申请被驳回：请补充接收单位证明后重新申请。', time: '2026-10-28 10:45:00',
      read: false, owner: currentUser.owner, studentNo: currentUser.studentNo
    },
    {
      id: 'MSG-INIT-3', category: 'notice', title: '档案馆开放时间通知',
      content: '本周六档案馆正常开放，线上申请不受影响。', time: '2026-11-05 08:30:00',
      read: false, owner: currentUser.owner, studentNo: currentUser.studentNo
    }
  ]
}

/**
 * 初始申诉记录 mock：覆盖待处理 / 已回复 / 驳回三种状态与教师批复备注
 * - 记录归属取 currentUser，不写死学生姓名
 * @returns {Array} 初始申诉记录
 */
function buildInitialAppeals() {
  if (!currentUser || !currentUser.owner) return []
  return [
    {
      no: 'SS20261105001', course: '古代汉语', score: 85,
      reason: '平时作业评分与课堂记录不一致，申请复核', status: '待处理',
      teacherRemark: '', time: '2026-11-05 10:20:00',
      owner: currentUser.owner, studentNo: currentUser.studentNo, submitTime: '2026-11-05 10:20:00'
    },
    {
      no: 'SS20261028001', course: '高等数学', score: 92,
      reason: '期末卷面分数疑似漏加，申请核对', status: '已回复',
      teacherRemark: '已复核卷面与平时成绩，总分无误，请查收明细。', time: '2026-10-28 14:05:00',
      owner: currentUser.owner, studentNo: currentUser.studentNo, submitTime: '2026-10-28 14:05:00'
    },
    {
      no: 'SS20261012001', course: '教育学', score: 87,
      reason: '申请重新核定平时表现分', status: '驳回',
      teacherRemark: '平时分已按课堂表现记录评定，材料不足，不予调整。', time: '2026-10-12 09:40:00',
      owner: currentUser.owner, studentNo: currentUser.studentNo, submitTime: '2026-10-12 09:40:00'
    }
  ]
}

/**
 * 初始材料记录 mock：覆盖待审核（待审）/ 通过 / 驳回三种状态与驳回备注
 * - 姓名/学号取 currentUser；预览图沿用现有 static 演示材料
 * @returns {Array} 初始材料记录
 */
function buildInitialMaterials() {
  if (!currentUser || !currentUser.owner) return []
  return [
    {
      no: 'CL20261102001', type: '竞赛证书', name: '数学建模竞赛一等奖',
      fileName: 'competition.pdf', note: '校级竞赛获奖证明', status: '待审核',
      rejectReason: '', previewUrl: '/static/archive/sample3.jpg',
      time: '2026-11-02 15:20:00',
      owner: currentUser.owner, studentNo: currentUser.studentNo, submitTime: '2026-11-02 15:20:00'
    },
    {
      no: 'CL20261025001', type: '实习证明', name: '教育实习单位鉴定表',
      fileName: 'internship.pdf', note: '实习单位盖章证明', status: '通过',
      rejectReason: '', previewUrl: '/static/archive/sample4.jpg',
      time: '2026-10-25 10:05:00',
      owner: currentUser.owner, studentNo: currentUser.studentNo, submitTime: '2026-10-25 10:05:00'
    },
    {
      no: 'CL20261012001', type: '志愿证明', name: '社区志愿服务证明',
      fileName: 'volunteer.docx', note: '累计服务 40 小时', status: '驳回',
      rejectReason: '证明材料缺少服务单位盖章，请补充后重新提交', previewUrl: '/static/archive/sample5.jpg',
      time: '2026-10-12 09:15:00',
      owner: currentUser.owner, studentNo: currentUser.studentNo, submitTime: '2026-10-12 09:15:00'
    }
  ]
}

/** 从 localStorage 读取（解析失败返回带初始 mock 的结构） */
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const saved = raw ? JSON.parse(raw) : null
    if (!saved) {
      return {
        appeals: buildInitialAppeals(),
        materials: buildInitialMaterials(),
        drafts: [],
        applications: buildInitialApplications(),
        messages: buildInitialMessages()
      }
    }
    const appeals = asArray(saved.appeals)
    const initialAppeals = buildInitialAppeals()
    const statusSet = new Set(appeals.map((a) => a && a.status))
    // 兼容旧缓存：保留已提交记录，同时补齐缺失的状态演示数据
    const mergedAppeals = [
      ...appeals,
      ...initialAppeals.filter((a) => !statusSet.has(a.status))
    ]
    const materials = asArray(saved.materials)
    const initialMaterials = buildInitialMaterials()
    const materialStatusSet = new Set(materials.map((m) => m && m.status))
    const mergedMaterials = [
      ...materials,
      ...initialMaterials.filter((m) => !materialStatusSet.has(m.status))
    ]
    const applications = asArray(saved.applications)
    const applicationStatusSet = new Set(applications.map((a) => a && a.status))
    const mergedApplications = [
      ...applications,
      ...buildInitialApplications().filter((a) => !applicationStatusSet.has(a.status))
    ]
    return {
      appeals: mergedAppeals,
      materials: mergedMaterials,
      drafts: asArray(saved.drafts),
      applications: mergedApplications,
      messages: asArray(saved.messages)
    }
  } catch (error) {
    return {
      appeals: buildInitialAppeals(),
      materials: buildInitialMaterials(),
      drafts: [],
      applications: buildInitialApplications(),
      messages: buildInitialMessages()
    }
  }
}

/** 模块级响应式状态（单例，跨页面共享） */
const state = ref(loadState())

/** 状态变化即持久化，保证刷新后提交记录不丢失 */
watch(
  state,
  (value) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
    } catch (error) {
      // localStorage 写满 / 隐私模式：静默降级为内存态，不影响页面使用
    }
  },
  { deep: true }
)

/** 生成前端演示编号（时间 + 自增序号，避免随机数造成重复） */
function makeNo(prefix, list) {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  return `${prefix}${stamp}${String(list.length + 1).padStart(3, '0')}`
}

/** 当前时间字符串 */
function nowText() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
}

/**
 * 取当前用户的某类记录（行级过滤）
 * @param {string} key 记录类型（appeals/materials/applications/messages）
 * @param {Object} user 当前登录学生
 * @returns {Array} 本人记录
 */
export function getMyRecords(key, user) {
  if (!user || !user.studentNo) return []
  return asArray(state.value[key]).filter(
    (r) => r && r.studentNo === user.studentNo && r.owner === user.owner
  )
}

/**
 * 追加一条记录（内部统一补齐 owner/studentNo/提交时间）
 * @param {string} key 记录类型
 * @param {Object} user 当前登录学生
 * @param {Object} payload 业务字段
 * @returns {Object} 新记录
 */
function appendRecord(key, user, payload) {
  const record = {
    ...payload,
    owner: user.owner,
    studentNo: user.studentNo,
    submitTime: payload.submitTime || nowText()
  }
  state.value[key] = [record, ...state.value[key]]
  return record
}

/**
 * 追加一条消息（审核反馈 / 申请批复 / 公告通知）
 * @param {Object} user 当前登录学生
 * @param {Object} payload 消息字段
 */
export function addMyMessage(user, payload) {
  appendRecord('messages', user, {
    id: `MSG-${makeNo('', asArray(state.value.messages))}`,
    category: 'notice',
    read: false,
    ...payload
  })
}

/**
 * 提交成绩申诉：状态固定「待处理」
 * @param {Object} user 当前登录学生
 * @param {Object} payload {course, score, reason}
 * @returns {Object} 新申诉记录
 */
export function submitAppeal(user, payload) {
  const no = makeNo('SS', asArray(state.value.appeals))
  const record = appendRecord('appeals', user, {
    no,
    ...payload,
    status: '待处理',
    time: nowText()
  })
  addMyMessage(user, {
    category: 'feedback',
    title: '成绩申诉已提交',
    content: `您对【${payload.course}】的成绩申诉已提交，状态：待处理。`,
    time: record.submitTime
  })
  return record
}

/**
 * 撤回成绩申诉：仅待处理状态允许撤回，撤回后从列表移除并写入消息
 * @param {Object} user 当前登录学生
 * @param {Object} appeal 待撤回的申诉记录
 * @returns {boolean} 是否撤回成功
 */
export function withdrawAppeal(user, appeal) {
  if (!user || !appeal || appeal.status !== '待处理') return false
  const exists = state.value.appeals.some(
    (a) => a.no === appeal.no && a.studentNo === user.studentNo && a.owner === user.owner
  )
  if (!exists) return false
  state.value.appeals = state.value.appeals.filter((a) => a.no !== appeal.no)
  addMyMessage(user, {
    category: 'feedback',
    title: '成绩申诉已撤回',
    content: `您对【${appeal.course}】的成绩申诉已撤回。`,
    time: nowText()
  })
  return true
}

/**
 * 提交补充材料：不改动已归档档案，状态固定「待审核」
 * @param {Object} user 当前登录学生
 * @param {Object} payload {type, name, fileName, note}
 * @returns {Object} 新材料记录
 */
export function submitMaterial(user, payload) {
  const no = makeNo('CL', asArray(state.value.materials))
  const record = appendRecord('materials', user, {
    no,
    ...payload,
    status: '待审核',
    time: nowText()
  })
  addMyMessage(user, {
    category: 'feedback',
    title: '补充材料已提交',
    content: `补充材料【${payload.name}】已提交审核，状态：待审核。`,
    time: record.submitTime
  })
  return record
}

/* ==================== 新增：材料草稿与批量上传 ==================== */

/**
 * 保存材料草稿（可后续继续编辑、提交）
 * @param {Object} user 当前登录学生
 * @param {Object} payload {draftId?, type, name, fileName, note, previewUrl}
 * @returns {Object} 草稿记录
 */
export function saveDraft(user, payload) {
  const id = payload.draftId || `CG${makeNo('', asArray(state.value.drafts))}`
  const record = {
    ...payload,
    draftId: id,
    owner: user.owner,
    studentNo: user.studentNo,
    time: nowText()
  }
  const exists = state.value.drafts.some(
    (d) => d.draftId === id && d.studentNo === user.studentNo
  )
  state.value.drafts = exists
    ? state.value.drafts.map((d) => (d.draftId === id ? record : d))
    : [record, ...state.value.drafts]
  return record
}

/**
 * 删除草稿
 * @param {Object} user 当前登录学生
 * @param {string} draftId 草稿编号
 * @returns {boolean} 是否删除成功
 */
export function deleteDraft(user, draftId) {
  const before = state.value.drafts.length
  state.value.drafts = state.value.drafts.filter(
    (d) => !(d.draftId === draftId && d.studentNo === user.studentNo)
  )
  return state.value.drafts.length < before
}

/**
 * 将草稿提交为正式材料（状态待审核），提交成功后移除草稿
 * @param {Object} user 当前登录学生
 * @param {Object} draft 草稿记录
 * @returns {Object} 新提交的材料记录
 */
export function submitDraft(user, draft) {
  const { draftId, time, owner, studentNo, ...payload } = draft
  const record = submitMaterial(user, payload)
  deleteDraft(user, draftId)
  return record
}

/**
 * 批量提交补充材料（每个文件生成一条待审核记录）
 * @param {Object} user 当前登录学生
 * @param {Object} payload {type, note, files:[{name, previewUrl}]}
 * @returns {Array} 新提交的材料记录
 */
export function submitMaterialsBatch(user, payload) {
  const files = Array.isArray(payload.files) ? payload.files : []
  return files.map((file) =>
    submitMaterial(user, {
      type: payload.type,
      name: file.name,
      fileName: file.name,
      note: payload.note || '批量上传',
      previewUrl: file.previewUrl || ''
    })
  )
}

/**
 * 提交档案申请：状态固定「待审核」，备注默认提示
 * @param {Object} user 当前登录学生
 * @param {Object} payload {type, archiveName, reason}
 * @returns {Object} 新申请记录
 */
export function submitApplication(user, payload) {
  const no = makeNo('SQ', asArray(state.value.applications))
  const record = appendRecord('applications', user, {
    no,
    ...payload,
    status: '待审核',
    remark: '已提交，等待管理员审核',
    time: nowText()
  })
  addMyMessage(user, {
    category: 'approval',
    title: '档案申请已提交',
    content: `【${payload.type}】申请已提交，当前状态：待审核。`,
    time: record.submitTime
  })
  return record
}

/**
 * 撤回申请：仅在待审核（教师未审核）时允许
 * @param {Object} user 当前登录学生
 * @param {Object} application 申请记录
 * @returns {boolean} 是否撤回成功
 */
export function withdrawApplication(user, application) {
  if (!user || !application || application.status !== '待审核') return false
  const exists = state.value.applications.some(
    (a) => a.no === application.no && a.studentNo === user.studentNo && a.owner === user.owner
  )
  if (!exists) return false
  state.value.applications = state.value.applications.filter((a) => a.no !== application.no)
  addMyMessage(user, {
    category: 'approval',
    title: '档案申请已撤回',
    content: `【${application.type}】申请已撤回，教师尚未审核。`,
    time: nowText()
  })
  return true
}
