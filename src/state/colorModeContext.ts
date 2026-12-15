import { createContext, useContext } from 'react'
import type { ColorMode } from '../map/layout'

// 跟 ColorModeProvider（colorMode.tsx）分開放：元件檔只匯出元件，Vite 的熱更新才會正常
export const ColorModeContext = createContext<{ mode: ColorMode; toggle: () => void }>({ mode: 'light', toggle: () => {} })

/** 切換日間／黑暗模式用；只要「讀」目前模式的話，用 MUI 的 useTheme().palette.mode 就好 */
export const useColorMode = () => useContext(ColorModeContext)
