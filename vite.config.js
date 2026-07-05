import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'path'

// Hermes Studio Local: standard Vite/React build, no Base44 plugin.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
