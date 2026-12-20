const jwt = require('jsonwebtoken');
const { authenticate, requireRole, JWT_SECRET } = require('../middleware/auth');

describe('鉴权中间件 authenticate', () => {
  test('无 token 时返回 401，不进入后续逻辑', () => {
    const req = { headers: {} };
    const res = { json: vi.fn() };
    const next = vi.fn();
    authenticate(req, res, next);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 401 }));
    expect(next).not.toHaveBeenCalled();
  });

  test('token 无效或过期时返回 401', () => {
    const req = { headers: { authorization: 'Bearer bad.token' } };
    const res = { json: vi.fn() };
    const next = vi.fn();
    authenticate(req, res, next);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 401 }));
    expect(next).not.toHaveBeenCalled();
  });

  test('token 有效时挂载用户信息并放行', () => {
    const token = jwt.sign({ id: 1, username: 'admin', role: 'admin' }, JWT_SECRET);
    const req = { headers: { authorization: 'Bearer ' + token } };
    const res = { json: vi.fn() };
    const next = vi.fn();
    authenticate(req, res, next);
    expect(req.user).toMatchObject({ id: 1, username: 'admin' });
    expect(next).toHaveBeenCalled();
  });
});

describe('角色中间件 requireRole', () => {
  test('角色匹配时放行', () => {
    const req = { user: { role: 'admin' } };
    const res = { json: vi.fn() };
    const next = vi.fn();
    requireRole('admin')(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  test('角色不匹配时返回 403', () => {
    const req = { user: { role: 'student' } };
    const res = { json: vi.fn() };
    const next = vi.fn();
    requireRole('admin')(req, res, next);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 403 }));
    expect(next).not.toHaveBeenCalled();
  });
});
