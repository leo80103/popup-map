import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ColorModeProvider } from './state/colorMode'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* 主題（日間／黑暗）與 MUI 的全域樣式都在 ColorModeProvider 裡 */}
    <ColorModeProvider>
      <App />
    </ColorModeProvider>
  </StrictMode>,
)
