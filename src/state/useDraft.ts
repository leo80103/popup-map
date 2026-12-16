import { useCallback } from 'react'
import { LEGACY_ZONE_IDS, parseSegmentId, segmentCount, segmentId, zoneById } from '../data/zones'
import type { Draft, Entry, MapComment, StatusId } from '../types'
import { defaultSession, todayInSite } from '../util/date'
import { useLocalStorage } from './useLocalStorage'

// 區塊 id 改過，舊版草稿不相容，所以換一個 key
const DRAFT_STORAGE_KEY = 'popup-map:draft:v2'

function emptyDraft(): Draft {
  return { date: todayInSite(), session: defaultSession(), zoneTitles: {}, entries: {}, splits: {}, comments: [], note: '' }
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
 * 把標註搬到另一個區塊 id，搬到同一區的內容合併；重複的標題／商品只留一個。用在：
 * - 平面圖改版後，舊區塊（例如分左右的後牆）的內容合併到新區塊，更新網站後資料不會不見
 * - 使用者把切段變少時，被拿掉的段合併到剩下的最後一段
 */
function remapZones<T>(byZone: Record<string, T[]>, key: (v: T) => string, target: (zoneId: string) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {}
  for (const [zoneId, list] of Object.entries(byZone)) {
    const to = target(zoneId)
    const merged = [...(out[to] ?? [])]
    for (const v of list) if (!merged.some((m) => key(m) === key(v))) merged.push(v)
    if (merged.length) out[to] = merged
  }
  return out
}

/** 舊版區塊 id 換成新版；超出目前段數的段，併到最後一段 */
function targetZoneId(zoneId: string, splits: Record<string, number>): string {
  const { baseId, k } = parseSegmentId(LEGACY_ZONE_IDS[zoneId] ?? zoneId)
  const base = zoneById(baseId)
  if (!base) return zoneId
  return segmentId(baseId, Math.min(k, segmentCount(splits, base)))
}

/** 註記跟著區塊搬；兩則搬到同一區時，文字接在一起，編號用前面那則的 */
function remapComments(comments: MapComment[], target: (zoneId: string) => string): MapComment[] {
  const out: MapComment[] = []
  for (const c of comments) {
    const zoneId = target(c.zoneId)
    const same = out.find((o) => o.zoneId === zoneId)
    if (same) same.text = [same.text, c.text].filter((t) => t.trim()).join('；')
    else out.push({ zoneId, text: c.text })
  }
  return out
}

function remapDraft(d: Draft, splits: Record<string, number>): Draft {
  const target = (zoneId: string) => targetZoneId(zoneId, splits)
  return {
    ...d,
    splits,
    zoneTitles: remapZones(d.zoneTitles, (t) => t, target),
    entries: remapZones(d.entries, (e: Entry) => e.item, target),
    comments: remapComments(d.comments, target),
  }
}

/** 只留下格式正確、區塊存在的註記 */
function reviveComments(saved: unknown): MapComment[] {
  if (!Array.isArray(saved)) return []
  return saved.filter((c): c is MapComment =>
    !!c && typeof c.zoneId === 'string' && typeof c.text === 'string' && !!zoneById(parseSegmentId(c.zoneId).baseId))
}

/** 只留下有效的切段設定（區塊存在、2 段以上） */
function reviveSplits(saved: Record<string, number> | undefined): Draft['splits'] {
  const out: Draft['splits'] = {}
  for (const [zoneId, n] of Object.entries(saved ?? {})) {
    const base = zoneById(zoneId)
    if (base && segmentCount({ [zoneId]: n }, base) > 1) out[zoneId] = segmentCount({ [zoneId]: n }, base)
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
  const revived = {
    ...fresh,
    zoneTitles: reviveZoneTitles(saved.zoneTitles),
    entries: saved.entries ?? {},
    comments: reviveComments(saved.comments),
    note: saved.note ?? '',
  }
  return remapDraft(revived, reviveSplits(saved.splits))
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

  /**
   * 把一個區塊平均切成 n 段（1 = 不切）。切多：原本的內容留在第 1 段。
   * 切少：被拿掉的段，內容併到剩下的最後一段（呼叫前由畫面先確認）。
   */
  const setSegments = useCallback(
    (baseId: string, n: number) => {
      setDraft((d) => {
        const splits = { ...d.splits }
        if (n > 1) splits[baseId] = n
        else delete splits[baseId]
        return remapDraft(d, splits)
      })
    },
    [setDraft],
  )

  /**
   * 改某區的註記：已經有就改文字（編號不變），沒有就加在最後（編號最大）。
   * 打字中途清成空字串也先留著，免得編號跳來跳去；沒有字的註記不會畫出來。
   */
  const setComment = useCallback(
    (zoneId: string, text: string) => {
      setDraft((d) => {
        const exists = d.comments.some((c) => c.zoneId === zoneId)
        const comments = exists
          ? d.comments.map((c) => (c.zoneId === zoneId ? { ...c, text } : c))
          : [...d.comments, { zoneId, text }]
        return { ...d, comments }
      })
    },
    [setDraft],
  )

  const removeComment = useCallback(
    (zoneId: string) => setDraft((d) => ({ ...d, comments: d.comments.filter((c) => c.zoneId !== zoneId) })),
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

  return { draft, setSegments, setComment, removeComment, upsertEntries, removeEntry, toggleZoneTitle, removeTitleEverywhere, setField, reset }
}
