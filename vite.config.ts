import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  root: 'client',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3456',
      '/mcp': 'http://localhost:3456',
      '/openapi.json': 'http://localhost:3456',
      '/health': 'http://localhost:3456',
    },
  },
});
