/// <reference types="vitest" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
    server: {
      port: 5173,
      // In development, /api is proxied to the Express server so cookies are same-site.
      proxy: { '/api': { target: env.DEV_API_TARGET || 'http://127.0.0.1:5000', changeOrigin: true } },
    },
    test: { globals: true, environment: 'jsdom', setupFiles: ['src/test/setup.ts'], css: false },
  };
});
