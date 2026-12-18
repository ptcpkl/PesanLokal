import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), '')
  const port = Number(env.CLIENT_PORT || 5173)
  const target = env.API_PROXY_TARGET || 'http://localhost:5000'
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('CLIENT_PORT harus berupa nomor port 1–65535.')
  const url = new URL(target)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('API_PROXY_TARGET harus berupa URL HTTP/HTTPS tanpa kredensial.')
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port,
      strictPort: true,
      // izinkan import dari ../shared (mesin pencarian pintar dipakai bersama dengan server)
      fs: { allow: ['..'] },
      // request /api diteruskan ke Express agar bebas masalah CORS saat dev
      proxy: {
        '/api': target,
      },
    },
  }
})
