import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const backendUrl = process.env.VITE_API_BASE_URL ?? 'http://localhost:8000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('/node_modules/three/') || id.includes('/node_modules/@react-three/')) {
            return 'three-globe'
          }
          if (
            id.includes('/node_modules/recharts/') ||
            id.includes('/node_modules/reactflow/') ||
            id.includes('/node_modules/@reactflow/')
          ) {
            return 'charts'
          }
          if (id.includes('/node_modules/d3-geo/') || id.includes('/node_modules/topojson-client/')) {
            return 'geo'
          }
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/react-router-dom/') ||
            id.includes('/node_modules/react-router/')
          ) {
            return 'react-vendor'
          }
          return undefined
        },
      },
    },
  },
  server: {
    host: true,
    proxy: {
      // '^/api/' (not '/api') so SPA routes like /api-docs aren't swallowed by the proxy
      '^/api/': {
        target: backendUrl,
        changeOrigin: true,
      },
      '/ws': {
        target: backendUrl,
        ws: true,
      }
    }
  }
})
