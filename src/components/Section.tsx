import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

/** 一般的面板：外框卡片 + 灰色小標題（場次、預覽與分享…） */
export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <Paper component="section" sx={{ p: 2, mb: 2 }}>
      {title && <SectionTitle>{title}</SectionTitle>}
      {children}
    </Paper>
  )
}

export function SectionTitle({ children, first = true }: { children: ReactNode; first?: boolean }) {
  return (
    <Typography variant="overline" component="h2" color="text.secondary" sx={{ display: 'block', mb: 1.25, mt: first ? 0 : 2 }}>
      {children}
    </Typography>
  )
}
