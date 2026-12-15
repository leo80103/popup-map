import { useCallback } from 'react'
import { LEGACY_ZONE_IDS } from '../data/zones'
import type { Draft, Entry, StatusId } from '../types'
import { defaultSession, todayInSite } from '../util/date'
import { useLocalStorage } from './useLocalStorage'

// 區塊 id 改過，舊版草稿不相容，所以換一個 key
const DRAFT_STORAGE_KEY = 'popup-map:draft:v2'

function emptyDraft(): Draft {
  return { date: todayInSite(), session: defaultSession(), zoneTitles: {}, entries: {}, note: '' }
}

/** 舊版草稿一區只存一個標題字串，讀進來時轉成陣列 */
function reviveZoneTitles(saved: Record<string, string | string[]> | undefined): Draft['zoneTitles'] {
  const out: Draft['zoneTitles'] = {}
  for (const [zoneId, t] of Object.entries(saved ?? {})) {
    const list = Array.isArray(t) ? t : [t]
    if (list.length) out[zoneId] = list
  }
  return out
}

/**
 * 平面圖改版後，舊區塊（例如分左右的後牆）的內容合併到新區塊，
 * 已經標好的人更新網站後資料不會不見；重複的標題／商品只留一個。
 */
function migrateZones<T>(byZone: Record<string, T[]>, key: (v: T) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {}
  for (const [zoneId, list] of Object.entries(byZone)) {
    const target = LEGACY_ZONE_IDS[zoneId] ?? zoneId
    const merged = [...(out[target] ?? [])]
    for (const v of list) if (!merged.some((m) => key(m) === key(v))) merged.push(v)
    if (merged.length) out[target] = merged
  }
  return out
}

/**
 * 打開頁面時，日期和梯次一律重設成「今天、現在這個小時」。
 * 同一天的標註保留（不定時補貨時可以接著改）；隔天打開就從空白開始。
 */
function reviveDraft(saved: Draft): Draft {
  const fresh = emptyDraft()
  if (saved.date !== fresh.date) return fresh
  return {
    ...fresh,
    zoneTitles: migrateZones(reviveZoneTitles(saved.zoneTitles), (t) => t),
    entries: migrateZones(saved.entries ?? {}, (e: Entry) => e.item),
    note: saved.note ?? '',
  }
}

export function useDraft() {
  const [draft, setDraft] = useLocalStorage<Draft>(DRAFT_STORAGE_KEY, emptyDraft, reviveDraft)

  /** 在某區加入商品；同一區已有同名商品時改成新狀態 */
  const upsertEntries = useCallback(
    (zoneId: string, items: string[], status: StatusId) => {
      setDraft((d) => {
        const list = [...(d.entries[zoneId] ?? [])]
        for (const item of items) {
          const i = list.findIndex((e) => e.item === item)
          if (i >= 0) list[i] = { item, status }
          else list.push({ item, status })
        }
        return { ...d, entries: { ...d.entries, [zoneId]: list } }
      })
    },
    [setDraft],
  )

  const removeEntry = useCallback(
    (zoneId: string, item: string) => {
      setDraft((d) => {
        const list = (d.entries[zoneId] ?? []).filter((e: Entry) => e.item !== item)
        const entries = { ...d.entries }
        if (list.length) entries[zoneId] = list
        else delete entries[zoneId]
        return { ...d, entries }
      })
    },
    [setDraft],
  )

  /** 切換這一層「賣什麼」（可複選）：沒選就加進去、已選就拿掉；全拿掉就清空這區的標題 */
  const toggleZoneTitle = useCallback(
    (zoneId: string, title: string) => {
      setDraft((d) => {
        const current = d.zoneTitles[zoneId] ?? []
        const next = current.includes(title) ? current.filter((t) => t !== title) : [...current, title]
        const zoneTitles = { ...d.zoneTitles }
        if (next.length) zoneTitles[zoneId] = next
        else delete zoneTitles[zoneId]
        return { ...d, zoneTitles }
      })
    },
    [setDraft],
  )

  /** 自訂類型被刪掉時，所有區塊也一起拿掉這個標題 */
  const removeTitleEverywhere = useCallback(
    (title: string) => {
      setDraft((d) => {
        const zoneTitles: Draft['zoneTitles'] = {}
        for (const [zoneId, list] of Object.entries(d.zoneTitles)) {
          const next = list.filter((t) => t !== title)
          if (next.length) zoneTitles[zoneId] = next
        }
        return { ...d, zoneTitles }
      })
    },
    [setDraft],
  )

  const setField = useCallback(
    <K extends 'date' | 'session' | 'note'>(key: K, value: Draft[K]) => {
      setDraft((d) => ({ ...d, [key]: value }))
    },
    [setDraft],
  )

  /** 清空標註，日期與梯次重設為現在 */
  const reset = useCallback(() => setDraft(emptyDraft()), [setDraft])

  return { draft, upsertEntries, removeEntry, toggleZoneTitle, removeTitleEverywhere, setField, reset }
}
