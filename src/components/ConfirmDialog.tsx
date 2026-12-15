import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import { useState } from 'react'

interface Pending {
  message: string
  confirmLabel: string
  onConfirm: () => void
}

/**
 * 取代瀏覽器的 confirm()：外觀跟網站一致。
 * 用法：const [ask, dialog] = useConfirm()；ask('確定？', '刪除', () => …)；把 dialog 放進畫面。
 */
export function useConfirm() {
  const [pending, setPending] = useState<Pending | null>(null)
  const close = () => setPending(null)

  const ask = (message: string, confirmLabel: string, onConfirm: () => void) =>
    setPending({ message, confirmLabel, onConfirm })

  const dialog = (
    <Dialog open={!!pending} onClose={close} fullWidth maxWidth="xs">
      <DialogContent>
        <DialogContentText color="text.primary">{pending?.message}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} color="inherit">取消</Button>
        <Button
          variant="contained" color="error"
          onClick={() => { pending?.onConfirm(); close() }}
        >
          {pending?.confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )

  return [ask, dialog] as const
}
