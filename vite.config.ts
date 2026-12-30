import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
        changeOrigin: true,
      },
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('framer-motion')) return 'vendor-motion';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('libphonenumber-js')) return 'vendor-phone';
            if (id.includes('socket.io-client')) return 'vendor-socket';
            return 'vendor';
          }
          if (id.includes('/src/data/libraries/easyDsaLibrary')) return 'data-dsa-easy';
          if (id.includes('/src/data/libraries/mediumDsaLibrary')) return 'data-dsa-medium';
          if (id.includes('/src/data/libraries/hardDsaLibrary')) return 'data-dsa-hard';
          if (id.includes('/src/data/dsaParagraphPool')) return 'data-dsa-pool';
          return undefined;
        },
      },
    },
  },
});
