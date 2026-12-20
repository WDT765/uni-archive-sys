/**
 * teacherWorkspace.js — 教师端业务数据层（纯前端 mock，不改后端）
 *
 * 权限边界设计：
 *  - 所有 getXxx 函数都先按 teacher.taughtClasses 过滤，只返回任教班级数据
 *  - 教师本人身份从 localStorage['currentTeacher'] 读取，姓名/工号/院系直接透传
 *  - 学生身份字段统一使用 className + owner + studentNo 三元组
 *  - 审批操作写入 localStorage，刷新后状态不变；学生端状态联动由各自页面 mock 实现
 *
 * 数据结构约定：
 *  - 扩展学生名单：计科2201班 7 人 + 计科2403班 5 人（含 archiveData 原有的王浩轩、姜磊）
 *  - 每条业务记录都带 className / owner / studentNo，便于行级过滤
 */
import { ref, watch } from 'vue'
import { readCurrentTeacher, CURRENT_TEACHER_STORAGE_KEY } from '../mock/teachers'

/** localStorage key */
const STORAGE_KEY = 'teacherWorkspace'
/** 学生端 localStorage key（用于审批状态同步） */
const STUDENT_STORAGE_KEY = 'studentWorkspace'

/** 空数组兜底 */
const asArray = (v) => (Array.isArray(v) ? v : [])

/** 当前时间字符串 */
const nowText = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/**
 * 扩展任教班级学生名单（含 archiveData 原有的 2 名学生，共 12 人）
 *  - 计科2201班 7 人（王浩轩 + 虚构 6 人）
 *  - 计科2403班 5 人（姜磊 + 虚构 4 人）
 *  - 虚构学生的学号格式与 archiveData 保持一致
 */
const EXTENDED_STUDENTS = [
  // ======== 计科2201班（2022级，2022xxxxxx 学号） ========
  { className: '计科2201班', owner: '王浩轩', studentNo: '2022010001', gender: '男', department: '计算机学院', major: '计算机科学与技术', grade: '大二' },
  { className: '计科2201班', owner: '林晓彤', studentNo: '2022010040', gender: '女', department: '计算机学院', major: '计算机科学与技术', grade: '大二' },
  { className: '计科2201班', owner: '张子轩', studentNo: '2022010055', gender: '男', department: '计算机学院', major: '计算机科学与技术', grade: '大二' },
  { className: '计科2201班', owner: '陈思琪', studentNo: '2022010070', gender: '女', department: '计算机学院', major: '计算机科学与技术', grade: '大二' },
  { className: '计科2201班', owner: '刘子豪', studentNo: '2022010085', gender: '男', department: '计算机学院', major: '计算机科学与技术', grade: '大二' },
  { className: '计科2201班', owner: '赵雅涵', studentNo: '2022010096', gender: '女', department: '计算机学院', major: '计算机科学与技术', grade: '大二' },
  { className: '计科2201班', owner: '周凯', studentNo: '2022010108', gender: '男', department: '计算机学院', major: '计算机科学与技术', grade: '大二' },
  // ======== 计科2403班（2024级，2024xxxxxx 学号） ========
  { className: '计科2403班', owner: '姜磊', studentNo: '2024310031', gender: '男', department: '计算机学院', major: '计算机科学与技术', grade: '大一' },
  { className: '计科2403班', owner: '孙悦', studentNo: '2024310048', gender: '女', department: '计算机学院', major: '计算机科学与技术', grade: '大一' },
  { className: '计科2403班', owner: '吴俊熙', studentNo: '2024310062', gender: '男', department: '计算机学院', major: '计算机科学与技术', grade: '大一' },
  { className: '计科2403班', owner: '郑欣怡', studentNo: '2024310075', gender: '女', department: '计算机学院', major: '计算机科学与技术', grade: '大一' },
  { className: '计科2403班', owner: '黄思远', studentNo: '2024310089', gender: '男', department: '计算机学院', major: '计算机科学与技术', grade: '大一' }
]

/** ======== 成绩 mock：覆盖扩展名单，每人 4~6 门课 ======== */
const buildInitialScores = () => {
  const randScore = () => Math.floor(72 + Math.random() * 28)
  const courses2201 = [
    { semester: '2025-2026 学年第一学期', course: '高等数学', credit: 4 },
    { semester: '2025-2026 学年第一学期', course: '数据结构', credit: 4 },
    { semester: '2025-2026 学年第一学期', course: '计算机组成原理', credit: 3 },
    { semester: '2025-2026 学年第二学期', course: '操作系统', credit: 4 },
    { semester: '2025-2026 学年第二学期', course: '软件工程', credit: 3 },
    { semester: '2025-2026 学年第二学期', course: '大学英语', credit: 2 }
  ]
  const courses2403 = [
    { semester: '2025-2026 学年第一学期', course: '高等数学(上)', credit: 4 },
    { semester: '2025-2026 学年第一学期', course: 'C语言程序设计', credit: 4 },
    { semester: '2025-2026 学年第一学期', course: '计算机导论', credit: 2 },
    { semester: '2025-2026 学年第一学期', course: '大学英语', credit: 2 }
  ]
  const out = []
  EXTENDED_STUDENTS.forEach((stu) => {
    const courses = stu.className === '计科2201班' ? courses2201 : courses2403
    courses.forEach((c, idx) => {
      out.push({
        no: `TC-${stu.studentNo}-${idx + 1}`,
        className: stu.className,
        owner: stu.owner,
        studentNo: stu.studentNo,
        semester: c.semester,
        course: c.course,
        credit: c.credit,
        score: randScore(),
        gradedBy: '李建国',
        gradedTime: '2026-11-10 15:30:00'
      })
    })
  })
  return out
}

/** ======== 成绩申诉 mock ======== */
const buildInitialAppeals = () => [
  { no: 'SS20261105001', className: '计科2201班', owner: '王浩轩', studentNo: '2022010001', course: '数据结构', score: 78, reason: '期末卷面分数疑似漏加，申请核对', status: '待处理', teacherRemark: '', submitTime: '2026-11-05 10:20:00' },
  { no: 'SS20261104002', className: '计科2201班', owner: '陈思琪', studentNo: '2022010070', course: '高等数学', score: 82, reason: '平时作业评分与课堂记录不一致，申请复核', status: '待处理', teacherRemark: '', submitTime: '2026-11-04 14:15:00' },
  { no: 'SS20261103003', className: '计科2403班', owner: '姜磊', studentNo: '2024310031', course: 'C语言程序设计', score: 75, reason: '编程题第2题答案正确但未得分，请复核', status: '待处理', teacherRemark: '', submitTime: '2026-11-03 09:40:00' },
  { no: 'SS20261028001', className: '计科2201班', owner: '林晓彤', studentNo: '2022010040', course: '计算机组成原理', score: 88, reason: '申请重新核定平时表现分', status: '已回复', teacherRemark: '已复核卷面与平时成绩，总分无误，请查收明细。', submitTime: '2026-10-28 14:05:00' },
  { no: 'SS20261012001', className: '计科2403班', owner: '孙悦', studentNo: '2024310048', course: '计算机导论', score: 80, reason: '期中考试成绩显示异常', status: '驳回', teacherRemark: '成绩经教务处核对无误，材料不足，不予调整。', submitTime: '2026-10-12 09:40:00' }
]

/** ======== 材料 mock（竞赛/实践/志愿/实习） ======== */
const buildInitialMaterials = () => [
  { no: 'CL20261102001', className: '计科2201班', owner: '张子轩', studentNo: '2022010055', type: '竞赛证书', name: '蓝桥杯程序设计竞赛省赛一等奖', fileName: 'lanqiao.pdf', note: '2026年蓝桥杯省赛证书', status: '待审核', rejectReason: '', submitTime: '2026-11-02 15:20:00', previewUrl: '/static/archive/sample3.jpg' },
  { no: 'CL20261101002', className: '计科2403班', owner: '吴俊熙', studentNo: '2024310062', type: '竞赛证书', name: '全国大学生数学建模竞赛省二等奖', fileName: 'mcm.pdf', note: '数学建模竞赛获奖证明', status: '待审核', rejectReason: '', submitTime: '2026-11-01 11:30:00', previewUrl: '/static/archive/sample2.jpg' },
  { no: 'CL20261028003', className: '计科2201班', owner: '刘子豪', studentNo: '2022010085', type: '实践报告', name: '暑期企业实训报告', fileName: 'internship-report.pdf', note: '某互联网公司后端开发实训', status: '待审核', rejectReason: '', submitTime: '2026-10-28 16:00:00', previewUrl: '/static/archive/sample4.jpg' },
  { no: 'CL20261025001', className: '计科2201班', owner: '王浩轩', studentNo: '2022010001', type: '实习证明', name: '教育实习单位鉴定表', fileName: 'internship.pdf', note: '实习单位盖章证明', status: '通过', rejectReason: '', submitTime: '2026-10-25 10:05:00', previewUrl: '/static/archive/sample1.jpg' },
  { no: 'CL20261018001', className: '计科2403班', owner: '郑欣怡', studentNo: '2024310075', type: '志愿证明', name: '社区志愿服务证明', fileName: 'volunteer.docx', note: '累计服务 60 小时', status: '通过', rejectReason: '', submitTime: '2026-10-18 14:20:00', previewUrl: '/static/archive/sample5.jpg' },
  { no: 'CL20261012001', className: '计科2201班', owner: '陈思琪', studentNo: '2022010070', type: '志愿证明', name: '校图书馆志愿服务', fileName: 'lib-volunteer.pdf', note: '累计服务 30 小时', status: '驳回', rejectReason: '证明材料缺少服务单位盖章，请补充后重新提交', submitTime: '2026-10-12 09:15:00', previewUrl: '/static/archive/sample3.jpg' }
]

/** ======== 档案借阅申请 mock ======== */
const buildInitialBorrows = () => [
  { no: 'BOR20261106001', className: '计科2201班', owner: '王浩轩', studentNo: '2022010001', archiveName: '王浩轩-奖惩档案', reason: '评优材料复核需要借阅', status: '待审批', remark: '', submitTime: '2026-11-06 11:30:00', expectedReturnTime: '2026-11-20' },
  { no: 'BOR20261105002', className: '计科2403班', owner: '孙悦', studentNo: '2024310048', archiveName: '孙悦-学籍档案', reason: '办理助学金手续需要借阅', status: '待审批', remark: '', submitTime: '2026-11-05 09:45:00', expectedReturnTime: '2026-11-12' },
  { no: 'BOR20261028001', className: '计科2201班', owner: '林晓彤', studentNo: '2022010040', archiveName: '林晓彤-成绩档案', reason: '申请导出成绩单用于升学材料', status: '通过', remark: '审核通过，请到馆办理借阅手续', submitTime: '2026-10-28 10:40:00', expectedReturnTime: '2026-11-15' },
  { no: 'BOR20261015001', className: '计科2201班', owner: '刘子豪', studentNo: '2022010085', archiveName: '刘子豪-党团档案', reason: '评优材料复核需要借阅', status: '驳回', remark: '档案涉密，不能外借，请在馆内查阅', submitTime: '2026-10-15 15:20:00', expectedReturnTime: '2026-10-28' },
  { no: 'BOR20261008001', className: '计科2403班', owner: '姜磊', studentNo: '2024310031', archiveName: '姜磊-体检档案', reason: '转学手续需要借阅', status: '已归还', remark: '已按时归还，档案状态正常', submitTime: '2026-10-08 14:10:00', expectedReturnTime: '2026-10-20' }
]

/** ======== 档案查阅/导出/证明等申请 mock（不含借阅，借阅走 borrows） ======== */
const buildInitialApplications = () => [
  // 计科2201班
  { no: 'SQ20261105001', className: '计科2201班', owner: '王浩轩', studentNo: '2022010001', type: '档案查阅', archiveName: '王浩轩-奖惩档案', reason: '评优材料复核需要现场查阅奖惩记录', status: '待审核', remark: '', submitTime: '2026-11-05 10:15:00', attachments: [{ name: '评优说明.pdf', previewUrl: '/static/archive/sample1.jpg' }] },
  { no: 'SQ20261104001', className: '计科2201班', owner: '陈思琪', studentNo: '2022010070', type: '在校证明', archiveName: '', reason: '申请办理实习单位要求的在校证明', status: '待审核', remark: '', submitTime: '2026-11-04 14:00:00', attachments: [] },
  { no: 'SQ20261102001', className: '计科2201班', owner: '林晓彤', studentNo: '2022010040', type: '档案导出', archiveName: '林晓彤-成绩档案', reason: '申请导出成绩单用于研究生推免材料', status: '待审核', remark: '', submitTime: '2026-11-02 09:30:00', attachments: [{ name: '接收单位说明.jpg', previewUrl: '/static/archive/sample2.jpg' }] },
  { no: 'SQ20261020001', className: '计科2201班', owner: '张子轩', studentNo: '2022010055', type: '档案查阅', archiveName: '张子轩-成绩档案', reason: '核对本学期成绩是否录入正确', status: '通过', remark: '已批准，请于本周三下午到档案馆现场查阅', submitTime: '2026-10-20 15:45:00', attachments: [], reviewedTime: '2026-10-21 09:20:00' },
  { no: 'SQ20261010001', className: '计科2201班', owner: '刘子豪', studentNo: '2022010085', type: '档案导出', archiveName: '刘子豪-学籍档案', reason: '转学手续需要导出学籍证明', status: '驳回', remark: '转学需要先由教务处出具接收函，请补充后重新申请', submitTime: '2026-10-10 11:20:00', attachments: [], reviewedTime: '2026-10-11 10:05:00' },
  // 计科2403班
  { no: 'SQ20261106001', className: '计科2403班', owner: '姜磊', studentNo: '2024310031', type: '在校证明', archiveName: '', reason: '申请办理助学贷款所需在校证明', status: '待审核', remark: '', submitTime: '2026-11-06 08:50:00', attachments: [] },
  { no: 'SQ20261103001', className: '计科2403班', owner: '郑欣怡', studentNo: '2024310075', type: '档案查阅', archiveName: '郑欣怡-体检档案', reason: '体育免考办理需要查阅体检记录', status: '待审核', remark: '', submitTime: '2026-11-03 16:10:00', attachments: [{ name: '医院诊断证明.jpg', previewUrl: '/static/archive/sample3.jpg' }] },
  { no: 'SQ20261015001', className: '计科2403班', owner: '孙悦', studentNo: '2024310048', type: '档案导出', archiveName: '孙悦-学籍档案', reason: '办理助学金手续需要导出学籍信息', status: '通过', remark: '已批准，请在系统自行下载', submitTime: '2026-10-15 10:00:00', attachments: [], reviewedTime: '2026-10-16 09:00:00' }
]

/** ======== 荣誉申报 mock ======== */
const buildInitialHonors = () => [
  { no: 'RY20261105001', className: '计科2201班', owner: '王浩轩', studentNo: '2022010001', type: '学科竞赛', title: '蓝桥杯全国软件和信息技术专业人才大赛 · 省级一等奖', org: '蓝桥杯大赛组委会', awardTime: '2026-05', reason: '申请评优材料补充，佐证学科竞赛成绩', status: '待审核', remark: '', submitTime: '2026-11-05 10:25:00', attachments: [{ name: '蓝桥杯省级一等奖证书.pdf', previewUrl: '/static/archive/sample1.jpg' }, { name: '获奖公示截图.jpg', previewUrl: '/static/archive/sample2.jpg' }] },
  { no: 'RY20261103001', className: '计科2201班', owner: '陈思琪', studentNo: '2022010070', type: '奖学金', title: '国家励志奖学金（2025-2026学年）', org: '教育部', awardTime: '2026-09', reason: '奖学金档案归档补充', status: '待审核', remark: '', submitTime: '2026-11-03 16:40:00', attachments: [{ name: '国家励志奖学金证书.jpg', previewUrl: '/static/archive/sample3.jpg' }] },
  { no: 'RY20261102001', className: '计科2201班', owner: '林晓彤', studentNo: '2022010040', type: '荣誉称号', title: '校级优秀学生干部', org: '学校党委学生工作部', awardTime: '2026-09', reason: '综合测评加分项补充', status: '待审核', remark: '', submitTime: '2026-11-02 14:15:00', attachments: [{ name: '优秀学生干部证书.pdf', previewUrl: '/static/archive/sample1.jpg' }] },
  { no: 'RY20261028001', className: '计科2201班', owner: '张子轩', studentNo: '2022010055', type: '学科竞赛', title: 'ACM-ICPC 亚洲区域赛 · 铜奖', org: 'ACM-ICPC 组委会', awardTime: '2025-11', reason: '', status: '通过', remark: '证书真实有效，已归入奖惩档案', submitTime: '2026-10-28 09:30:00', attachments: [{ name: 'ICPC铜奖证书.pdf', previewUrl: '/static/archive/sample2.jpg' }], reviewedTime: '2026-10-29 11:00:00' },
  { no: 'RY20261018001', className: '计科2201班', owner: '刘子豪', studentNo: '2022010085', type: '文体活动', title: '校运动会男子800米第三名', org: '校体育运动委员会', awardTime: '2026-04', reason: '', status: '驳回', remark: '证书颁发单位公章不清晰，请重新上传清晰版本', submitTime: '2026-10-18 13:50:00', attachments: [{ name: '运动会证书.jpg', previewUrl: '/static/archive/sample3.jpg' }], reviewedTime: '2026-10-19 09:15:00' },
  // 计科2403班
  { no: 'RY20261106001', className: '计科2403班', owner: '姜磊', studentNo: '2024310031', type: '学科竞赛', title: '新生程序设计大赛一等奖', org: '学校计算机学院', awardTime: '2026-10', reason: '大一新生程序设计竞赛获奖归档', status: '待审核', remark: '', submitTime: '2026-11-06 11:00:00', attachments: [{ name: '新生赛获奖证书.jpg', previewUrl: '/static/archive/sample1.jpg' }] },
  { no: 'RY20261104001', className: '计科2403班', owner: '郑欣怡', studentNo: '2024310075', type: '奖学金', title: '校级一等奖学金（2025-2026学年第二学期）', org: '学校教务处', awardTime: '2026-07', reason: '', status: '待审核', remark: '', submitTime: '2026-11-04 08:40:00', attachments: [{ name: '一等奖学金证书.pdf', previewUrl: '/static/archive/sample2.jpg' }] },
  { no: 'RY20261025001', className: '计科2403班', owner: '孙悦', studentNo: '2024310048', type: '荣誉称号', title: '优秀共青团员', org: '共青团学校委员会', awardTime: '2026-05', reason: '', status: '通过', remark: '已审核通过', submitTime: '2026-10-25 15:20:00', attachments: [{ name: '优秀团员证书.jpg', previewUrl: '/static/archive/sample3.jpg' }], reviewedTime: '2026-10-26 10:30:00' }
]

/** ======== 实践实习 mock ======== */
const buildInitialPractices = () => [
  // 计科2201班
  { no: 'SJ20261105001', className: '计科2201班', owner: '王浩轩', studentNo: '2022010001', type: '企业实习', title: '字节跳动 · 后端开发实习生', company: '北京字节跳动科技有限公司', duration: '2026-07-01 ~ 2026-08-25', hours: 440, reason: '暑期实习认定学分材料', status: '待审核', remark: '', submitTime: '2026-11-05 10:30:00', attachments: [{ name: '实习证明.pdf', previewUrl: '/static/archive/sample1.jpg' }, { name: '实习鉴定表.pdf', previewUrl: '/static/archive/sample2.jpg' }] },
  { no: 'SJ20261102001', className: '计科2201班', owner: '陈思琪', studentNo: '2022010070', type: '社会实践', title: '乡村振兴数据调研实践团', company: '暑假社会实践团', duration: '2026-07-15 ~ 2026-08-05', hours: 160, reason: '思政课社会实践学分认定', status: '待审核', remark: '', submitTime: '2026-11-02 09:50:00', attachments: [{ name: '实践证明材料.jpg', previewUrl: '/static/archive/sample3.jpg' }] },
  { no: 'SJ20261101001', className: '计科2201班', owner: '林晓彤', studentNo: '2022010040', type: '志愿服务', title: '校图书馆志愿整理活动', company: '学校图书馆', duration: '2026-03-20 ~ 2026-06-10', hours: 60, reason: '志愿服务时长认定', status: '待审核', remark: '', submitTime: '2026-11-01 16:25:00', attachments: [{ name: '图书馆志愿证明.pdf', previewUrl: '/static/archive/sample1.jpg' }] },
  { no: 'SJ20261020001', className: '计科2201班', owner: '张子轩', studentNo: '2022010055', type: '企业实习', title: '腾讯 · 游戏开发方向实习', company: '深圳市腾讯计算机系统有限公司', duration: '2026-06-15 ~ 2026-08-31', hours: 520, reason: '', status: '通过', remark: '实习单位及岗位真实，学时充足', submitTime: '2026-10-20 11:15:00', attachments: [{ name: '腾讯实习证明.pdf', previewUrl: '/static/archive/sample2.jpg' }], reviewedTime: '2026-10-21 14:00:00' },
  { no: 'SJ20261012001', className: '计科2201班', owner: '刘子豪', studentNo: '2022010085', type: '志愿服务', title: '校运会志愿者', company: '校体育运动委员会', duration: '2026-04-18 ~ 2026-04-20', hours: 24, reason: '', status: '驳回', remark: '志愿时长不足 40 小时，未达到认定标准', submitTime: '2026-10-12 14:40:00', attachments: [{ name: '志愿证明.jpg', previewUrl: '/static/archive/sample3.jpg' }], reviewedTime: '2026-10-13 09:30:00' },
  // 计科2403班
  { no: 'SJ20261106001', className: '计科2403班', owner: '姜磊', studentNo: '2024310031', type: '企业实习', title: '美团 · 前端开发实习生', company: '北京美团网技术有限公司', duration: '2026-07-05 ~ 2026-08-28', hours: 430, reason: '', status: '待审核', remark: '', submitTime: '2026-11-06 10:55:00', attachments: [{ name: '美团实习证明.pdf', previewUrl: '/static/archive/sample1.jpg' }] },
  { no: 'SJ20261103001', className: '计科2403班', owner: '郑欣怡', studentNo: '2024310075', type: '志愿服务', title: '社区防疫志愿服务', company: 'XX街道社区居委会', duration: '2026-01-15 ~ 2026-02-20', hours: 180, reason: '大一新生志愿服务时长补充', status: '待审核', remark: '', submitTime: '2026-11-03 11:20:00', attachments: [{ name: '社区证明.jpg', previewUrl: '/static/archive/sample2.jpg' }] },
  { no: 'SJ20261015001', className: '计科2403班', owner: '孙悦', studentNo: '2024310048', type: '社会实践', title: '"三下乡"支教实践活动', company: '暑期社会实践团', duration: '2026-07-20 ~ 2026-08-10', hours: 120, reason: '', status: '通过', remark: '实践报告和照片材料齐全，学时认定通过', submitTime: '2026-10-15 09:10:00', attachments: [{ name: '支教证明.pdf', previewUrl: '/static/archive/sample3.jpg' }], reviewedTime: '2026-10-16 10:00:00' }
]

/** ======== 教师端消息 mock ======== */
const buildInitialMessages = () => [
  { id: 'TM-001', category: 'appeal', title: '王浩轩提交成绩申诉', content: '数据结构课程成绩 78 分有疑问，请尽快处理。', time: '2026-11-05 10:25:00', read: false, className: '计科2201班' },
  { id: 'TM-002', category: 'material', title: '张子轩提交蓝桥杯证书', content: '计科2201班张子轩提交竞赛证书待审核。', time: '2026-11-02 15:25:00', read: false, className: '计科2201班' },
  { id: 'TM-003', category: 'borrow', title: '王浩轩申请借阅奖惩档案', content: '评优材料复核需要借阅，请审批。', time: '2026-11-06 11:35:00', read: false, className: '计科2201班' },
  { id: 'TM-004', category: 'notice', title: '期中成绩录入截止提醒', content: '期中成绩录入截止时间：2026-11-15，请及时完成。', time: '2026-11-01 08:30:00', read: true, className: '' },
  { id: 'TM-005', category: 'appeal', title: '孙悦申诉已驳回', content: '经核查，计算机导论成绩无误，申诉驳回。', time: '2026-10-12 10:00:00', read: true, className: '计科2403班' }
]

/** ======== localStorage 加载（持久化审批状态变更） ======== */
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const saved = raw ? JSON.parse(raw) : null
    if (!saved) {
      return {
        appeals: buildInitialAppeals(),
        materials: buildInitialMaterials(),
        borrows: buildInitialBorrows(),
        applications: buildInitialApplications(),
        honors: buildInitialHonors(),
        practices: buildInitialPractices(),
        messages: buildInitialMessages()
      }
    }
    return {
      appeals: asArray(saved.appeals).length ? asArray(saved.appeals) : buildInitialAppeals(),
      materials: asArray(saved.materials).length ? asArray(saved.materials) : buildInitialMaterials(),
      borrows: asArray(saved.borrows).length ? asArray(saved.borrows) : buildInitialBorrows(),
      applications: asArray(saved.applications).length ? asArray(saved.applications) : buildInitialApplications(),
      honors: asArray(saved.honors).length ? asArray(saved.honors) : buildInitialHonors(),
      practices: asArray(saved.practices).length ? asArray(saved.practices) : buildInitialPractices(),
      messages: asArray(saved.messages).length ? asArray(saved.messages) : buildInitialMessages()
    }
  } catch (error) {
    return {
      appeals: buildInitialAppeals(),
      materials: buildInitialMaterials(),
      borrows: buildInitialBorrows(),
      applications: buildInitialApplications(),
      honors: buildInitialHonors(),
      practices: buildInitialPractices(),
      messages: buildInitialMessages()
    }
  }
}

/** 模块级响应式状态（单例，跨页面共享） */
const state = ref(loadState())

/** 状态变化即持久化 */
watch(
  state,
  (value) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
    } catch (error) {
      // localStorage 写满 / 隐私模式：静默降级为内存态
    }
  },
  { deep: true }
)

/**
 * 判断某条记录是否属于当前教师任教班级
 * @param {Object} record 待判断记录（含 className）
 * @param {Object} teacher 当前登录教师
 * @returns {boolean} 是否可访问
 */
function isTaughtRecord(record, teacher) {
  if (!record || !teacher) return false
  if (!Array.isArray(teacher.taughtClasses) || !record.className) return false
  return teacher.taughtClasses.includes(record.className)
}

/* ==================== 导出：只读查询接口 ==================== */

/**
 * 教师身份源（re-export teachers.js 的 readCurrentTeacher，避免重复声明）
 */
export { readCurrentTeacher } from '../mock/teachers'

/**
 * 获取任教班级的扩展学生名单
 * - 仅返回 className ∈ teacher.taughtClasses 的学生
 * @param {Object} teacher 当前登录教师
 * @returns {Array} 任教班级学生列表
 */
export function getTaughtStudents(teacher) {
  if (!teacher || !Array.isArray(teacher.taughtClasses)) return []
  const classSet = new Set(teacher.taughtClasses)
  return EXTENDED_STUDENTS.filter((s) => classSet.has(s.className))
}

/**
 * 获取任教班级所有学生的成绩记录
 * - 按 className + owner + studentNo 行级隔离
 * @param {Object} teacher 当前登录教师
 * @returns {Array} 成绩列表
 */
export function getTaughtScores(teacher) {
  if (!teacher || !Array.isArray(teacher.taughtClasses)) return []
  const classSet = new Set(teacher.taughtClasses)
  return buildInitialScores().filter((s) => classSet.has(s.className))
}

/**
 * 获取任教班级的成绩申诉记录
 * @param {Object} teacher 当前登录教师
 * @returns {Array} 申诉列表（响应式状态）
 */
export function getTaughtAppeals(teacher) {
  return asArray(state.value.appeals).filter((a) => isTaughtRecord(a, teacher))
}

/**
 * 获取任教班级的材料提交记录
 * @param {Object} teacher 当前登录教师
 * @returns {Array} 材料列表（响应式状态）
 */
export function getTaughtMaterials(teacher) {
  return asArray(state.value.materials).filter((m) => isTaughtRecord(m, teacher))
}

/**
 * 获取任教班级的档案借阅申请
 * @param {Object} teacher 当前登录教师
 * @returns {Array} 借阅列表（响应式状态）
 */
export function getTaughtBorrows(teacher) {
  return asArray(state.value.borrows).filter((b) => isTaughtRecord(b, teacher))
}

/**
 * 获取任教班级的档案查阅/导出/在校证明等申请记录
 * @param {Object} teacher 当前登录教师
 * @returns {Array} 申请列表（响应式状态）
 */
export function getTaughtApplications(teacher) {
  return asArray(state.value.applications).filter((a) => isTaughtRecord(a, teacher))
}

/**
 * 获取任教班级的荣誉申报记录
 */
export function getTaughtHonors(teacher) {
  return asArray(state.value.honors).filter((h) => isTaughtRecord(h, teacher))
}

/**
 * 获取任教班级的实践实习/志愿服务记录
 */
export function getTaughtPractices(teacher) {
  return asArray(state.value.practices).filter((p) => isTaughtRecord(p, teacher))
}

/**
 * 获取教师端相关消息
 * - 有 className 字段的消息仅返回任教班级；无 className 的系统通知全部可见
 * @param {Object} teacher 当前登录教师
 * @returns {Array} 消息列表（响应式状态）
 */
export function getTaughtMessages(teacher) {
  const all = asArray(state.value.messages)
  if (!teacher || !Array.isArray(teacher.taughtClasses)) return all
  const classSet = new Set(teacher.taughtClasses)
  return all.filter(
    (m) => !m.className || m.className === '' || classSet.has(m.className)
  )
}

/* ==================== 导出：审批操作接口 ==================== */

/**
 * 审批成绩申诉（通过 / 驳回）
 * - 仅待处理状态可审批；审批后 status 更新为已回复 或 驳回
 * @param {Object} appeal 申诉记录（含 no）
 * @param {'approve' | 'reject'} action 审批动作
 * @param {string} remark 教师批复备注
 * @returns {boolean} 是否审批成功
 */
export function reviewAppeal(appeal, action, remark) {
  if (!appeal || appeal.status !== '待处理') return false
  const targetNo = appeal.no
  state.value.appeals = state.value.appeals.map((a) => {
    if (a.no !== targetNo) return a
    return {
      ...a,
      status: action === 'approve' ? '已回复' : '驳回',
      teacherRemark: remark || (action === 'approve' ? '经复核，成绩无误。' : '材料不足，不予调整。'),
      reviewedTime: nowText()
    }
  })
  return true
}

/**
 * 审核补充材料（通过 / 驳回）
 * @param {Object} material 材料记录（含 no）
 * @param {'approve' | 'reject'} action 审批动作
 * @param {string} rejectReason 驳回原因（通过时可为空）
 * @returns {boolean} 是否审核成功
 */
export function reviewMaterial(material, action, rejectReason) {
  if (!material || material.status !== '待审核') return false
  const targetNo = material.no
  const nextStatus = action === 'approve' ? '通过' : '驳回'
  const nextRejectReason = action === 'approve' ? '' : rejectReason || '材料不符合要求'
  const now = nowText()

  // 1) 更新教师端自己的响应式状态
  state.value.materials = state.value.materials.map((m) => {
    if (m.no !== targetNo) return m
    return { ...m, status: nextStatus, rejectReason: nextRejectReason, reviewedTime: now }
  })

  // 2) 同步写入学生端 localStorage，让学生端材料提交页面能实时看到审批结果
  //    匹配条件：studentNo + name（学生端每条材料都有这两个字段）
  try {
    const raw = localStorage.getItem(STUDENT_STORAGE_KEY)
    if (raw) {
      const studentState = JSON.parse(raw)
      if (Array.isArray(studentState.materials)) {
        studentState.materials = studentState.materials.map((sm) => {
          if (
            sm.studentNo !== material.studentNo ||
            (sm.name || sm.title || '') !== material.name
          ) return sm
          return {
            ...sm,
            status: nextStatus,
            rejectReason: nextRejectReason,
            reviewedTime: now
          }
        })
        localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(studentState))
      }
    }
  } catch (error) {
    // 学生端尚未登录或 localStorage 异常：静默降级，不影响教师端审批
  }

  return true
}

/**
 * 审批档案借阅申请（通过 / 驳回）
 * - 待审批 → 通过/驳回；借阅已归还状态也可标记
 * @param {Object} borrow 借阅申请（含 no）
 * @param {'approve' | 'reject' | 'returned'} action 审批动作
 * @param {string} remark 审批备注
 * @returns {boolean} 是否操作成功
 */
export function reviewBorrow(borrow, action, remark) {
  if (!borrow) return false
  const targetNo = borrow.no
  state.value.borrows = state.value.borrows.map((b) => {
    if (b.no !== targetNo) return b
    // 待审批可以 approve/reject；通过可以 marked returned
    let nextStatus = b.status
    if (action === 'approve' && b.status === '待审批') nextStatus = '通过'
    else if (action === 'reject' && b.status === '待审批') nextStatus = '驳回'
    else if (action === 'returned' && b.status === '通过') nextStatus = '已归还'
    else return b
    return {
      ...b,
      status: nextStatus,
      remark: remark || b.remark,
      reviewedTime: nowText()
    }
  })
  return true
}

/**
 * 审批档案查阅/导出/在校证明等申请（通过 / 驳回）
 * - 仅待审核状态可审批
 * - 审批后同步写入学生端 localStorage['studentWorkspace'].applications，
 *   匹配条件：no（申请单号）—学生端申请记录也使用 SQ 前缀单号
 * @param {Object} application 申请记录（含 no）
 * @param {'approve' | 'reject'} action 审批动作
 * @param {string} remark 审批备注（驳回时必填原因）
 * @returns {boolean} 是否审批成功
 */
export function reviewApplication(application, action, remark) {
  if (!application || application.status !== '待审核') return false
  const targetNo = application.no
  const nextStatus = action === 'approve' ? '通过' : '驳回'
  const nextRemark = remark || (action === 'approve' ? '审核通过' : '不符合要求')
  const now = nowText()

  // 1) 更新教师端自己的响应式状态
  state.value.applications = state.value.applications.map((a) => {
    if (a.no !== targetNo) return a
    return { ...a, status: nextStatus, remark: nextRemark, reviewedTime: now }
  })

  // 2) 同步写入学生端 localStorage，让学生端档案申请页面能实时看到审批结果
  try {
    const raw = localStorage.getItem(STUDENT_STORAGE_KEY)
    if (raw) {
      const studentState = JSON.parse(raw)
      if (Array.isArray(studentState.applications)) {
        studentState.applications = studentState.applications.map((sa) => {
          if (sa.no !== targetNo) return sa
          return { ...sa, status: nextStatus, remark: nextRemark, reviewedTime: now }
        })
        localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(studentState))
      }
    }
  } catch (error) {
    // 学生端尚未登录或 localStorage 异常：静默降级
  }

  return true
}

/**
 * 审核荣誉申报（通过 / 驳回）
 * - 同步写 localStorage['studentWorkspace'].honors
 */
export function reviewHonor(honor, action, remark) {
  if (!honor || honor.status !== '待审核') return false
  const targetNo = honor.no
  const nextStatus = action === 'approve' ? '通过' : '驳回'
  const nextRemark = remark || (action === 'approve' ? '审核通过' : '不符合要求')
  const now = nowText()

  state.value.honors = state.value.honors.map((h) => {
    if (h.no !== targetNo) return h
    return { ...h, status: nextStatus, remark: nextRemark, reviewedTime: now }
  })

  try {
    const raw = localStorage.getItem(STUDENT_STORAGE_KEY)
    if (raw) {
      const studentState = JSON.parse(raw)
      if (Array.isArray(studentState.honors)) {
        studentState.honors = studentState.honors.map((sh) => {
          if (sh.no !== targetNo) return sh
          return { ...sh, status: nextStatus, remark: nextRemark, reviewedTime: now }
        })
        localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(studentState))
      }
    }
  } catch (error) { /* 静默降级 */ }

  return true
}

/**
 * 审核实践/实习/志愿服务申报（通过 / 驳回）
 * - 同步写 localStorage['studentWorkspace'].practices
 */
export function reviewPractice(practice, action, remark) {
  if (!practice || practice.status !== '待审核') return false
  const targetNo = practice.no
  const nextStatus = action === 'approve' ? '通过' : '驳回'
  const nextRemark = remark || (action === 'approve' ? '审核通过' : '不符合要求')
  const now = nowText()

  state.value.practices = state.value.practices.map((p) => {
    if (p.no !== targetNo) return p
    return { ...p, status: nextStatus, remark: nextRemark, reviewedTime: now }
  })

  try {
    const raw = localStorage.getItem(STUDENT_STORAGE_KEY)
    if (raw) {
      const studentState = JSON.parse(raw)
      if (Array.isArray(studentState.practices)) {
        studentState.practices = studentState.practices.map((sp) => {
          if (sp.no !== targetNo) return sp
          return { ...sp, status: nextStatus, remark: nextRemark, reviewedTime: now }
        })
        localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(studentState))
      }
    }
  } catch (error) { /* 静默降级 */ }

  return true
}

/**
 * 标记消息已读
 * @param {string} id 消息 id
 */
export function markMessageRead(id) {
  state.value.messages = state.value.messages.map((m) =>
    m.id === id ? { ...m, read: true } : m
  )
}

/**
 * 当前任教班级的待办计数（仪表盘统计用）
 * @param {Object} teacher 当前登录教师
 * @returns {{appeals: number, materials: number, borrows: number, unreadMessages: number}}
 */
export function getPendingCounts(teacher) {
  return {
    appeals: getTaughtAppeals(teacher).filter((a) => a.status === '待处理').length,
    materials: getTaughtMaterials(teacher).filter((m) => m.status === '待审核').length,
    borrows: getTaughtBorrows(teacher).filter((b) => b.status === '待审批').length,
    unreadMessages: getTaughtMessages(teacher).filter((m) => !m.read).length
  }
}

/**
 * [开发辅助] 重置所有教师端 mock 状态为初始值
 * - 清除 localStorage 后重新生成
 */
export function resetTeacherWorkspace() {
  localStorage.removeItem(STORAGE_KEY)
  state.value = loadState()
}
