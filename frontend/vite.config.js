import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      },
      '/overlays': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      },
      '/healthbar': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      },
      '/top4': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      },
      '/uploads': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      },
      '/ws': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
        ws: true,
        configure: (proxy) => {
          proxy.on('proxyReqWs', (_proxyReq, _req, socket) => {
            queueMicrotask(() => {
              const listeners = socket.listeners('error');
              socket.removeAllListeners('error');
              socket.on('error', (err) => {
                if (err && (err.code === 'ECONNABORTED' || err.code === 'ECONNRESET' || err.code === 'EPIPE')) return;
                for (const fn of listeners) fn.call(socket, err);
              });
            });
          });
        }
      }
    }
  },
  preview: {
    port: 5173,
    host: '0.0.0.0',
    allowedHosts: true
  }
})
