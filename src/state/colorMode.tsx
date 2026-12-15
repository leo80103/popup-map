import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { useMemo, type ReactNode } from 'react'
import type { ColorMode } from '../map/layout'
import { createAppTheme } from '../theme'
import { ColorModeContext } from './colorModeContext'
import { useLocalStorage } from './useLocalStorage'

// 日間／黑暗模式：預設日間，使用者切換後記在瀏覽器裡，下次打開還是同一種。

export function ColorModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useLocalStorage<ColorMode>(
    'popup-map:color-mode',
    () => 'light',
    (saved) => (saved === 'dark' ? 'dark' : 'light'),
  )
  const theme = useMemo(() => createAppTheme(mode), [mode])
  const value = useMemo(() => ({ mode, toggle: () => setMode((m) => (m === 'dark' ? 'light' : 'dark')) }), [mode, setMode])

  return (
    <ColorModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        {/* CssBaseline：MUI 的全域重設（背景色、字型、box-sizing）；enableColorScheme 讓捲動軸、表單也跟著深淺色 */}
        <CssBaseline enableColorScheme />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  )
}
