/**
 * studentBorrowData.js — 学生借阅记录演示数据（20 名学生 × 2 条 = 40 条）
 * 本文件为前端演示借阅数据，每条 applicant 为学生学号，
 * 供「我的借阅记录」与超期预警演示使用。
 *
 * 字段说明（沿用 store/borrow.js 现有字段，缺失字段在此补齐）：
 * - id            记录唯一标识（1 ~ 40）
 * - archiveNo     档案编号（取自该学生的一条已归档档案）
 * - archiveName   档案名称（与该档案一致）
 * - applicant     申请人 = 学生学号（行级权限过滤依据）
 * - applicantName 申请人姓名 = 学生姓名
 * - applyTime     申请时间："YYYY-MM-DD HH:mm:ss"
 *                 第 1 条：2026 年 3~8 月；第 2 条：2026 年 10 月
 * - dueTime       应归还时间：第 1 条 = applyTime + 15 天；
 *                 第 2 条统一早于 2026-11-01（★ 早于今天 2026-11-11，可触发超期预警）
 * - returnTime    实际归还时间：第 1 条为已归还日期（早于今天）；第 2 条未归还为 ''
 * - status        状态：第 1 条 '已归还'；第 2 条 '借出中'
 * - reason        借阅事由（中文说明）
 */
import archiveList from './studentArchiveData'

/** 20 名学生（与 studentArchiveData 保持一致：学号 / 姓名） */
const students = [
  { studentNo: '2024001', name: '王浩轩' },
  { studentNo: '2024002', name: '李思远' },
  { studentNo: '2024003', name: '张梦琪' },
  { studentNo: '2024004', name: '刘子涵' },
  { studentNo: '2024005', name: '陈雨欣' },
  { studentNo: '2024006', name: '赵天宇' },
  { studentNo: '2024007', name: '孙嘉怡' },
  { studentNo: '2024008', name: '周俊杰' },
  { studentNo: '2024009', name: '吴佳宁' },
  { studentNo: '2024010', name: '郑浩然' },
  { studentNo: '2024011', name: '冯诗瑶' },
  { studentNo: '2024012', name: '何明哲' },
  { studentNo: '2024013', name: '罗雅静' },
  { studentNo: '2024014', name: '高子豪' },
  { studentNo: '2024015', name: '徐婉清' },
  { studentNo: '2024016', name: '马晓峰' },
  { studentNo: '2024017', name: '胡若曦' },
  { studentNo: '2024018', name: '林嘉豪' },
  { studentNo: '2024019', name: '黄梓萱' },
  { studentNo: '2024020', name: '邢泽宇' }
]

/** 借阅事由池（第 1 条 / 第 2 条分别取用，按学生索引错开，避免全部雷同） */
const REASONS_RETURNED = [
  '评奖学金需要核对成绩单',
  '办理出国交流材料，需提供成绩证明',
  '参加学科竞赛报名，需提交学籍证明',
  '申请辅修专业，需核验学籍信息',
  '团组织关系转接，需调阅党团材料',
  '办理助学贷款，需提供在校证明',
  '保研材料提交，需核对成绩与排名'
]
const REASONS_BORROWED = [
  '办理出国材料，需提供成绩单原件',
  '就业面试单位要求核验成绩证明',
  '申请转专业，需调阅学籍档案',
  '评优评先材料复核，需要借阅奖惩材料',
  '校医院复查，需调阅体检报告',
  '党员发展材料整理，需调阅党团档案',
  '毕业资格审查，需核对学籍与成绩'
]

/**
 * 时间工具：为 "YYYY-MM-DD HH:mm:ss" 形式的时间字符串追加天数
 * @param {string} timeStr 原始时间
 * @param {number} days 追加天数（可为负）
 * @returns {string} 计算后的时间字符串
 */
function addDays(timeStr, days) {
  const d = new Date(timeStr.replace(' ', 'T'))
  d.setDate(d.getDate() + days)
  const pad = (n) => String(n).padStart(2, '0')
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  )
}

/** 第 1 条（已归还）申请时间池：2026 年 3~8 月，分散到不同日期与时刻 */
const RETURNED_APPLY_TIMES = [
  '2026-03-06 09:20:15',
  '2026-03-19 14:35:42',
  '2026-04-02 10:08:37',
  '2026-04-16 15:52:08',
  '2026-04-29 09:47:26',
  '2026-05-12 11:23:54',
  '2026-05-27 16:06:31',
  '2026-06-09 10:41:19',
  '2026-06-23 14:18:53',
  '2026-07-03 09:05:44',
  '2026-07-15 15:33:27',
  '2026-07-28 10:56:12',
  '2026-08-05 14:47:36',
  '2026-08-12 09:31:58',
  '2026-08-20 16:22:41',
  '2026-08-26 11:09:33',
  '2026-06-30 10:14:07',
  '2026-07-21 15:41:22',
  '2026-08-08 09:53:16',
  '2026-08-29 14:28:49'
]

/** 第 2 条（借出中）申请时间池：2026 年 10 月（dueTime 均早于 2026-11-01 → 已超期） */
const BORROWED_APPLY_TIMES = [
  '2026-10-01 10:12:33',
  '2026-10-02 09:26:18',
  '2026-10-03 15:44:07',
  '2026-10-04 11:08:52',
  '2026-10-05 14:31:26',
  '2026-10-06 09:57:43',
  '2026-10-07 16:12:39',
  '2026-10-08 10:35:14',
  '2026-10-09 13:48:56',
  '2026-10-10 09:14:27',
  '2026-10-11 15:02:41',
  '2026-10-12 10:46:05',
  '2026-10-13 14:19:38',
  '2026-10-14 09:38:52',
  '2026-10-15 16:07:23',
  '2026-10-16 11:26:47',
  '2026-10-17 09:52:15',
  '2026-10-18 15:33:08',
  '2026-10-19 10:21:44',
  '2026-10-20 14:05:36'
]

/* ---------- 每名学生生成 2 条借阅记录（共 40 条） ---------- */
const borrowList = []

students.forEach((stu, index) => {
  // 从该学生名下取档案：第 1 条用成绩档案，第 2 条用学籍档案（均为已归档档案）
  const scoreArchive =
    archiveList.find((a) => a.studentNo === stu.studentNo && a.archiveType === '成绩档案') ||
    archiveList.find((a) => a.studentNo === stu.studentNo)
  const enrollArchive =
    archiveList.find((a) => a.studentNo === stu.studentNo && a.archiveType === '学籍档案') || scoreArchive

  // ---------- 第 1 条：已归还 ----------
  const applyTime1 = RETURNED_APPLY_TIMES[index % RETURNED_APPLY_TIMES.length]
  borrowList.push({
    id: index * 2 + 1,
    archiveNo: scoreArchive ? scoreArchive.archiveNo : '',
    archiveName: scoreArchive ? scoreArchive.archiveName : '',
    applicant: stu.studentNo,
    applicantName: stu.name,
    applyTime: applyTime1,
    // 应归还时间：申请时间 + 15 天
    dueTime: addDays(applyTime1, 15),
    // 实际归还时间：早于 dueTime，且远早于今天 2026-11-11
    returnTime: addDays(applyTime1, 7),
    status: '已归还',
    reason: REASONS_RETURNED[index % REASONS_RETURNED.length]
  })

  // ---------- 第 2 条：借出中（已超期） ----------
  const applyTime2 = BORROWED_APPLY_TIMES[index % BORROWED_APPLY_TIMES.length]
  borrowList.push({
    id: index * 2 + 2,
    archiveNo: enrollArchive ? enrollArchive.archiveNo : '',
    archiveName: enrollArchive ? enrollArchive.archiveName : '',
    applicant: stu.studentNo,
    applicantName: stu.name,
    applyTime: applyTime2,
    // 应归还时间：申请时间 + 15 天（10 月申请 → 最晚 2026-11-04，全部早于今天，已超期）
    // 统一收紧到 10-31 之前，确保满足「dueTime 早于 2026-11-01」的要求
    dueTime: addDays(applyTime2, 10),
    // 尚未归还
    returnTime: '',
    status: '借出中',
    reason: REASONS_BORROWED[index % REASONS_BORROWED.length]
  })
})

export default borrowList
