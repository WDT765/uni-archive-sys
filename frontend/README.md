# 高校教学档案管理系统（前端）

> **【已更新：前后端联调完成】** 本页按当前 `src/` 代码整理。业务数据已全部通过 `src/utils/request.js` 调用后端 `/api` 接口；早期“纯 mock 演示、仅 5 个接口、借阅待接入”的描述已废止。完整接口出入参见 [`../docs/接口文档.md`](../docs/接口文档.md)。

## 一、技术栈与启动

Vue 3 + Vue Router 4 + Vite 5 + Axios + ECharts；样式见 `src/assets/css/global.css`。

```bash
cd frontend
npm install
npm run dev       # http://localhost:5173，/api 自动代理到后端 3000
# 打包：npm run build；预览：npm run preview
```

**联调前需先启动后端**（`cd backend && npm install && npm run dev`），详见项目根 [`README.md`](../README.md)。

## 二、角色、账号与首页

| 角色 | 演示账号（密码均 `123456`） | 登录首页 | 数据范围 |
| --- | --- | --- | --- |
| 管理员 admin | `admin` | `/dashboard` | 全量数据，含系统管理 |
| 教师 teacher | `teacher` | `/teacher/home` | 任教班级（`计科2201班`、`计科2403班`） |
| 学生 user | `guoyatong` / `2022010001` | `/student-dashboard` | 仅本人 |

验证码在登录页前端生成并校验，按页面显示输入 4 位字符；账号密码提交给 `POST /api/auth/login` 校验。

## 三、路由、页面功能与接口调用位置

> 表中“位置”为调用接口的主要源码文件与行号，路径以 `frontend/` 为基准。

### 1. 通用与管理端

| 路由 | 页面组件 | 页面功能 | 主要接口与调用位置 |
| --- | --- | --- | --- |
| `/login` | `views/Login.vue` | 账号密码登录、验证码、按角色跳转、免登录兜底 | `POST /auth/login`（`Login.vue:353`） |
| `/dashboard` | `views/Dashboard.vue` | 管理员仪表盘：统计卡片、预警、最近档案 | `GET /dashboard/admin`、`/archive`、`/borrow`、`/alerts`（`Dashboard.vue:265-268`） |
| `/archive`、`/admin/archive` | `views/ArchiveList.vue` | 档案分页/筛选、新增、编辑、删除、批量删除、提交归档 | `GET /archive`（`:521`）、`POST /archive`（`:805`）、`PUT /archive/:no`（`:801`）、`DELETE /archive/:no`（`:927,977`）、`POST /archive/:no/submit`（`:626`） |
| `/archive-query` | `views/ArchiveQuery.vue` | 多条件档案查询与详情 | `GET /archive`（`:215`） |
| `/recycle` | `views/RecycleBin.vue` | 回收站查询、还原、批量还原、彻底删除（仅 admin） | `GET /recycle-bin`（`:177`）、`POST /:no/restore`（`:272`）、`POST /restore-batch`（`:309`）、`POST /purge-batch`（`:330`）、`DELETE /:no`（`:289`） |
| `/borrow` | `views/Borrow.vue` | 借阅申请、审批、归还 | `GET /borrow`、`/archive`（`:137-138`）、`POST /borrow`（`:175`）、`POST /borrow/:no/review`（`:193,207`） |
| `/borrow-manage` | `views/BorrowManage.vue` | 借阅审批、延期、催还 | `GET /borrow`（`:149`）、`POST /:no/review`（`:221`）、`/:no/delay`（`:240`）、`/:no/urge`（`:250`） |
| `/favorites` | `views/Favorites.vue` | 收藏列表、取消收藏 | `GET /favorites`（`:88`）、`DELETE /favorites/:archiveNo`（`:111`） |
| `/alerts` | `views/AlertCenter.vue` | 预警中心、处置预警 | `GET /alerts` 或 `/alerts/own`（`:95`）、`POST /alerts/:id/dispose`（`:112`） |
| `/log` | `views/Log.vue` | 操作日志查询（只读，仅 admin） | `GET /operation-logs`（`:142`） |
| `/statistics` | `views/Statistics.vue` | 档案/借阅/销毁统计图表（仅 admin） | `GET /statistics`（`:190`） |
| `/profile` | `views/Profile.vue` | 个人中心、登录记录、修改密码 | `GET /auth/profile`、`/auth/login-logs`、`/archive`、`/dashboard/*`、`/favorites`（`:325-344`）、`POST /auth/change-password`（`:401`） |
| `/category` | `views/CategoryManage.vue` | 档案分类树维护 | `GET/POST/PUT /system/categories`（`:177,259,283,307`） |
| `/number-rule` | `views/NumberRule.vue` | 编号规则维护 | `GET/POST/PUT/DELETE /system/number-rules`（`:153-261`） |
| `/file-organize` | `views/FileOrganize.vue` | 案卷整理、案卷内文件 | `GET/POST/PUT/DELETE /system/volumes`（`:216-328`） |
| `/destroy-manage` | `views/DestroyManage.vue` | 到期档案筛选、手动添加、发起销毁 | `GET /system/destroy-applies`（`:236`）、`POST /batch-apply`（`:303`）、`POST /`（`:342`） |
| `/warehouse-info` | `views/WarehouseInfo.vue` | 库房架构树、节点档案、库房维护 | `GET/POST/PUT/DELETE /system/warehouses`（`:203-303`） |
| `/stock-manage` | `views/StockManage.vue` | 出入库记录检索、批量入库 | `GET /system/stock-records`（`:283`）、`POST /batch-in`（`:367`） |
| `/stock-check` | `views/StockCheck.vue` | 库存盘点记录与发起盘点 | `GET/POST /system/stock-checks`（`:101,112,122`） |
| `/system/user` | `views/SystemUser.vue` | 账号管理、重置密码 | `GET/POST/PUT/DELETE /user`（`:267-412`）、`POST /user/:id/reset-password`（`:387`） |
| `/system/role` | `views/SystemRole.vue` | 角色与权限配置 | `GET/POST/PUT/DELETE /system/roles`（`:210-323`） |
| `/system/config` | `views/SystemConfig.vue` | 系统参数配置 | `GET/PUT /system/configs`（`:153,204`） |
| `/system/dict` | `views/SystemDict.vue` | 数据字典维护 | `GET/POST/PUT/DELETE /system/dict`（`:188-275`） |
| `/system/backup` | `views/SystemBackup.vue` | 备份配置、备份记录、恢复 | `GET/PUT /system/backup/config`、`GET/POST /system/backup/records`、`GET .../download`、`POST .../restore`、`DELETE .../:id`（`:182-283`） |
| 顶栏消息铃铛 | `components/NoticeBell.vue` | 公告列表、已读/全部已读、发布公告 | `GET /notices`（`:122`）、`PUT /notices/:id/read`（`:161`）、`PUT /notices/read-all`（`:171`）、`POST /notices`（`:209`） |

### 2. 学生端（路由前缀均为 Layout 子路由）

| 路由 | 页面组件 | 页面功能 | 主要接口与调用位置 |
| --- | --- | --- | --- |
| `/student/home` | `views/StudentHome.vue` | 学生首页概览：档案/材料/申请/通知 | `GET /auth/profile`、`/archive`、`/materials`、`/applications`、`/notices`（`:115-119`） |
| `/student/dashboard` | `views/StudentDashboard.vue` | 仪表盘：统计、公开档案、借阅、公告 | `GET /auth/profile`、`/archive/public`、`/borrow`、`/notices`（`:187-190`） |
| `/student/archive-query` | `views/StudentArchiveQuery.vue` | 公开档案查询与详情、借阅入口 | `GET /archive/public`（`:185`） |
| `/student/borrow` | `views/StudentBorrow.vue` | 我的借阅、状态筛选、驳回后重新提交 | `GET /borrow`（`:225`）、`POST /borrow/:no/resubmit`（`:301`） |
| `/student/archive` | `views/StudentArchive.vue` | 我的档案、材料、成绩、收藏管理 | `GET /auth/profile`、`/archive`、`/materials`、`/favorites`（`:286-289`）、`POST/DELETE /favorites/:archiveNo`（`:315,319`）、`POST /materials`（`:463`） |
| `/student/scores` | `views/StudentScores.vue` | 成绩查看、申诉提交与撤回 | `GET /scores`（`:197`）、`GET /appeals`（`:245`）、`POST /appeals`（`:289`）、`DELETE /appeals/:no`（`:310`） |
| `/student/applications` | `views/StudentApplications.vue` | 档案查阅/导出/证明申请、状态跟踪、撤回 | `GET /archive`、`/applications`（`:240,250`）、`POST /applications`（`:322`）、`DELETE /applications/:no`（`:340`） |
| `/student/materials` | `views/StudentMaterials.vue` | 材料提交、批量提交、草稿箱 | `GET /materials`、`/materials/drafts`（`:246,249`）、`POST /materials`、`/drafts`、`/batch`（`:311,325,392`）、`DELETE /drafts/:draftId`（`:351`）、`POST /drafts/:draftId/submit`（`:363`） |
| `/student/favorites` | `views/StudentFavorites.vue` | 我的收藏、取消收藏 | `GET /favorites`（`:159`）、`DELETE /favorites/:archiveNo`（`:210`） |
| `/student/alerts` | `views/StudentAlerts.vue` | 消息中心、已读/未读切换 | `GET /messages`（`:168`）、`PUT /messages/:id/read`（`:200`）、`/unread`（`:216`）、`/read-all`（`:230`） |

### 3. 教师端

| 路由 | 页面组件 | 页面功能 | 主要接口与调用位置 |
| --- | --- | --- | --- |
| `/teacher/home` | `views/teacher/TeacherHome.vue` | 工作台：统计看板、待办、消息 | `GET /auth/profile`、`/dashboard/teacher`、`/materials`、`/appeals`、`/borrow`、`/messages`（`:200-205`）、`PUT /messages/:id/read`（`:291`） |
| `/teacher/archives` | `views/teacher/TeacherArchives.vue` | 任教班级档案查看 | `GET /archive`（`:303`） |
| `/teacher/students` | `views/teacher/TeacherStudents.vue` | 任教班级学生概览 | `GET /user`、`/scores`、`/appeals`、`/materials`（`:156-159`） |
| `/teacher/material-review` | `views/teacher/TeacherMaterialReview.vue` | 学生材料审核 | `GET /materials`（`:244`）、`PUT /materials/:no/review`（`:305`） |
| `/teacher/apply-review` | `views/teacher/TeacherApplyReview.vue` | 档案申请审批 | `GET /applications`（`:266`）、`PUT /applications/:no/review`（`:324`） |
| `/teacher/appeals` | `views/teacher/TeacherAppeals.vue` | 成绩申诉处理 | `GET /appeals`（`:174`）、`PUT /appeals/:no/review`（`:227`） |
| `/teacher/class-score` | `views/teacher/TeacherClassScore.vue` | 班级成绩管理与申诉处理 | `GET /user`、`/scores`、`/appeals`（`:285-287`）、`PUT /appeals/:no/review`（`:458`） |
| `/teacher/scores` | `views/teacher/TeacherScores.vue` | 学生成绩查看 | `GET /user`、`/scores`（`:146,147`） |
| `/teacher/honor-practice-review` | `views/teacher/TeacherHonorPracticeReview.vue` | 荣誉与实践审核 | `GET /honors`、`/practices`（`:333-336`）、`PUT /honors/:no/review`、`/practices/:no/review`（`:458`） |
| `/teacher/borrow-manage` | `views/teacher/TeacherBorrowApprove.vue` | 任教班级借阅审批 | `GET /borrow`（`:163`）、`POST /borrow/:no/review`（`:251`） |
| `/teacher/message` | `views/teacher/TeacherMessages.vue` | 消息中心 | `GET /messages`（`:90`）、`PUT /messages/:id/read`（`:109`） |
| `/teacher/profile` | `views/teacher/TeacherProfile.vue` | 个人中心、登录记录、改密退出 | `GET /auth/profile`、`/auth/login-logs`（`:184,185`）、`POST /auth/change-password`、`/auth/logout`（`:235,254`） |

> `views/TeacherArchive.vue`、`views/TeacherDashboard.vue` 为早期组件，虽被 `router/index.js` 引入但未注册路由，不作为演示入口。

## 四、登录态与权限

- `src/utils/request.js`：请求拦截器注入 `Bearer token`；响应拦截器解包 `{ code, msg, data }`，401 时清登录态并跳 `/login`。
- `src/router/index.js`：全局守卫校验 token 有效期（`tokenExpire`）、`meta.roles` 白名单与角色路径前缀；越权跳回本角色首页。
- 登录成功后按角色写入 `token`、`tokenExpire`、`userRole`、`userName`、`currentUser` / `currentTeacher`；角色首页映射：admin `/dashboard`、teacher `/teacher/home`、user `/student-dashboard`。
- 后端同样做 JWT 鉴权、角色校验与行级过滤；前端过滤仅用于展示，最终以接口返回为准。

## 五、仍保留在本地的演示逻辑

| 位置 | 用途 | 说明 |
| --- | --- | --- |
| `src/mock/currentUser.js`、`src/mock/teachers.js` | 登录身份信息的本地读取兼容 | 身份数据由登录接口写入，页面取 `localStorage` 展示 |
| `src/store/operLog.js` | 页面动作本地埋点 | 管理端【操作日志】页读取的是后端 `/api/operation-logs`，本地埋点用于演示交互反馈 |
| `src/store/studentProfileExtras.js`、`studentWorkspace.js` | 学生个性化设置与本地偏好 | 不参与后端业务数据 |
| `Login.vue` 验证码 | 前端生成并校验 | 后端登录接口不校验验证码 |

## 六、构建产物

`npm run build` 输出到 `dist/`，`vite.config.js` 配置 `base: './'` 与移除 `console/debugger`，可静态预览。打包产物需后端服务可用才能加载真实数据（不再是可完全脱离后端的纯 mock 演示版）。
