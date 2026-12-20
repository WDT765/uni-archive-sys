// JWT 鉴权中间件
const jwt = require('jsonwebtoken');
const { fail } = require('../utils/result');

// 密钥与有效期支持环境变量覆盖；默认 24h，与前端 tokenExpire 约定一致
const JWT_SECRET = process.env.JWT_SECRET || 'uni_archive_sys_secret';
const JWT_EXPIRES = process.env.JWT_EXPIRES || '24h';
const EXPIRE_MS = 24 * 60 * 60 * 1000;

// 生成 token：必须携带 role，否则 requireRole 永远无法通过
function signToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  );
}

// 鉴权中间件：校验 Authorization: Bearer <token>，解析结果挂到 req.user
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;

  if (!token) {
    return fail(res, '未登录，请先登录', 401);
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return fail(res, '登录已过期，请重新登录', 401);
    }
    return fail(res, 'token 无效，请重新登录', 401);
  }
}

// 角色权限中间件工厂：requireRole('admin') / requireRole('admin', 'teacher')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return fail(res, '无权限执行该操作', 403);
    }
    next();
  };
}

module.exports = { authenticate, requireRole, signToken, JWT_SECRET, JWT_EXPIRES, EXPIRE_MS };
