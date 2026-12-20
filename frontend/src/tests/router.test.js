import { describe, test, expect, beforeEach } from 'vitest';
import router from '../router';

beforeEach(() => {
  localStorage.clear();
  router.push('/');
  return router.isReady();
});

describe('路由登录守卫', () => {
  test('未登录访问 /archive 时跳转登录页', async () => {
    await router.push('/archive');
    expect(router.currentRoute.value.path).toBe('/login');
  });

  test('已登录访问 /archive 时放行', async () => {
    localStorage.setItem('isLogin', '1');
    await router.push('/archive');
    expect(router.currentRoute.value.path).toBe('/archive');
  });

  test('访问 /login 直接放行', async () => {
    await router.push('/login');
    expect(router.currentRoute.value.path).toBe('/login');
  });
});
