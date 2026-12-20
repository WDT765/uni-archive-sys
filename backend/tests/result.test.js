const { success, fail } = require('../utils/result');

describe('统一返回封装 result', () => {
  test('success 返回 code 200 与携带数据', () => {
    const res = { json: vi.fn() };
    success(res, { id: 1 }, '登录成功');
    expect(res.json).toHaveBeenCalledWith({
      code: 200,
      msg: '登录成功',
      data: { id: 1 },
    });
  });

  test('fail 返回指定 code 与提示信息', () => {
    const res = { json: vi.fn() };
    fail(res, '用户名或密码错误', 400);
    expect(res.json).toHaveBeenCalledWith({
      code: 400,
      msg: '用户名或密码错误',
      data: {},
    });
  });
});
