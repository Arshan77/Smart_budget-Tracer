import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev: Vite proxies /api to the Express server so cookies are same-origin.
// Prod: the API serves the built dist/ from the same origin (set VITE_API_URL only if hosting separately).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
})
