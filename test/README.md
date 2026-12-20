# 登录自动化测试（Playwright）使用说明

> **【已更新：前后端联调完成】** 本目录下的 `tests/login.spec.js` 是**阶段1遗留脚本**，断言仍基于当时的模拟登录与 `/archive` 跳转。当前登录已对接后端 `POST /api/auth/login` 并增加前端验证码，管理员成功登录跳转 `/dashboard`，因此 TC-LOGIN-001 直接运行可能失败；TC-LOGIN-005（路由守卫）仍然有效。本次仅更新文档，未修改测试脚本或业务代码。

> 约束声明：本目录下脚本为**独立测试脚本**，不修改前端源码、后端代码、SQL 文件；只验证登录跳转与路由守卫两个场景，不做档案相关操作。

## 一、覆盖场景

| 用例ID | 场景 | 脚本断言要点 | 当前实际情况 |
|---|---|---|---|
| TC-LOGIN-001 | 输入账号密码，登录成功跳转 | 跳转到 `/archive`，页面无白屏 | 旧断言；现需输入验证码，admin 跳转 `/dashboard` |
| TC-LOGIN-005 | 未登录直接访问 `/archive`，被路由守卫拦截 | URL 不停留在 `/archive`，回到登录页并展示登录表单 | 仍适用 |

## 二、前置条件

1. 前后端均已启动（当前工作区代码，不再依赖旧分支）：
   ```bash
   cd backend && npm install && npm run dev    # http://localhost:3000
   cd frontend && npm install && npm run dev   # http://localhost:5173
   ```
   确认浏览器可访问 http://localhost:5173，且 `http://localhost:3000/api/health` 正常。
2. 登录方式已改为真实后端校验：管理员 `admin / 123456`，另有教师 `teacher` 与学生 `guoyatong` 等账号；验证码由登录页前端生成并校验，按页面显示输入 4 位字符。详见根 [`README.md`](../README.md)。

## 三、安装（首次执行，在 test 目录内）

```bash
cd test
npm install            # 安装 @playwright/test 依赖
npx playwright install chromium   # 安装 Chromium 浏览器内核
```

## 四、运行

```bash
cd test
npm test               # 无头模式运行
npm run test:headed    # 有头模式（可视化浏览器执行，便于观察）
npm run report         # 运行结束后查看 HTML 测试报告
```

- 测试报告输出：`test/reports/html/`（该目录为测试产物，可加入忽略清单）
- 失败用例自动截图保存在报告内，便于提交 bug 时引用。

## 五、脚本说明

- 脚本位置：`test/tests/login.spec.js`
- 配置位置：`test/playwright.config.js`（`baseURL` 固定为 `http://localhost:5173`）
- **选择器兼容策略**：脚本对账号输入框、密码输入框、登录按钮写了多重备选选择器（placeholder 含"账号/用户名"、`input[type="password"]`、按钮文案"登录/登 录/Login"等），按顺序尝试取第一个可见元素。
- 当前登录页还需填写前端验证码、成功后 admin 跳转 `/dashboard`；如需让 TC-LOGIN-001 通过，后续应补充验证码输入并更新跳转断言。本次更新仅修正文档，**未修改测试脚本或前端代码**。

## 六、常见问题

| 现象 | 处理 |
|---|---|
| `ECONNREFUSED` 连接失败 | 确认前端 dev server 已启动且端口为 5173 |
| 场景1卡在"找不到账号输入框" | 确认前端 dev server 已启动，登录页路由为 `/login`（根路径会重定向） |
| 场景1填写账号密码后未跳转 | 当前需输入页面验证码；成功后 admin 跳 `/dashboard`、teacher 跳 `/teacher/home`、user 跳 `/student-dashboard`，脚本旧断言 `/archive` 已不适用 |
| 场景2误报失败 | 路由守卫读取 localStorage 的 `token` / `tokenExpire` / `userRole`；若用其他机制需相应调整脚本等待逻辑 |
| 浏览器内核下载慢 | 可设置镜像：`set PLAYWRIGHT_DOWNLOAD_HOST=https://npmmirror.com/mirrors/playwright` 后重试安装 |
