import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  // 部署在 /admin/ 子路径下
  base: '/admin/',
  server: {
    host: '127.0.0.1',
    port: 5180,
    // Windows 上 fs 事件与编辑器临时文件会导致 EBUSY / 崩溃，改用轮询
    watch: {
      usePolling: true,
      interval: 400,
      ignored: ['**/.DS_Store', '**/*.tmp', '**/.*.tmpdir/**', '**/*.tmpdir/**'],
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
    },
  },
});
