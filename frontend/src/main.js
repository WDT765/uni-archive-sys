import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
// 全局样式：统一配色变量（主色柔和蓝/成功绿/警告橙/危险红）、
// 按钮/弹窗/表格/表单控件基础样式（阶段5-1），全站生效
import './assets/css/global.css';

const app = createApp(App);
app.use(router);
app.mount('#app');
