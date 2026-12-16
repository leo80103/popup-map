export type StatusId = 'restock' | 'available' | 'low' | 'soldout'

export interface Status {
  id: StatusId
  label: string
  /** 地圖標籤後面的記號（○△× 是收藏圈常用的寫法） */
  mark: string
  /** 文案用的 emoji */
  emoji: string
  color: string
}

/** 平面圖上的一個區塊（座標用 MAP_WIDTH × MAP_HEIGHT 的平面座標） */
export interface Zone {
  id: string
  /** 中性的位置名稱（例如「中島 左1・後層」）；使用者沒標「賣什麼」時顯示這個 */
  name: string
  x: number
  y: number
  w: number
  h: number
}

/** 使用者在某區標註的一項商品 */
export interface Entry {
  item: string
  status: StatusId
}

/** 第二步替區塊加的文字註記：地圖上畫編號，圖片下方列出說明 */
export interface MapComment {
  zoneId: string
  text: string
}

export interface Draft {
  /** YYYY-MM-DD */
  date: string
  /** HH:mm */
  session: string
  /** zoneId → 這一層賣什麼（可複選，使用者自己標，地圖上當區塊標題） */
  zoneTitles: Record<string, string[]>
  /** zoneId → 標註清單 */
  entries: Record<string, Entry[]>
  /**
   * 原始區塊 id → 使用者把它平均切成幾段（2 以上才會存）。
   * 第 1 段沿用原本的 id，第 k 段是 `${id}~${k}`（見 data/zones.ts 的 segmentId）。
   */
  splits: Record<string, number>
  /** 地圖註記；陣列順序就是編號（①②③…），一個區塊最多一則 */
  comments: MapComment[]
  note: string
}
