import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

/** 一組 Chip：上面一行小字標籤（例如「主角群」），下面自動換行排 Chip */
export function ChipGroup({ label, children, ...rest }: { label?: string; children: ReactNode; role?: string; 'aria-label'?: string }) {
  return (
    <Box sx={{ mb: 1.25 }}>
      {label && <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.75 }}>{label}</Typography>}
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }} {...rest}>
        {children}
      </Stack>
    </Box>
  )
}
