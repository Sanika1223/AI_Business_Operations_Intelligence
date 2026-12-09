
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/predict': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true
      },
      '/health': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true
      },
      '/history': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true
      },
      '/recommendations': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true
      }, 
      '/business-insights': {
  target: 'http://127.0.0.1:8000',
  changeOrigin: true
},
'/business-filter-options': {
  target: 'http://127.0.0.1:8000',
  changeOrigin: true
},
    }
  }
})