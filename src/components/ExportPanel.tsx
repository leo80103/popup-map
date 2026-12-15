import { useEffect, useMemo, useState } from 'react'
import { buildCaption } from '../export/caption'
import { renderImage } from '../export/renderImage'
import type { Draft } from '../types'

interface Props {
  draft: Draft
}

const PREVIEW_DEBOUNCE_MS = 250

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

  const flash = (text: string) => {
    setMessage(text)
    setTimeout(() => setMessage(''), 2500)
  }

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

  const download = () => {
    if (!previewUrl) return
    const a = document.createElement('a')
    a.href = previewUrl
    a.download = fileName
    a.click()
  }

  return (
    <section className="panel">
      <h2 className="panel__title">預覽與分享</h2>
      {previewUrl
        ? <img className="preview" src={previewUrl} alt="要分享的地圖圖片預覽" />
        : <div className="preview preview--loading">產生中…</div>}

      <div className="export-actions">
        {canShareFile && <button type="button" className="btn btn--primary" onClick={share}>分享到 Threads…</button>}
        <button type="button" className={`btn ${canShareFile ? '' : 'btn--primary'}`} onClick={download} disabled={!previewUrl}>
          下載圖片
        </button>
        <button type="button" className="btn" onClick={copyCaption}>複製文案</button>
      </div>
      {message && <p className="flash" role="status">{message}</p>}

      <textarea className="caption" value={caption} readOnly rows={8} aria-label="貼文文案" />
      <p className="hint">發文前可以在最上面加一句自己的話，看起來才不像機器人洗版。</p>
    </section>
  )
}
