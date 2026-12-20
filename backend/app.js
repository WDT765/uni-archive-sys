// 高校教学档案管理系统 后端入口
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const archiveRoutes = require('./routes/archiveRoutes');
const recycleRoutes = require('./routes/recycleRoutes');
const borrowRoutes = require('./routes/borrowRoutes');
const materialRoutes = require('./routes/materialRoutes');
const businessRoutes = require('./routes/businessRoutes');
const portalRoutes = require('./routes/portalRoutes');
const systemRoutes = require('./routes/systemRoutes');
const { fail } = require('./utils/result');

const app = express();

// ---------- 全局中间件 ----------
// 跨域配置：允许前端开发地址跨域访问
app.use(cors());

// 解析JSON与表单请求体
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 健康检查：放在鉴权路由之前，避免被 portalRoutes 的 authenticate 拦截
app.get('/api/health', (req, res) => {
  res.json({ code: 200, msg: 'ok', data: { status: 'up', time: new Date().toISOString() } });
});

// ---------- 路由注册 ----------
// 认证相关接口：登录（无需鉴权）
app.use('/api/auth', authRoutes);

// 用户管理接口：新增/查询/修改/删除（内部统一token鉴权）
app.use('/api/user', userRoutes);

// 档案 CRUD 接口（内部含 JWT 鉴权与角色校验中间件）
// 必须先挂 portalRoutes：/api/archive/public 不能被 archiveRoutes 的 /:no 捕获
app.use('/api', portalRoutes);
app.use('/api/archive', archiveRoutes);
app.use('/api/recycle-bin', recycleRoutes);
app.use('/api/borrow', borrowRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api/system', systemRoutes);
app.use('/api', businessRoutes);

// 404 兜底
app.use((req, res) => {
  fail(res, '接口不存在', 404);
});

// 全局异常处理，统一返回500
app.use((err, req, res, next) => {
  console.error('服务器异常:', err);
  fail(res, '服务器异常', 500);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`后端服务已启动: http://localhost:${PORT}`);
});
