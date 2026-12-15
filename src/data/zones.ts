import type { Zone } from '../types'

// 俯視平面圖（非官方、位置為大概）。左上角為原點，上方是後牆、下方靠入口。
// 區塊只用中性的位置名稱；每一層賣什麼由使用者自己標（Draft.zoneTitles），不寫死。
// 櫃子之間保留走道，看圖的人才分得出哪幾層是同一座中島、要從哪裡繞過去。

const EDGE = 20 // 地圖外框到牆櫃的距離
const WALL_W = 130 // 左右牆櫃寬度
const SIDE_AISLE = 45 // 牆櫃與中島之間的走道
const CENTER_AISLE = 70 // 左右兩列中島之間的走道
const ROW_AISLE = 60 // 前後兩排中島之間的走道
const ISLAND_W = 310
const LAYER_H = 125
const LAYER_GAP = 6 // 同一座中島前後兩層之間（同一座櫃子，只留一條細縫）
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

export const MAP_WIDTH = RIGHT_WALL_X + WALL_W + EDGE

/** 中島：每座分後層（靠後牆）與前層（靠入口），跟現場的雙層櫃一樣 */
function island(side: '左' | '右', row: number): Zone[] {
  const x = side === '左' ? ISLAND_LEFT_X : ISLAND_RIGHT_X
  const y = ISLAND_ROW_Y[row - 1]
  const id = `island-${side === '左' ? 'l' : 'r'}${row}`
  return [
    { id: `${id}-back`, name: `中島 ${side}${row}・後層`, x, y, w: ISLAND_W, h: LAYER_H },
    { id: `${id}-front`, name: `中島 ${side}${row}・前層`, x, y: y + LAYER_H + LAYER_GAP, w: ISLAND_W, h: LAYER_H },
  ]
}

/** 左右牆櫃分前後兩段，以第二排中島的中間為界 */
const WALL_SPLIT_Y = ISLAND_ROW_Y[1] + ISLAND_H / 2
const WALL_SEGMENT_GAP = 16

function wall(side: '左' | '右'): Zone[] {
  const x = side === '左' ? EDGE : RIGHT_WALL_X
  const id = side === '左' ? 'left' : 'right'
  return [
    { id: `${id}-back`, name: `${side}牆・後段`, x, y: FIRST_ROW_Y, w: WALL_W, h: WALL_SPLIT_Y - FIRST_ROW_Y - WALL_SEGMENT_GAP / 2 },
    { id: `${id}-front`, name: `${side}牆・前段`, x, y: WALL_SPLIT_Y + WALL_SEGMENT_GAP / 2, w: WALL_W, h: LAST_ROW_BOTTOM - WALL_SPLIT_Y - WALL_SEGMENT_GAP / 2 },
  ]
}

export const ZONES: Zone[] = [
  // 後牆（跟兩列中島對齊）
  { id: 'back-left', name: '後牆（左）', x: ISLAND_LEFT_X, y: EDGE, w: ISLAND_W, h: BACK_WALL_H },
  { id: 'back-right', name: '後牆（右）', x: ISLAND_RIGHT_X, y: EDGE, w: ISLAND_W, h: BACK_WALL_H },

  ...wall('左'),

  // 中島 3 排 × 2 列
  ...island('左', 1), ...island('右', 1),
  ...island('左', 2), ...island('右', 2),
  ...island('左', 3), ...island('右', 3),

  ...wall('右'),
]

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
  const backWallH = Math.max(need('back-left'), need('back-right'))
  place('back-left', EDGE, backWallH)
  place('back-right', EDGE, backWallH)

  // 中島：一排一排往下排
  const firstRowY = EDGE + backWallH + BACK_AISLE
  let y = firstRowY
  const rows = [1, 2, 3].map((row) => {
    const backH = Math.max(need(`island-l${row}-back`), need(`island-r${row}-back`))
    const frontH = Math.max(need(`island-l${row}-front`), need(`island-r${row}-front`))
    const top = y
    for (const side of ['l', 'r']) {
      place(`island-${side}${row}-back`, top, backH)
      place(`island-${side}${row}-front`, top + backH + LAYER_GAP, frontH)
    }
    const h = backH + LAYER_GAP + frontH
    y += h + ROW_AISLE
    return { top, h }
  })
  const islandsBottom = rows[2].top + rows[2].h

  // 牆櫃：後段原本到第二排中島的中間為止，放不下就往下長
  const naturalSplit = rows[1].top + rows[1].h / 2
  const walls = (['left', 'right'] as const).map((id) => {
    const backH = Math.max(naturalSplit - WALL_SEGMENT_GAP / 2 - firstRowY, need(`${id}-back`))
    const frontY = firstRowY + backH + WALL_SEGMENT_GAP
    return { id, backH, frontY, bottom: frontY + need(`${id}-front`) }
  })
  const contentBottom = Math.max(islandsBottom, ...walls.map((w) => w.bottom))
  for (const w of walls) {
    place(`${w.id}-back`, firstRowY, w.backH)
    place(`${w.id}-front`, w.frontY, contentBottom - w.frontY)
  }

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

/**
 * 每個櫃位各自的顏色（點過或標註過才會用上；右側標註面板的框線也用同一色）。
 * 色相用黃金角（≈137.5°）依序跳著取，讓地圖上相鄰的櫃位顏色差很多；
 * 並避開 35°–70° 的金黃色，免得跟介面主色（金色按鈕）混在一起。
 */
const GOLDEN_ANGLE = 137.508
const RESERVED_HUE_START = 35
const RESERVED_HUE_END = 70
const ZONE_STROKE_COLORS: Record<string, string> = Object.fromEntries(
  ZONES.map((zone, i) => {
    const hue = (RESERVED_HUE_END + ((i * GOLDEN_ANGLE) % (360 - (RESERVED_HUE_END - RESERVED_HUE_START)))) % 360
    return [zone.id, `hsl(${hue.toFixed(1)}, 70%, 62%)`]
  }),
)

export function zoneStrokeColor(zoneId: string): string {
  return ZONE_STROKE_COLORS[zoneId]
}

export function zoneById(id: string): Zone | undefined {
  return ZONES.find((z) => z.id === id)
}
