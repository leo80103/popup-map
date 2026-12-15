import { HASHTAG, SITE_URL } from '../config'
import type { Draft } from '../types'
import { titleLine } from './summary'

/**
 * 產生貼文文案。每區賣什麼、有哪些商品都已經畫在圖片上，文案只放必要資訊：
 * 標題（活動・日期・場次）、使用者的留言、主題標籤與網址。
 * Threads 一篇只能有一個主題標籤，這裡只放 HASHTAG。
 */
export function buildCaption(draft: Draft): string {
  const parts: string[] = [`${titleLine(draft)} 現場狀況`]

  const note = draft.note.trim()
  if (note) parts.push(note)

  parts.push(`${HASHTAG}\n地圖產生器：${SITE_URL}`)
  return parts.join('\n\n')
}
