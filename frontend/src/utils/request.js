// axios 请求封装：统一 baseURL、token 注入、响应解包与登录态失效处理
import axios from 'axios';

const TOKEN_KEY = 'token';
const TOKEN_EXPIRE_KEY = 'tokenExpire';
const USER_ROLE_KEY = 'userRole';
const USER_NAME_KEY = 'userName';

const request = axios.create({
  baseURL: '/api',
  timeout: 10000
});

/** 清除登录态：任何 401 或主动退出都调用，避免残留身份信息 */
export function clearLoginState() {
  [TOKEN_KEY, TOKEN_EXPIRE_KEY, USER_ROLE_KEY, USER_NAME_KEY,
   'currentUser', 'currentTeacher', 'studentWorkspace', 'studentName'].forEach((key) => {
    localStorage.removeItem(key);
  });
}

// 请求拦截器：所有请求自动携带 Bearer token
request.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 响应拦截器：后端统一 { code, msg, data }，成功时直接返回 data
request.interceptors.response.use(
  (response) => {
    const { code, msg, data } = response.data || {};
    if (code === 200) {
      return data;
    }
    if (code === 401) {
      clearLoginState();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(new Error(msg || '请求失败'));
  },
  (error) => {
    // HTTP 层 401（如网关直接返回）同样按登录失效处理
    if (error.response && error.response.status === 401) {
      clearLoginState();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default request;
