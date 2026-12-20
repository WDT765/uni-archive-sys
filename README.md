# 高校教学档案管理系统（uni-archive-sys）

> **【已更新：前后端联调完成】** 本文档按当前工作区代码整理。前端页面已通过 axios 调用后端 `/api` 接口，登录、权限、业务数据均走真实服务；接口明细见 [`docs/接口文档.md`](docs/接口文档.md)，页面与路由对照见 [`frontend/README.md`](frontend/README.md)。

## 一、项目简介

面向高校教学档案管理的课程项目，覆盖管理员（admin）、教师（teacher）、学生（user）三类角色：

- **管理员端**：档案管理、回收站、借阅管理、统计分析、档案编目、库房/出入库、系统管理（账号/角色/配置/字典/备份）等；
- **教师端**：任教班级档案与成绩查看、材料/申请/申诉审批、借阅审批、荣誉与实践审核、消息中心；
- **学生端**：档案查询、我的档案、成绩与申诉、档案申请、材料提交、借阅、收藏、消息中心。

后端提供统一的 RESTful 接口与 JWT 鉴权，按角色做行级数据过滤（admin 全量、teacher 任教班级、user 仅本人）。

## 二、技术栈

| 层 | 技术 |
| --- | --- |
| 前端 | Vue 3、Vue Router 4、Vite 5、Axios、ECharts、原生 CSS |
| 后端 | Node.js、Express 4、mysql2、jsonwebtoken、cors |
| 数据库 | MySQL 5.7 / 8.0，建表与种子数据在 `sql/init.sql`（29 张表） |
| 测试 | Playwright（`@playwright/test`），见 `test/` |
| 环境 | Node.js ≥ 18，npm ≥ 9；VS Code + Volar（推荐） |

## 三、目录结构

```
uni-archive-sys/
├── backend/          # Express 后端：app.js、config、middleware、routes、utils
├── frontend/         # Vue 3 前端：src/views、src/router、src/utils/request.js
├── sql/init.sql      # 建库建表 + 种子数据（含 DROP TABLE，重复执行会重置数据）
├── docs/接口文档.md   # 全量接口清单（路径/方法/入参/返回/权限）
├── test/             # Playwright 登录与路由守卫脚本（阶段1遗留，见其 README）
└── backup/           # 各阶段代码快照，仅供回溯，不参与运行
```

## 四、启动步骤（联调模式）

> 前后端需**同时启动**。前端 Vite 将 `/api` 代理到 `http://localhost:3000`，浏览器只访问前端地址即可。

**1. 初始化数据库**

```bash
# 在 MySQL 执行（脚本会自动 CREATE DATABASE uni_archive_sys 并建表、写入种子数据）
mysql -u root -p < sql/init.sql
```

注意：`init.sql` 内含 `DROP TABLE IF EXISTS`，重复执行会清空已有业务数据。数据库连接默认 `localhost:3306 / root / 123456 / uni_archive_sys`，可用环境变量覆盖：`DB_HOST`、`DB_PORT`、`DB_USER`、`DB_PASSWORD`、`DB_NAME`、`JWT_SECRET`、`JWT_EXPIRES`。

**2. 启动后端（端口 3000）**

```bash
cd backend
npm install
npm run dev        # 等价于 node app.js
```

验证：`curl http://localhost:3000/api/health`，返回 `{"code":200,"msg":"ok","data":{"status":"up",...}}` 即正常。

**3. 启动前端（端口 5173）**

```bash
cd frontend
npm install
npm run dev
```

浏览器打开 `http://localhost:5173`。如需打包：`npm run build`，`npm run preview` 预览 `dist/`（产物使用相对路径，可直接静态部署；打包已移除 console）。

**4. 登录演示账号**

| 角色 | 账号 | 密码 | 登录后首页 |
| --- | --- | --- | --- |
| 管理员 | `admin` | `123456` | `/dashboard` |
| 教师 | `teacher` | `123456` | `/teacher/home` |
| 学生 | `guoyatong` | `123456` | `/student-dashboard` |
| 学生 | `2022010001` | `123456` | `/student-dashboard` |

验证码由前端页面生成并校验，按页面显示输入 4 位字符即可（不经过后端）。更多学生账号见 `sql/init.sql` 种子数据。

## 五、前后端联调说明

**【已更新：前后端联调完成】**

- **请求链路**：页面 → `src/utils/request.js`（`baseURL: '/api'`，自动注入 `Authorization: Bearer <token>`）→ Vite 代理 → Express 路由 → MySQL。
- **响应约定**：后端统一返回 `{ code, msg, data }`；前端拦截器在 `code === 200` 时直接返回 `data`，`code === 401` 时清空登录态并跳转 `/login`。`code`：200 成功、400 参数错误、401 未登录/过期、403 无权限、404 不存在、500 服务异常。
- **登录态**：`POST /api/auth/login` 签发 24h JWT，前端将 `token`、`tokenExpire`、`userRole`、`userName` 及身份信息写入 `localStorage`；路由守卫校验 token 有效性、`meta.roles` 白名单和角色路径前缀。
- **权限分工**：前端做菜单/路由级隔离；后端用 `authenticate` + `requireRole` 与业务 SQL 的 `student_no` / `class_name` 条件做最终鉴权与行级过滤，前端展示范围与后端一致。
- **数据状态**：档案、借阅、材料、申请申诉、成绩、库房、系统配置等**业务数据均来自后端接口**。`src/mock` 仅用于登录身份展示兼容，`src/store/operLog.js` 等仅做页面本地埋点与个性化设置；后端在登录、账号、字典、分类、系统配置、荣誉审核等写操作中独立记录 `operation_log`，管理端【操作日志】页读取的是后端 `/api/operation-logs`。
- **接口规模**：共 111 个端点，覆盖认证、用户、档案、回收站、借阅、材料、申请/申诉/成绩、门户消息、统计与系统管理，详见 [`docs/接口文档.md`](docs/接口文档.md)。

## 六、接口清单（摘要）

完整入参与返回结构见 [`docs/接口文档.md`](docs/接口文档.md)。

| 模块 | 路由前缀 | 端点数 | 主要能力 |
| --- | --- | --- | --- |
| 健康检查 / 认证 | `/api/health`、`/api/auth` | 6 | 健康检查、登录、身份、登录日志、改密、退出 |
| 用户管理 | `/api/user` | 5 | 用户 CRUD、重置密码（写操作仅 admin） |
| 档案管理 | `/api/archive` | 6 | 分页查询、详情、新增、编辑、提交归档、软删除 |
| 门户辅助 | `/api` | 20 | 收藏、消息、公告、预警、公开档案、首页统计、操作日志、统计分析 |
| 回收站 | `/api/recycle-bin` | 5 | 查询、还原、批量还原、彻底删除（仅 admin） |
| 借阅 | `/api/borrow` | 6 | 申请、重新提交、审批、归还、延期、催还 |
| 补充材料 | `/api/materials` | 8 | 提交、批量、草稿、审核 |
| 申请/申诉/成绩/荣誉实践 | `/api` | 13 | 申请与申诉提交/审批、成绩、荣誉与实践审核 |
| 系统管理 | `/api/system` | 42 | 字典、编号规则、分类、配置、角色、库房、案卷、销毁、出入库、盘点、备份 |

## 七、测试与验收建议

1. 启动前后端后，用上表三个角色分别登录，确认首页与菜单按角色隔离；
2. 管理员演示：档案新增/编辑/删除 → 回收站还原/彻底删除 → 操作日志查看；借阅审批、系统管理各页加载；
3. 学生演示：公开档案查询 → 借阅申请/重新提交 → 材料草稿/提交 → 成绩申诉 → 消息已读；
4. 教师演示：任教班级档案 → 材料/申请/申诉审批 → 借阅审批 → 荣誉与实践审核。

`test/` 中的 Playwright 脚本是阶段1遗留（模拟登录、跳转断言为旧版），当前真实登录含验证码，**直接运行可能失败**；详见 [`test/README.md`](test/README.md)。
