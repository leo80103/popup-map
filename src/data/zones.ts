import type { Zone } from '../types'

// 俯視平面圖（非官方、位置為大概）。左上角為原點，上方是後牆、下方靠入口。
// 區塊只用中性的位置名稱；每一層賣什麼由使用者自己標（Draft.zoneTitles），不寫死。
// 櫃子之間保留走道，看圖的人才分得出哪幾層是同一座中島、要從哪裡繞過去。

const EDGE = 20 // 地圖外框到牆櫃的距離
const WALL_W = 100 // 左右牆櫃寬度
const SIDE_AISLE = 36 // 牆櫃與中島之間的走道
const CENTER_AISLE = 60 // 左右兩列中島之間的走道
const ROW_AISLE = 60 // 前後兩排中島之間的走道
const SIDE_W = 100 // 中島左邊那一小格（側面）的寬度
const SIDE_GAP = 6 // 側面與後層／前層之間（同一座櫃子，只留一條細縫）
const LAYER_W = 350 // 中島後層／前層的寬度（切成 3 段時每段約 110，角色名還放得進一行）
const ISLAND_W = SIDE_W + SIDE_GAP + LAYER_W
const LAYER_H = 125
const LAYER_GAP = 6 // 同一座中島前後兩層之間
const BACK_WALL_H = 90
const BACK_AISLE = 60 // 後牆與第一排中島之間的走道
const FRONT_AISLE = 80 // 最後一排中島到入口側的走道
const QUEUE_H = 70 // 入口側走道再往外，畫排隊線的區域

const ISLAND_H = LAYER_H * 2 + LAYER_GAP
const ISLAND_LEFT_X = EDGE + WALL_W + SIDE_AISLE
const ISLAND_RIGHT_X = ISLAND_LEFT_X + ISLAND_W + CENTER_AISLE
const RIGHT_WALL_X = ISLAND_RIGHT_X + ISLAND_W + SIDE_AISLE
const FIRST_ROW_Y = EDGE + BACK_WALL_H + BACK_AISLE
const ISLAND_ROW_Y = [0, 1, 2].map((i) => FIRST_ROW_Y + i * (ISLAND_H + ROW_AISLE))
const LAST_ROW_BOTTOM = ISLAND_ROW_Y[2] + ISLAND_H

export const MAP_WIDTH = RIGHT_WALL_X + WALL_W + EDGE // = 1284，匯出圖片寬 1350，左右各留一點邊

/**
 * 中島：左邊一小格直的「側面」，右邊分後層（靠後牆）與前層（靠入口）。
 * 左右兩列中島的側面都在左邊（照現場配置，不是鏡像）。
 */
function island(side: '左' | '右', row: number): Zone[] {
  const x = side === '左' ? ISLAND_LEFT_X : ISLAND_RIGHT_X
  const layerX = x + SIDE_W + SIDE_GAP
  const y = ISLAND_ROW_Y[row - 1]
  const id = `island-${side === '左' ? 'l' : 'r'}${row}`
  return [
    { id: `${id}-side`, name: `中島 ${side}${row}・側面`, x, y, w: SIDE_W, h: ISLAND_H },
    { id: `${id}-back`, name: `中島 ${side}${row}・後層`, x: layerX, y, w: LAYER_W, h: LAYER_H },
    { id: `${id}-front`, name: `中島 ${side}${row}・前層`, x: layerX, y: y + LAYER_H + LAYER_GAP, w: LAYER_W, h: LAYER_H },
  ]
}

export const ZONES: Zone[] = [
  // 後牆：一整條，橫跨兩列中島
  { id: 'back', name: '後牆', x: ISLAND_LEFT_X, y: EDGE, w: ISLAND_W * 2 + CENTER_AISLE, h: BACK_WALL_H },

  // 左牆：一整條
  { id: 'left', name: '左牆', x: EDGE, y: FIRST_ROW_Y, w: WALL_W, h: LAST_ROW_BOTTOM - FIRST_ROW_Y },

  // 中島 3 排 × 2 列
  ...island('左', 1), ...island('右', 1),
  ...island('左', 2), ...island('右', 2),
  ...island('左', 3), ...island('右', 3),

  // 右牆：一整條
  { id: 'right', name: '右牆', x: RIGHT_WALL_X, y: FIRST_ROW_Y, w: WALL_W, h: LAST_ROW_BOTTOM - FIRST_ROW_Y },
]

/**
 * 舊版平面圖的區塊 id → 新版 id。
 * 舊版後牆分左右、牆櫃分前後段；新版各合成一整條，讀舊草稿時把內容合併過去。
 */
export const LEGACY_ZONE_IDS: Record<string, string> = {
  'back-left': 'back',
  'back-right': 'back',
  'left-back': 'left',
  'left-front': 'left',
  'right-back': 'right',
  'right-front': 'right',
}

// ---- 使用者自行切段 ----
// 一個櫃位常常擺好幾種商品（例如右牆由上到下：原畫掛軸、A6色紙、A4色紙），
// 讓使用者把區塊沿長邊平均切成幾段，每一段可以各自標。
// 第 1 段沿用原本的 id，所以「切開」時已經標好的內容自動留在第 1 段，不用搬資料。

const SEGMENT_SEP = '~'
/** 切段之間的細縫（同一個櫃子） */
const SEGMENT_GAP = 4
/** 牆櫃（左右牆、後牆）很長，最多切 5 段；中島的側面、各層比較小，最多 3 段 */
const MAX_WALL_SEGMENTS = 5
const MAX_ISLAND_SEGMENTS = 3

export function segmentId(baseId: string, k: number): string {
  return k <= 1 ? baseId : `${baseId}${SEGMENT_SEP}${k}`
}

/** 區塊 id 拆成「原始區塊 id」與「第幾段」 */
export function parseSegmentId(id: string): { baseId: string; k: number } {
  const [baseId, k] = id.split(SEGMENT_SEP)
  return { baseId, k: k ? Number(k) || 1 : 1 }
}

/**
 * 直的區塊（牆櫃、側面）上下切；橫的區塊（後牆、中島各層）左右切。
 * 一律看平面圖上原本的形狀：區塊被內容撐高後可能變得比寬還高，不能因此改成上下切。
 */
export function splitsVertically(zone: Zone): boolean {
  const original = zoneById(parseSegmentId(zone.id).baseId) ?? zone
  return original.h > original.w
}

/** 這個區塊最多能切幾段 */
export function maxSegments(zone: Zone): number {
  const { baseId } = parseSegmentId(zone.id)
  return baseId.startsWith('island-') ? MAX_ISLAND_SEGMENTS : MAX_WALL_SEGMENTS
}

/** 這個原始區塊目前切成幾段（存的值超出範圍時夾回來） */
export function segmentCount(splits: Record<string, number>, base: Zone): number {
  return Math.max(1, Math.min(splits[base.id] ?? 1, maxSegments(base)))
}

/** 切段後的位置名稱：「右牆・2/3」，窄區塊會在「・」換行 */
function segmentName(base: Zone, k: number, n: number): string {
  return n > 1 ? `${base.name}・${k}/${n}` : base.name
}

/** 依目前的切段設定，回傳這個 id 對應的區塊（位置用原始區塊的，只給標註面板用名稱） */
export function resolveZone(id: string, splits: Record<string, number>): Zone | undefined {
  const { baseId, k } = parseSegmentId(id)
  const base = zoneById(baseId)
  if (!base) return undefined
  const n = segmentCount(splits, base)
  if (k > n) return undefined
  return { ...base, id, name: segmentName(base, k, n) }
}

/**
 * 把排好位置的區塊切成 n 段。
 * 左右切：寬度平均分。上下切：heights 是每一段的高度（由 layout 依內容算好），沒給就平均分。
 */
export function splitZone(base: Zone, n: number, heights?: number[]): Zone[] {
  if (n <= 1) return [base]
  const ids = Array.from({ length: n }, (_, i) => i + 1)
  if (!splitsVertically(base)) {
    const w = (base.w - SEGMENT_GAP * (n - 1)) / n
    return ids.map((k) => ({ ...base, id: segmentId(base.id, k), name: segmentName(base, k, n), x: base.x + (k - 1) * (w + SEGMENT_GAP), w }))
  }
  const hs = heights ?? ids.map(() => (base.h - SEGMENT_GAP * (n - 1)) / n)
  let y = base.y
  return ids.map((k) => {
    const zone = { ...base, id: segmentId(base.id, k), name: segmentName(base, k, n), y, h: hs[k - 1] }
    y += hs[k - 1] + SEGMENT_GAP
    return zone
  })
}

/**
 * 上下切時，把區塊的總高度分給每一段：每段至少放得下自己的內容，
 * 多出來的高度讓矮的段先長，盡量各段一樣高（看起來才像平均切）。
 */
export function distributeHeights(total: number, needs: number[]): number[] {
  const avail = total - SEGMENT_GAP * (needs.length - 1)
  const sorted = [...needs].sort((a, b) => b - a)
  let rest = avail
  let level = avail / needs.length
  for (let i = 0; i < sorted.length; i++) {
    level = rest / (sorted.length - i)
    if (level >= sorted[i]) break
    rest -= sorted[i]
  }
  return needs.map((h) => Math.max(h, level))
}

/** 上下切時，整個區塊至少要多高：每一段的需求加起來 */
export function stackedHeight(needs: number[]): number {
  return needs.reduce((s, h) => s + h, 0) + SEGMENT_GAP * (needs.length - 1)
}

/** 走道上的「走道」字樣：直的走道直排，橫的走道橫排 */
export interface AisleLabel {
  /** 中心點 */
  x: number
  y: number
  vertical: boolean
}

/** 排好位置的整張平面圖：區塊高度會依內容撐開，所以每次都要重新排 */
export interface MapGeometry {
  width: number
  height: number
  /** 跟 ZONES 同樣的順序，只是 y／h 可能被撐大 */
  zones: Zone[]
  aisleLabels: AisleLabel[]
  /** 排隊線：在入口側走道外面，橫跨兩列中島；文字在線的上方 */
  queue: { textX: number; textY: number; lineX1: number; lineX2: number; lineY: number }
}

const COLUMN_CENTERS = [ISLAND_LEFT_X + ISLAND_W / 2, ISLAND_RIGHT_X + ISLAND_W / 2]
const CENTER_AISLE_X = ISLAND_LEFT_X + ISLAND_W + CENTER_AISLE / 2
const LEFT_AISLE_X = EDGE + WALL_W + SIDE_AISLE / 2
const RIGHT_AISLE_X = ISLAND_RIGHT_X + ISLAND_W + SIDE_AISLE / 2

/**
 * 依每個區塊「至少要多高才放得下內容」重新排版。
 * - 區塊只會變高、不會變矮（最矮就是 ZONES 裡的原始高度），寬度不變。
 * - 同一排左右兩座中島的同一層一樣高，地圖才不會歪掉；下面的排會被往下推。
 * - 後牆變高會把所有中島往下推。
 * - 左右牆櫃各自往下長；比中島長的話，整張地圖跟著變長，另一邊的前段也拉到一樣長。
 * 傳 () => 0 就會得到原始的平面圖。
 */
export function arrangeZones(needHeight: (zone: Zone) => number): MapGeometry {
  const byId = new Map(ZONES.map((z) => [z.id, z]))
  const need = (id: string) => {
    const zone = byId.get(id)!
    return Math.max(zone.h, needHeight(zone))
  }
  const placed = new Map<string, Zone>()
  const place = (id: string, y: number, h: number) => placed.set(id, { ...byId.get(id)!, y, h })

  // 後牆
  const backWallH = need('back')
  place('back', EDGE, backWallH)

  // 中島：一排一排往下排。側面跟整座中島一樣高；側面放不下時，把前層拉長來配合
  const firstRowY = EDGE + backWallH + BACK_AISLE
  let y = firstRowY
  const rows = [1, 2, 3].map((row) => {
    const backH = Math.max(need(`island-l${row}-back`), need(`island-r${row}-back`))
    const sideH = Math.max(need(`island-l${row}-side`), need(`island-r${row}-side`))
    const frontH = Math.max(need(`island-l${row}-front`), need(`island-r${row}-front`), sideH - backH - LAYER_GAP)
    const top = y
    const h = backH + LAYER_GAP + frontH
    for (const side of ['l', 'r']) {
      place(`island-${side}${row}-side`, top, h)
      place(`island-${side}${row}-back`, top, backH)
      place(`island-${side}${row}-front`, top + backH + LAYER_GAP, frontH)
    }
    y += h + ROW_AISLE
    return { top, h }
  })
  const islandsBottom = rows[2].top + rows[2].h

  // 牆櫃：從第一排中島頂端到最後一排底端；放不下就往下長，整張地圖跟著變長
  const contentBottom = Math.max(islandsBottom, firstRowY + need('left'), firstRowY + need('right'))
  place('left', firstRowY, contentBottom - firstRowY)
  place('right', firstRowY, contentBottom - firstRowY)

  const rowCenters = rows.map((r) => r.top + r.h / 2)
  const horizontalAisleY = [
    EDGE + backWallH + BACK_AISLE / 2, // 後牆前
    rows[0].top + rows[0].h + ROW_AISLE / 2, // 第 1、2 排之間
    rows[1].top + rows[1].h + ROW_AISLE / 2, // 第 2、3 排之間
    contentBottom + FRONT_AISLE / 2, // 最前排與入口側之間
  ]

  return {
    width: MAP_WIDTH,
    height: contentBottom + FRONT_AISLE + QUEUE_H,
    queue: {
      textX: MAP_WIDTH / 2,
      textY: contentBottom + FRONT_AISLE + QUEUE_H / 2 - 8,
      lineX1: ISLAND_LEFT_X,
      lineX2: ISLAND_RIGHT_X + ISLAND_W,
      lineY: contentBottom + FRONT_AISLE + QUEUE_H / 2 + 16,
    },
    zones: ZONES.map((z) => placed.get(z.id)!),
    aisleLabels: [
      // 中央走道每排都標；兩側走道較窄，只標中間那排，避免畫面太擠
      ...rowCenters.map((cy) => ({ x: CENTER_AISLE_X, y: cy, vertical: true })),
      { x: LEFT_AISLE_X, y: rowCenters[1], vertical: true },
      { x: RIGHT_AISLE_X, y: rowCenters[1], vertical: true },
      ...horizontalAisleY.flatMap((hy) => COLUMN_CENTERS.map((x) => ({ x, y: hy, vertical: false }))),
    ],
  }
}

export function zoneById(id: string): Zone | undefined {
  return ZONES.find((z) => z.id === id)
}
