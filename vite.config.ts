import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // basicSsl：開發時改用 https://（自簽憑證）。
  // 分享選單、剪貼簿這些 API 只在 HTTPS 下能用；用 http://192.168.x.x 在手機上測會整個失效
  plugins: [react(), basicSsl()],
  // 對區網開放，手機連同一個 Wi-Fi 就能用 Network 網址打開
  server: { host: true },
})
