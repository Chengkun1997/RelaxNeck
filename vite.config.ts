import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    host: true,
    // 启用 HTTPS 以便移动端可以访问摄像头
    // 注意：使用自签名证书，浏览器会提示不安全，需要手动确认
    https: false
  }
})
