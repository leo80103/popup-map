import { createTheme, type PaletteOptions } from '@mui/material/styles'
import type { ColorMode } from './map/layout'

// 整個網站的外觀都在這裡。分日間（預設）與黑暗兩組配色；
// 平面圖與匯出圖片的顏色在 src/map/layout.ts 的 MAP_PALETTES，兩邊的值要一起調。
const PALETTES: Record<ColorMode, PaletteOptions> = {
  // 日間：米白底、深棕字，金色調深一點，白底上的金色字才看得清楚
  light: {
    mode: 'light',
    primary: { main: '#a8790c', contrastText: '#ffffff' },
    background: { default: '#f7f3ea', paper: '#fffdf7' },
    text: { primary: '#2b2418', secondary: '#6f6450' },
    divider: '#e3dac6',
  },
  // 黑暗：深紫底、金色主色
  dark: {
    mode: 'dark',
    primary: { main: '#e0b84a', contrastText: '#1d1830' },
    background: { default: '#17142a', paper: '#221e3a' },
    text: { primary: '#ece8ff', secondary: '#9c95c4' },
    divider: '#3d3765',
  },
}

export function createAppTheme(mode: ColorMode) {
  return createTheme({
    palette: PALETTES[mode],
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif',
      h1: { fontSize: '1.35rem', fontWeight: 700 },
      h2: { fontSize: '1.15rem', fontWeight: 700 },
      // 面板標題（場次、預覽與分享…）：小一點的灰字
      overline: { fontSize: '0.95rem', fontWeight: 600, letterSpacing: 0, lineHeight: 1.5, textTransform: 'none' },
    },
    components: {
      // 中文按鈕不要全大寫；手機上按鈕至少 44px 高比較好按
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { textTransform: 'none', minHeight: 44, fontWeight: 700 } },
      },
      MuiPaper: {
        defaultProps: { variant: 'outlined' },
        styleOverrides: { root: { backgroundImage: 'none' } },
      },
    },
  })
}
