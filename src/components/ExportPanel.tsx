import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Snackbar from '@mui/material/Snackbar'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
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
  // 匯出圖片的配色跟著目前的日間／黑暗模式，看到什麼就分享什麼
  const mode = useTheme().palette.mode

  // 標註一改就重畫預覽圖；稍微延遲，避免連點時一直重畫
  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      const b = await renderImage(draft, mode)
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
  }, [draft, mode])

  const fileName = `popup-map-${draft.date}-${draft.session.replace(':', '')}.png`
  const file = blob ? new File([blob], fileName, { type: 'image/png' }) : null
  const canShareFile = !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })

  // 手機上「下載」會存進「檔案」App 而不是相簿，所以手機一律改成「存到相簿」（走分享選單，iPhone 會有「儲存影像」）
  const isMobile = isTouchDevice()
  /** 瀏覽器開不了分享選單時（例如用 http:// 開的網址）的退路：iPhone／Android 都可以長按圖片存進相簿 */
  const LONG_PRESS_HINT = '請長按上方預覽圖 →「加入照片」存到相簿'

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
    if (!canShareFile) {
      flash(`這個瀏覽器開不了分享選單。${LONG_PRESS_HINT}，再到 Threads 發文`)
      return
    }
    navigator.clipboard?.writeText(caption).catch(() => {})
    try {
      await navigator.share({ files: [file], text: caption })
      flash('文案也已複製，發文時貼上即可')
    } catch (e) {
      if ((e as Error).name !== 'AbortError') flash(isMobile ? `分享失敗。${LONG_PRESS_HINT}` : '分享失敗，請改用下載圖片')
    }
  }

  /**
   * 存到相簿：分享時只帶圖片、不帶文字，iPhone 的分享選單才會出現「儲存影像」（存進照片 App）；
   * Android 會出現「儲存到裝置」或直接交給相簿 App。
   */
  const savePhoto = async () => {
    if (!file) return
    if (!canShareFile) {
      flash(LONG_PRESS_HINT)
      return
    }
    try {
      await navigator.share({ files: [file] })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') flash(`沒辦法開啟儲存選單。${LONG_PRESS_HINT}`)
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

      {/* 手機：分享／存到相簿／複製文案；電腦：分享（瀏覽器支援才顯示）／下載圖片／複製文案 */}
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, mt: 1.5, '& > *': { flex: '1 1 auto' } }}>
        {(isMobile || canShareFile) && <Button variant="contained" onClick={share} disabled={!file}>分享</Button>}
        {isMobile
          ? <Button variant="outlined" onClick={savePhoto} disabled={!file}>存到相簿</Button>
          : (
            <Button variant={canShareFile ? 'outlined' : 'contained'} onClick={download} disabled={!previewUrl}>
              下載圖片
            </Button>
          )}
        <Button variant="outlined" color="inherit" onClick={copyCaption}>複製文案</Button>
      </Stack>
      {isMobile && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          「分享」可以選 Threads、IG 等 App，文案會同時複製好，發文時貼上即可。
          「存到相簿」在 iPhone 選「儲存影像」；也可以長按上面的預覽圖 →「加入照片」。
        </Typography>
      )}

      <TextField
        multiline fullWidth minRows={6} value={caption} sx={{ mt: 1.5 }}
        slotProps={{ htmlInput: { readOnly: true, 'aria-label': '貼文文案' } }}
      />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        上面填的留言會放進文案，發文前也可以再改。
      </Typography>

      <Snackbar
        open={!!message} message={message} autoHideDuration={4000}
        onClose={() => setMessage('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Section>
  )
}
