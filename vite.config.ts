import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 對區網開放，手機連同一個 Wi-Fi 就能用 Network 網址打開
  server: { host: true },
})
