import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    minify: 'terser',
    cssMinify: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'ui-vendor': ['lucide-react'],
          'map-vendor': ['leaflet', 'leaflet.heat']
        }
      }
    }
  },
  server: {
    port: 3000,
    strictPort: false
  },
  preview: {
    port: 4173
  }
})
