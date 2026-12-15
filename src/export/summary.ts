import { ZONES } from '../data/zones'
import type { Draft, Zone } from '../types'
import { formatDateLabel } from '../util/date'
import { zoneTitleText } from '../util/zoneTitle'
import { EVENT_TITLE } from '../config'

export interface ZoneSummary {
  zone: Zone
  /** 使用者標的「賣什麼」，沒標就是 undefined */
  title: string | undefined
  /** 這區標的商品名稱（照加入順序） */
  items: string[]
}

/** 把草稿整理成「每區 → 商品清單」；只列出有標註的區塊 */
export function summarize(draft: Draft): ZoneSummary[] {
  return ZONES.flatMap((zone) => {
    const entries = draft.entries[zone.id] ?? []
    const title = zoneTitleText(draft, zone.id)
    if (!entries.length && !title) return []
    return [{ zone, title, items: entries.map((e) => e.item) }]
  })
}

/** 文案裡的區塊名稱：「A4色紙（中島 左1・前層）」；沒標賣什麼就只寫位置 */
export function zoneHeading({ zone, title }: ZoneSummary): string {
  return title ? `${title}（${zone.name}）` : zone.name
}

export function titleLine(draft: Draft): string {
  return `《${EVENT_TITLE}》${formatDateLabel(draft.date)} ${draft.session} 場`
}
