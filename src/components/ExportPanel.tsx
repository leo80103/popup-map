import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Snackbar from '@mui/material/Snackbar'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useEffect, useMemo, useState } from 'react'
import { buildCaption } from '../export/caption'
import { renderImage } from '../export/renderImage'
import type { Draft } from '../types'
import { Section } from './Section'

interface Props {
  draft: Draft
}

const PREVIEW_DEBOUNCE_MS = 250

/** 手機（觸控為主的裝置）。用來決定「存到相簿」還是「下載圖片」 */
const isTouchDevice = () => window.matchMedia('(pointer: coarse)').matches

export function ExportPanel({ draft }: Props) {
  const caption = useMemo(() => buildCaption(draft), [draft])
  const [blob, setBlob] = useState<Blob | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  // 標註一改就重畫預覽圖；稍微延遲，避免連點時一直重畫
  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      const b = await renderImage(draft)
      if (cancelled) return
      setBlob(b)
      setPreviewUrl((old) => {
        if (old) URL.revokeObjectURL(old)
        return URL.createObjectURL(b)
      })
    }, PREVIEW_DEBOUNCE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [draft])

  const fileName = `popup-map-${draft.date}-${draft.session.replace(':', '')}.png`
  const file = blob ? new File([blob], fileName, { type: 'image/png' }) : null
  const canShareFile = !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })

  // 手機上「下載」會存進「檔案」App 而不是相簿，所以改走分享選單（iPhone 會有「儲存影像」）
  const saveToPhotos = canShareFile && isTouchDevice()

  const flash = (text: string) => setMessage(text)

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption)
      flash('文案已複製')
    } catch {
      flash('複製失敗，請手動選取下方文字')
    }
  }

  // 有些 App 接收分享時只收圖片、不收文字，所以分享的同時也把文案放進剪貼簿
  const share = async () => {
    if (!file) return
    navigator.clipboard?.writeText(caption).catch(() => {})
    try {
      await navigator.share({ files: [file], text: caption })
      flash('文案也已複製，發文時貼上即可')
    } catch (e) {
      if ((e as Error).name !== 'AbortError') flash('分享失敗，請改用下載圖片')
    }
  }

  /**
   * 存到相簿：分享時只帶圖片、不帶文字，iPhone 的分享選單才會出現「儲存影像」（存進照片 App）；
   * Android 會出現「儲存到裝置」或直接交給相簿 App。
   */
  const savePhoto = async () => {
    if (!file) return
    try {
      await navigator.share({ files: [file] })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        flash('沒辦法開啟儲存選單，改用下載')
        download()
      }
    }
  }

  const download = () => {
    if (!previewUrl) return
    const a = document.createElement('a')
    a.href = previewUrl
    a.download = fileName
    a.click()
  }

  return (
    <Section title="預覽與分享">
      {previewUrl
        ? (
          <Box
            component="img" src={previewUrl} alt="要分享的地圖圖片預覽"
            sx={{ width: '100%', height: 'auto', display: 'block', borderRadius: 1, border: 1, borderColor: 'divider' }}
          />
        )
        : (
          // 圖片高度會隨標註變長；只有「產生中」的佔位框用 4:5
          <Box sx={{ aspectRatio: '4 / 5', display: 'grid', placeItems: 'center', borderRadius: 1, border: 1, borderColor: 'divider' }}>
            <Stack sx={{ alignItems: 'center', gap: 1, color: 'text.secondary' }}>
              <CircularProgress size={28} />
              產生中…
            </Stack>
          </Box>
        )}

      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, mt: 1.5, '& > *': { flex: '1 1 auto' } }}>
        {canShareFile && <Button variant="contained" onClick={share}>分享到 Threads…</Button>}
        {saveToPhotos
          ? <Button variant="outlined" onClick={savePhoto} disabled={!file}>存到相簿</Button>
          : (
            <Button variant={canShareFile ? 'outlined' : 'contained'} onClick={download} disabled={!previewUrl}>
              下載圖片
            </Button>
          )}
        <Button variant="outlined" color="inherit" onClick={copyCaption}>複製文案</Button>
      </Stack>
      {saveToPhotos && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          iPhone：按「存到相簿」後選「儲存影像」。也可以長按上面的預覽圖 →「加入照片」。
        </Typography>
      )}

      <TextField
        multiline fullWidth minRows={6} value={caption} sx={{ mt: 1.5 }}
        slotProps={{ htmlInput: { readOnly: true, 'aria-label': '貼文文案' } }}
      />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        上面填的留言會放進文案；發文前也可以再改，加點自己的話才不像機器人洗版。
      </Typography>

      <Snackbar
        open={!!message} message={message} autoHideDuration={2500}
        onClose={() => setMessage('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Section>
  )
}
