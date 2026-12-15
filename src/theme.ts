import { createTheme } from '@mui/material/styles'

// 整個網站的外觀都在這裡：深紫底、金色主色。元件的預設樣式也在這裡統一調整
export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#e0b84a', contrastText: '#1d1830' },
    background: { default: '#17142a', paper: '#221e3a' },
    text: { primary: '#ece8ff', secondary: '#9c95c4' },
    divider: '#3d3765',
  },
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
