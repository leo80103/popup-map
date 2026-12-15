import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

/** 一組 Chip：上面一行小字標籤（例如「主角群」），下面自動換行排 Chip */
export function ChipGroup({ label, color, children, ...rest }: {
  label?: string
  /** 有給的話，標籤前面加一個這個顏色的圓點（對應地圖上同一組商品標籤的顏色） */
  color?: string
  children: ReactNode
  role?: string
  'aria-label'?: string
}) {
  return (
    <Box sx={{ mb: 1.25 }}>
      {label && (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.75, display: 'flex', alignItems: 'center', gap: 0.75 }}>
          {color && <Box component="span" aria-hidden sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />}
          {label}
        </Typography>
      )}
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }} {...rest}>
        {children}
      </Stack>
    </Box>
  )
}
