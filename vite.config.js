import { defineConfig } from 'vite';
import { resolve } from 'path';
export default defineConfig({
  build: { target: 'es2020', chunkSizeWarningLimit: 900, rollupOptions: { input: { main: resolve(__dirname, 'index.html'), mock: resolve(__dirname, 'mock.html') } } },
});
