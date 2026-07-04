import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  experimental: {
    bundledDev: true,
  },
  plugins: [vue()],
})
