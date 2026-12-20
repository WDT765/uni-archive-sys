const express = require('express');
const request = require('supertest');
const db = require('../config/db');
const router = require('../routes/authRoutes');

const app = express();
app.use(express.json());
app.use('/api/auth', router);

beforeEach(() => {
  db.query = vi.fn();
});

// 说明：后端统一返回把业务状态码放在响应体 code 字段（success/fail 工具不写 HTTP 状态），
// 因此这里断言 res.body.code，而不是 HTTP status。
describe('登录接口 POST /api/auth/login', () => {
  test('缺少用户名或密码时返回业务码 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'admin' });
    expect(res.body.code).toBe(400);
    expect(res.body.msg).toContain('不能为空');
  });

  test('用户不存在时返回业务码 400', async () => {
    db.query.mockResolvedValue([[]]);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'nobody', password: '123456' });
    expect(res.body.code).toBe(400);
    expect(res.body.msg).toBe('用户名或密码错误');
  });

  test('密码错误时返回业务码 400', async () => {
    db.query.mockResolvedValue([[{ id: 1, username: 'admin', password: '123456' }]]);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'wrong' });
    expect(res.body.code).toBe(400);
    expect(res.body.msg).toBe('用户名或密码错误');
  });

  test('账号密码正确时签发 token 并返回用户信息', async () => {
    db.query.mockResolvedValue([[{ id: 1, username: 'admin', password: '123456' }]]);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: '123456' });
    expect(res.body.code).toBe(200);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.username).toBe('admin');
  });
});
