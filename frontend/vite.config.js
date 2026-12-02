import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  css: {
    preprocessorOptions: {
      scss: {
        silenceDeprecations: ['legacy-js-api'],
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:4000',
        changeOrigin: true,
      },
      '/uploads': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:4000',
        changeOrigin: true,
      },
    },
    watch: {
      ignored: [
        '**/dist/**',
        '**/node_modules/**',
        '**/.git/**',
        '**/uploads/**',
        '**/storage/**',
        '**/coverage/**',
        '**/qa-artifacts/**',
        '**/backend/tmp/**',
        '**/playwright-report/**',
        '**/test-results/**',
      ],
    },
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          // Keep optional heavy libs isolated (loaded only with their consumers).
          if (id.includes('xlsx')) return 'xlsx';
          if (id.includes('framer-motion')) return 'framer-motion';
          if (id.includes('react-icons')) return 'react-icons';
          if (id.includes('recharts')) return 'recharts';
          // Do NOT force lucide-react into a shared preloaded chunk — that pulled
          // every used icon into the initial modulepreload graph. Let Rollup
          // tree-shake icons into the chunks that import them.
          if (id.includes('@tanstack')) return 'tanstack-query';
          if (id.includes('react-router')) return 'react-router';
          if (id.includes('i18next') || id.includes('react-i18next')) return 'i18n';
          if (id.includes('react-dom') || /[/\\]react[/\\]/.test(id)) return 'react-vendor';
        },
      },
    },
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom', '@tanstack/react-query'],
  },
});
