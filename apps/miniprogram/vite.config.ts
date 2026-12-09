import { defineConfig } from 'vite';
import uni from '@dcloudio/vite-plugin-uni';

export default defineConfig({
  plugins: [uni()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    // Windows 上 fs 事件与编辑器临时文件会导致 EBUSY / HMR 失效，改用轮询
    watch: {
      usePolling: true,
      interval: 400,
      ignored: ['**/.DS_Store', '**/*.tmp', '**/.*.tmpdir/**', '**/*.tmpdir/**'],
    },
  },
});
