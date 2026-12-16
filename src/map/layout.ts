// 平面圖的配色與版面計算：網頁上的 SVG 和匯出圖片的 canvas 共用同一份計算結果，兩邊才會長得一樣

import { itemColor, sortByGroup } from '../data/tags'
import { arrangeZones, distributeHeights, segmentCount, splitZone, splitsVertically, stackedHeight, type MapGeometry } from '../data/zones'
import type { Draft, Entry, Zone } from '../types'
import { zoneTitleText } from '../util/zoneTitle'

export type ColorMode = 'light' | 'dark'

/** 平面圖與匯出圖片用的顏色；網頁其他部分的顏色在 src/theme.ts（兩邊的值要一起調） */
export interface MapColors {
  /** 整張匯出圖片的底色（跟網頁背景同色） */
  background: string
  floor: string
  wall: string
  zone: string
  zoneTagged: string
  /** 還沒點過、沒設定的櫃位用這個中性框線色 */
  zoneStroke: string
  /** 點選中或設定過的櫃位框線 */
  zoneActive: string
  text: string
  textMuted: string
  pillText: string
  aisle: string
  queue: string
  /** 圖片上的金色字（場次、hashtag） */
  accent: string
  /** 註記編號圖釘：紅底白字，在金黃色的櫃位上也看得出來 */
  pin: string
  pinText: string
  /** 滑鼠移到櫃位上時的亮度變化：深色底變亮、淺色底變暗才看得出來 */
  hoverBrightness: number
}

export const MAP_PALETTES: Record<ColorMode, MapColors> = {
  // 日間（預設）：米白底、淡黃櫃位、深棕字，參考現場平面圖的配色
  light: {
    background: '#f7f3ea',
    floor: '#fffdf7',
    wall: '#d8ccb0',
    zone: '#f3eee2',
    zoneTagged: '#fbe7a8',
    zoneStroke: '#d2c4a4',
    zoneActive: '#c08a10',
    text: '#2b2418',
    textMuted: '#8a7d63',
    pillText: '#15121f',
    aisle: '#ab9d7f',
    queue: '#b07d0c',
    accent: '#a8790c',
    pin: '#e0403f',
    pinText: '#ffffff',
    hoverBrightness: 0.95,
  },
  // 黑暗：深紫底、金色
  dark: {
    background: '#17142a',
    floor: '#24203a',
    wall: '#4a4470',
    zone: '#3a3460',
    zoneTagged: '#463d7c',
    zoneStroke: '#5d5690',
    zoneActive: '#e0b84a',
    text: '#ece8ff',
    textMuted: '#8f88b8',
    pillText: '#15121f',
    aisle: '#7a73a8',
    queue: '#e0b84a',
    accent: '#e0b84a',
    pin: '#f0524f',
    pinText: '#ffffff',
    hoverBrightness: 1.25,
  },
}

export const FONT_FAMILY = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif'

const PAD = 8
const TITLE_SIZE = 26
// 窄的區塊（牆櫃、中島側面）標題縮小一點，四個字的「原畫掛軸」才不會被切成兩行
const NARROW_TITLE_SIZE = 20
const NARROW_ZONE_W = 150
/** 單一品項（例如「拍立得盲抽」）一行放不下時，標題最多縮到這麼小，再不夠才逐字折 */
const MIN_TITLE_SIZE = 15
const PLACEHOLDER_SIZE = 18
export const PILL_SIZE = 22
export const PILL_WEIGHT = 600
const PILL_H = 32
export const PILL_RADIUS = PILL_H / 2
/** 膠囊裡折行時，每多一行加高多少 */
const PILL_LINE_H = 26
const PILL_GAP = 6
const PILL_PAD_X = 8
/** 註記編號圖釘的半徑與字級 */
export const PIN_R = 22
export const PIN_FONT_SIZE = 26

export const fontSpec = (size: number, weight = 400) => `${weight} ${size}px ${FONT_FAMILY}`


// ---- 量字寬：SVG 沒有 measureText，借一個不顯示的 canvas 來量 ----

let measureCtx: CanvasRenderingContext2D | null = null
function measure(text: string, size: number, weight = 400): number {
  measureCtx ??= document.createElement('canvas').getContext('2d')!
  measureCtx.font = fontSpec(size, weight)
  return measureCtx.measureText(text).width
}

/** 中文沒有空格可斷，逐字換行 */
export function wrapChars(text: string, maxWidth: number, size: number, weight = 400): string[] {
  const lines: string[] = []
  let line = ''
  for (const ch of text) {
    if (line && measure(line + ch, size, weight) > maxWidth) {
      lines.push(line)
      line = ch
    } else line += ch
  }
  if (line) lines.push(line)
  return lines
}

// ---- 走道文字 ----

export const AISLE_TEXT = '走道'
export const AISLE_FONT_SIZE = 20

// ---- 排隊線 ----

/** 排隊的人面向地圖上方（櫃位那側），跟現場手繪地圖的「排隊（面向↑）」一樣 */
export const QUEUE_TEXT = '排隊（面向 ↑）'
export const QUEUE_FONT_SIZE = 26
export const QUEUE_DASH = [14, 10]

/**
 * 「走道」每個字的中心位置。canvas 不支援直排，所以兩邊都一個字一個字畫：
 * 直排時字往下排，橫排時字距拉開一點，看起來像地面標示。
 */
export function aisleGlyphs(label: { x: number; y: number; vertical: boolean }) {
  const chars = [...AISLE_TEXT]
  const step = label.vertical ? AISLE_FONT_SIZE * 1.15 : AISLE_FONT_SIZE * 1.6
  const start = -((chars.length - 1) * step) / 2
  return chars.map((ch, i) => ({
    ch,
    x: label.vertical ? label.x : label.x + start + i * step,
    y: label.vertical ? label.y + start + i * step : label.y,
  }))
}

// ---- 每個區塊的版面 ----

export interface TextLine {
  text: string
  /** 中心點 */
  x: number
  y: number
}

/** 商品膠囊：名字太長會折成好幾行，膠囊跟著變高 */
export interface Pill {
  x: number
  y: number
  w: number
  h: number
  lines: TextLine[]
  color: string
}

export interface ZoneLayout {
  titleLines: TextLine[]
  titleSize: number
  /** 沒標「賣什麼」時，標題是淡色的位置名稱 */
  titleMuted: boolean
  titleWeight: number
  pills: Pill[]
  pillSize: number
  /** 把標題和膠囊全部放進去，這個區塊至少要多高 */
  neededHeight: number
}

/**
 * 標題折行：「A4色紙・徽章・海報」盡量在「・」後面換行，不要把一個品項切成兩半；
 * 單一品項本身就比一行寬時，才逐字折。行尾的「・」拿掉，看起來比較乾淨。
 */
function wrapTitle(text: string, maxWidth: number, size: number, weight: number): string[] {
  const SEP = '・'
  // 行尾的「・」最後會拿掉，所以判斷放不放得下時不算它的寬度
  const fits = (t: string) => measure(t.endsWith(SEP) ? t.slice(0, -1) : t, size, weight) <= maxWidth
  const items = text.split(SEP)
  const lines: string[] = []
  let line = ''
  items.forEach((item, i) => {
    const sep = i < items.length - 1 ? SEP : ''
    if (line && fits(line + item + sep)) {
      line += item + sep
      return
    }
    if (line) lines.push(line)
    if (fits(item + sep)) {
      line = item + sep
      return
    }
    // 單一品項比一行還寬：逐字折，「・」接在最後一段後面
    const pieces = wrapChars(item, maxWidth, size, weight)
    lines.push(...pieces.slice(0, -1))
    line = (pieces.at(-1) ?? '') + sep
  })
  if (line) lines.push(line)
  return lines.map((l) => (l.endsWith(SEP) ? l.slice(0, -1) : l))
}

/**
 * 算出區塊裡的標題與標籤位置。內容一律全部顯示（要截圖分享，不能有「…」或「+N」），
 * 放不下就回報 neededHeight，由 arrangeZones 把區塊撐高。
 * 標題：使用者標了「賣什麼」就用大字顯示；沒標就用淡色小字顯示位置名稱。
 * 標籤：只顯示商品名稱，依組別排序（同色排在一起），由上往下、由左往右排，每一列置中。
 */
export function computeZoneLayout(zone: Zone, title: string | undefined, entries: Entry[], pinned = false): ZoneLayout {
  const innerW = zone.w - PAD * 2
  const hasTitle = !!title
  const titleWeight = hasTitle ? 700 : 400
  const baseTitleSize = !hasTitle ? PLACEHOLDER_SIZE : zone.w < NARROW_ZONE_W ? NARROW_TITLE_SIZE : TITLE_SIZE
  // 最長的那個品項放不下一行時，整個標題一起縮小（不要切成「拍立得盲／抽」）；
  // 縮到最小還是放不下（例如很長的自訂類型），縮了也沒用，就維持原本大小、逐字折
  const widestItem = Math.max(...(hasTitle ? title! : zone.name).split('・').map((t) => measure(t, baseTitleSize, titleWeight)))
  const shrunk = Math.floor((baseTitleSize * innerW) / widestItem)
  const titleSize = widestItem <= innerW || shrunk < MIN_TITLE_SIZE ? baseTitleSize : shrunk
  const lineH = titleSize * 1.15

  // 位置名稱也用 wrapTitle，窄區塊才會折成「中島 左1／側面」，而不是第二行開頭是「・」
  const lines = wrapTitle(hasTitle ? title! : zone.name, innerW, titleSize, titleWeight)
  // 右上角有註記圖釘、而且標題第一行會碰到它時（窄的區塊），標題往下讓一點
  const firstLineW = measure(lines[0] ?? '', titleSize, titleWeight)
  const hitsPin = pinned && (zone.w + firstLineW) / 2 > zone.w - PIN_R * 2 + 4
  // 圖釘圓心在 y + PIN_R - 4，下緣在 y + PIN_R * 2 - 4；標題從圖釘下緣再往下 4 開始
  const titleTop = zone.y + PAD + (hitsPin ? PIN_R * 2 - PAD : 0)
  const titleLines = lines.map((text, i) => ({ text, x: zone.x + zone.w / 2, y: titleTop + i * lineH + lineH / 2 }))
  const pillsTop = titleTop + lines.length * lineH + 2

  // 先量好每顆膠囊（名字太長就折行），再分成一列一列
  const maxTextW = innerW - PILL_PAD_X * 2
  const sized = sortByGroup(entries, (e) => e.item).map((e) => {
    const color = itemColor(e.item)
    const texts = wrapChars(e.item, maxTextW, PILL_SIZE, PILL_WEIGHT)
    const w = Math.max(...texts.map((t) => measure(t, PILL_SIZE, PILL_WEIGHT))) + PILL_PAD_X * 2
    const h = PILL_H + (texts.length - 1) * PILL_LINE_H
    return { texts, w, h, color }
  })
  const rows: (typeof sized)[] = []
  let rowW = 0
  for (const p of sized) {
    const row = rows.at(-1)
    if (row && rowW + PILL_GAP + p.w <= innerW) {
      row.push(p)
      rowW += PILL_GAP + p.w
    } else {
      rows.push([p])
      rowW = p.w
    }
  }

  // 每一列置中；同一列裡比較矮的膠囊垂直置中
  const pills: Pill[] = []
  let y = pillsTop
  for (const row of rows) {
    const rowH = Math.max(...row.map((p) => p.h))
    const total = row.reduce((s, p) => s + p.w, 0) + PILL_GAP * (row.length - 1)
    let x = zone.x + (zone.w - total) / 2
    for (const p of row) {
      const top = y + (rowH - p.h) / 2
      const firstLineY = top + PILL_H / 2
      pills.push({
        x, y: top, w: p.w, h: p.h, color: p.color,
        lines: p.texts.map((text, i) => ({ text, x: x + p.w / 2, y: firstLineY + i * PILL_LINE_H })),
      })
      x += p.w + PILL_GAP
    }
    y += rowH + PILL_GAP
  }
  const contentBottom = rows.length ? y - PILL_GAP : pillsTop

  return {
    titleLines,
    titleSize,
    titleMuted: !hasTitle,
    titleWeight,
    pills,
    pillSize: PILL_SIZE,
    neededHeight: contentBottom + PAD - zone.y,
  }
}

// ---- 整張平面圖 ----

export interface PlacedZone {
  zone: Zone
  title: string | undefined
  entries: Entry[]
  layout: ZoneLayout
}

/** 註記的編號圖釘：圓心在區塊右上角 */
export interface Pin {
  n: number
  x: number
  y: number
}

export interface MapLayout extends Omit<MapGeometry, 'zones'> {
  zones: PlacedZone[]
  pins: Pin[]
}

/** 有文字的註記才算，依加入順序編號 1, 2, 3… */
export function numberedComments(draft: Draft) {
  return draft.comments
    .filter((c) => c.text.trim())
    .map((c, i) => ({ ...c, text: c.text.trim(), n: i + 1 }))
}

/**
 * 依目前的標註排出整張平面圖：先量每個區塊要多高、再排位置；網頁和匯出圖片共用。
 * 使用者切過段的區塊，排版時還是當成一整塊（跟其他區塊對齊），排好後再切開：
 * - 左右切：每一段一樣寬，整塊的高度取最高那段的需求。
 * - 上下切：整塊的高度是每段需求加起來，排好後再把高度分給各段。
 */
export function computeMapLayout(draft: Draft): MapLayout {
  const pinned = new Set(numberedComments(draft).map((c) => c.zoneId))
  const content = (zone: Zone) => ({ title: zoneTitleText(draft, zone.id), entries: draft.entries[zone.id] ?? [] })
  const zoneLayout = (zone: Zone) => {
    const { title, entries } = content(zone)
    return computeZoneLayout(zone, title, entries, pinned.has(zone.id))
  }
  const need = (zone: Zone) => zoneLayout(zone).neededHeight
  const segmentsOf = (base: Zone) => splitZone(base, segmentCount(draft.splits, base))

  const geometry = arrangeZones((base) => {
    const segments = segmentsOf(base)
    const needs = segments.map(need)
    return splitsVertically(base) ? stackedHeight(needs) : Math.max(...needs)
  })

  const zones = geometry.zones.flatMap((base) => {
    const n = segmentCount(draft.splits, base)
    const heights = n > 1 && splitsVertically(base) ? distributeHeights(base.h, segmentsOf(base).map(need)) : undefined
    return splitZone(base, n, heights).map((zone) => {
      return { zone, ...content(zone), layout: zoneLayout(zone) }
    })
  })

  // 圖釘壓在區塊右上角、往內縮一點，不會蓋到隔壁的櫃位
  const pins = numberedComments(draft).flatMap(({ zoneId, n }) => {
    const placed = zones.find((p) => p.zone.id === zoneId)
    if (!placed) return []
    const { x, y, w } = placed.zone
    return [{ n, x: x + w - PIN_R + 4, y: y + PIN_R - 4 }]
  })

  return { ...geometry, zones, pins }
}
