/**
 * vite.config.js — Vite 打包与开发配置（阶段5-5 优化版）
 *
 * 打包要点：
 * - base: './' 使用相对路径引用资源，修复打包后刷新/直接打开 dist 内 index.html
 *   时 js/css/图片 404 的问题（打包产物可直接静态预览）
 * - build.drop 通过 esbuild 移除 console/debugger，答辩打包产物干净
 * - mock 数据（src/mock）随源码打包，打包产物保留完整演示数据，可脱离后端预览
 */
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  // vue 单文件组件支持
  plugins: [vue()],

  // @ 别名指向 src：与源码中 '@/mock/...' '@/...' 导入写法保持一致，打包不报错
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },

  // 相对路径打包：dist 内 index.html 使用 ./assets/... 引用资源，
  // 静态预览（如直接双击 index.html 或任意静态服务器）不 404
  base: './',

  esbuild: {
    // 打包时移除 console / debugger（答辩产物干净，不影响开发环境）
    drop: ['console', 'debugger']
  },

  build: {
    outDir: 'dist',               // 产物目录
    assetsDir: 'assets',          // 静态资源子目录
    sourcemap: false,             // 打包不生成 sourcemap，减小体积
    chunkSizeWarningLimit: 1000,  // 提示阈值放宽，避免演示项目误报警告
    rollupOptions: {
      output: {
        // 代码分割：vue / vue-router 单独拆包，利于缓存
        manualChunks: {
          vue: ['vue', 'vue-router']
        }
      }
    }
  },

  server: {
    port: 5173,
    // 开发环境代理：所有 /api 请求转发到后端，避免跨域
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    }
  }
});
