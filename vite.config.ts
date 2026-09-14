import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/foo/',
  experimental: {
    bundledDev: true,
  },
})
