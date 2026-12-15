import { HASHTAG, SITE_URL } from '../config'
import type { Draft } from '../types'
import { summarize, titleLine, zoneHeading } from './summary'

/**
 * 產生貼文文案。圖片裡的字搜尋不到，文案裡的字搜尋得到，所以商品要寫成文字。
 * Threads 一篇只能有一個主題標籤，這裡只放 HASHTAG。
 */
export function buildCaption(draft: Draft): string {
  const parts: string[] = [`${titleLine(draft)} 現場狀況`]

  const note = draft.note.trim()
  if (note) parts.push(note)

  const zones = summarize(draft).filter((z) => z.items.length > 0)
  if (zones.length) {
    parts.push(
      zones
        .map((z) => `【${zoneHeading(z)}】\n${z.items.join('、')}`)
        .join('\n\n'),
    )
  }

  parts.push(`${HASHTAG}\n地圖產生器：${SITE_URL}`)
  return parts.join('\n\n')
}
