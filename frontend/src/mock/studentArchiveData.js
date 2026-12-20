/**
 * studentArchiveData.js — 学生档案演示数据（20 名学生 × 5 类档案 = 100 条）
 * 本文件为前端演示数据，共20名学生×5类档案=100条，每条 ownerUser=学生学号，
 * 用于行级权限演示；测试可用学号 2024001~2024020，密码统一 123456
 *
 * 字段名与 @/mock/archiveData 完全一致（不新增自创字段）：
 * - archiveNo   档案编号：DA2026001 ~ DA2026100 连续编号
 * - ownerUser   行级权限归属字段：等于该学生学号（studentNo）
 * - archiveName 档案名称：学生姓名-档案类型
 * - archiveType 档案类型：学籍档案 / 成绩档案 / 奖惩档案 / 党团档案 / 体检档案
 * - owner       学生姓名
 * - studentNo   学生学号（2024001 ~ 2024020）
 * - gender      性别 / department 院系 / major 专业 / className 班级
 * - createUser  上传人：统一 admin
 * - createTime  上传时间："YYYY-MM-DD HH:mm:ss"
 *               已归档类：2026-01 ~ 2026-09 内分散（早于今天）
 *               待审核类（奖惩档案）：统一早于 2026-09-20，保证超过 7 天可触发预警
 * - status      档案状态：学籍/成绩/党团/体检 → 已归档；奖惩档案 → 待审核
 * - remark      与档案类型匹配的说明文字
 * - fileUrl     档案附件示例图：/static/archive/sample1.jpg ~ sample5.jpg 循环
 */

/** 20 名学生（学号固定，不要改） */
const students = [
  { studentNo: '2024001', name: '王浩轩', gender: '男', department: '计算机学院', major: '计算机科学与技术', className: '计科2401' },
  { studentNo: '2024002', name: '李思远', gender: '女', department: '计算机学院', major: '软件工程', className: '软件2401' },
  { studentNo: '2024003', name: '张梦琪', gender: '女', department: '数学学院', major: '数学与应用数学', className: '数学2401' },
  { studentNo: '2024004', name: '刘子涵', gender: '男', department: '文学院', major: '汉语言文学', className: '汉文2401' },
  { studentNo: '2024005', name: '陈雨欣', gender: '女', department: '管理学院', major: '工商管理', className: '工商2401' },
  { studentNo: '2024006', name: '赵天宇', gender: '男', department: '外国语学院', major: '英语', className: '英语2401' },
  { studentNo: '2024007', name: '孙嘉怡', gender: '女', department: '计算机学院', major: '物联网工程', className: '物联2401' },
  { studentNo: '2024008', name: '周俊杰', gender: '男', department: '数学学院', major: '统计学', className: '统计2401' },
  { studentNo: '2024009', name: '吴佳宁', gender: '女', department: '文学院', major: '新闻学', className: '新闻2401' },
  { studentNo: '2024010', name: '郑浩然', gender: '男', department: '管理学院', major: '会计学', className: '会计2401' },
  { studentNo: '2024011', name: '冯诗瑶', gender: '女', department: '外国语学院', major: '日语', className: '日语2401' },
  { studentNo: '2024012', name: '何明哲', gender: '男', department: '计算机学院', major: '计算机科学与技术', className: '计科2402' },
  { studentNo: '2024013', name: '罗雅静', gender: '女', department: '数学学院', major: '信息与计算科学', className: '信计2401' },
  { studentNo: '2024014', name: '高子豪', gender: '男', department: '文学院', major: '历史学', className: '历史2401' },
  { studentNo: '2024015', name: '徐婉清', gender: '女', department: '管理学院', major: '市场营销', className: '营销2401' },
  { studentNo: '2024016', name: '马晓峰', gender: '男', department: '外国语学院', major: '英语', className: '英语2402' },
  { studentNo: '2024017', name: '胡若曦', gender: '女', department: '计算机学院', major: '软件工程', className: '软件2402' },
  { studentNo: '2024018', name: '林嘉豪', gender: '男', department: '数学学院', major: '数学与应用数学', className: '数学2402' },
  { studentNo: '2024019', name: '黄梓萱', gender: '女', department: '文学院', major: '汉语言文学', className: '汉文2402' },
  { studentNo: '2024020', name: '邢泽宇', gender: '男', department: '管理学院', major: '人力资源管理', className: '人管2401' }
]

/** 档案类型（每名学生固定 5 类） */
const types = ['学籍档案', '成绩档案', '奖惩档案', '党团档案', '体检档案']

/**
 * 各档案类型对应的状态与备注说明（与类型一一对应）
 * - 奖惩档案：待审核（保证每人在预警中心都有内容）
 * - 其余四类：已归档
 */
const typeMeta = {
  学籍档案: {
    status: '已归档',
    remark: '学籍信息登记表、入学材料齐全，已核验归档'
  },
  成绩档案: {
    status: '已归档',
    remark: '2024-2025学年第一学期成绩单，已加盖教务处章'
  },
  奖惩档案: {
    status: '待审核',
    remark: '校级奖学金证明材料，待院系审核登记'
  },
  党团档案: {
    status: '已归档',
    remark: '入团志愿书及思想汇报材料归档完整'
  },
  体检档案: {
    status: '已归档',
    remark: '新生入学体检报告，体检结论正常'
  }
}

/**
 * 已归档类档案的创建时间表（2026-01 ~ 2026-09，全部早于今天）
 * 每名学生按索引错开取用，保证时间分散、不出现未来时间
 */
const ARCHIVED_TIMES = [
  '2026-01-08 09:12:33',
  '2026-01-26 10:28:41',
  '2026-02-14 14:05:20',
  '2026-03-03 08:47:56',
  '2026-03-21 11:33:08',
  '2026-04-09 16:20:45',
  '2026-04-27 09:58:12',
  '2026-05-15 13:42:19',
  '2026-06-02 15:11:27',
  '2026-06-20 10:06:53',
  '2026-07-08 09:31:44',
  '2026-07-26 14:19:37',
  '2026-08-13 08:55:26',
  '2026-08-31 11:24:09',
  '2026-09-08 16:47:38'
]

/**
 * 待审核类（奖惩档案）的创建时间表：全部早于 2026-09-20，确保超过 7 天触发预警
 * 今天为 2026-11-11，最早 2026-07-… 最晚 2026-09-19，均远超 7 天
 */
const PENDING_TIMES = [
  '2026-07-05 10:15:22',
  '2026-07-18 15:42:08',
  '2026-07-29 09:26:51',
  '2026-08-06 14:08:37',
  '2026-08-15 10:52:14',
  '2026-08-23 16:31:45',
  '2026-08-30 08:44:19',
  '2026-09-04 11:17:53',
  '2026-09-10 15:06:28',
  '2026-09-13 09:39:04',
  '2026-09-15 14:22:47',
  '2026-09-16 10:11:35',
  '2026-09-17 15:48:12',
  '2026-09-18 09:05:26',
  '2026-09-19 13:56:40'
]

/* ---------- 循环 20 名学生 × 5 类档案，生成 100 条（编号 DA2026001 ~ DA2026100） ---------- */
const archiveList = []

students.forEach((stu, stuIndex) => {
  types.forEach((type, typeIndex) => {
    // 档案编号：按顺序累加（001 ~ 100）
    const seq = stuIndex * types.length + typeIndex + 1
    const archiveNo = `DA2026${String(seq).padStart(3, '0')}`
    const meta = typeMeta[type]
    // 待审核（奖惩档案）用 PENDING_TIMES，其余用 ARCHIVED_TIMES；按索引错开，保证每人时间不同
    const createTime =
      meta.status === '待审核'
        ? PENDING_TIMES[stuIndex % PENDING_TIMES.length]
        : ARCHIVED_TIMES[(stuIndex * 2 + typeIndex) % ARCHIVED_TIMES.length]

    archiveList.push({
      archiveNo,
      // 行级权限归属：等于学生学号，保证该学生登录后能看到自己这 5 条
      ownerUser: stu.studentNo,
      archiveName: `${stu.name}-${type}`,
      archiveType: type,
      owner: stu.name,
      studentNo: stu.studentNo,
      gender: stu.gender,
      department: stu.department,
      major: stu.major,
      className: stu.className,
      // 上传人：统一 admin
      createUser: 'admin',
      createTime,
      status: meta.status,
      remark: meta.remark,
      // 附件示例图：按序号循环使用 5 张示例图
      fileUrl: `/static/archive/sample${(seq % 5) + 1}.jpg`
    })
  })
})

export default archiveList
