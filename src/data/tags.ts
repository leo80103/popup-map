import type { Status, StatusId } from '../types'

// 預設標籤的品質決定大家願不願意用：常見的都先放好，懶得打字也能完成

export const STATUSES: Status[] = [
  { id: 'restock', label: '補貨了', mark: '↻', emoji: '🔵', color: '#58a6ff' },
  { id: 'available', label: '有貨', mark: '○', emoji: '🟢', color: '#3fb950' },
  { id: 'low', label: '剩少量', mark: '△', emoji: '🟡', color: '#e3b341' },
  { id: 'soldout', label: '完售', mark: '×', emoji: '🔴', color: '#f85149' },
]

export function statusById(id: StatusId): Status {
  return STATUSES.find((s) => s.id === id)!
}

/** 「這一層賣什麼」的預設選項，會成為地圖上的區塊標題 */
export const PRESET_PRODUCT_TYPES: string[] = [
  'A4色紙', 'A6色紙', '原畫掛軸', '福袋', '季節限定', '地區限定',
  '應援肩帶', '盲抽小卡', '徽章', '壓克力立牌', '吊飾', '海報', '展示（非販售）',
]

export interface ItemGroup {
  label: string
  items: string[]
  /** 地圖上商品標籤的底色：同一組同一色，看圖就分得出是主角、柱還是鬼（字是深色，所以底色要偏亮） */
  color: string
}

/** 商品標籤：依角色分組，選擇器裡照這個順序顯示 */
export const PRESET_ITEM_GROUPS: ItemGroup[] = [
  {
    label: '主角群',
    color: '#7cc4ff',
    items: ['炭治郎', '禰豆子', '善逸', '伊之助', '香奈乎', '玄彌'],
  },
  {
    label: '柱',
    color: '#f0a35e',
    items: ['義勇', '煉獄', '宇髄', '蜜璃', '無一郎', '忍', '小芭內', '實彌', '悲鳴嶼'],
  },
  {
    label: '鬼與其他',
    color: '#f27a8a',
    items: ['無慘', '猗窩座', '童磨', '黑死牟', '獪岳', '珠世', '愈史郎', '產屋敷'],
  },
  {
    label: '通用',
    color: '#8fd694',
    items: ['九柱', '七柱'],
  },
]

/** 「我的自訂標籤」，以及不在任何預設組裡的商品（例如舊版留下來的） */
export const CUSTOM_ITEM_GROUP_LABEL = '我的自訂標籤'
export const CUSTOM_ITEM_COLOR = '#c8a6ff'

/** 自訂標籤當成排在所有預設組後面的「最後一組」 */
const CUSTOM_GROUP: ItemGroup = { label: CUSTOM_ITEM_GROUP_LABEL, items: [], color: CUSTOM_ITEM_COLOR }
const CUSTOM_GROUP_INDEX = PRESET_ITEM_GROUPS.length

/** 商品 → 它在哪一組、在組裡排第幾 */
const ITEM_INDEX = new Map(
  PRESET_ITEM_GROUPS.flatMap((g, groupIndex) => g.items.map((item, itemIndex) => [item, { groupIndex, itemIndex }] as const)),
)

/** 商品屬於哪一組；不在任何預設組裡的（自訂、舊版留下的）都算「我的自訂標籤」 */
export function itemGroup(item: string): ItemGroup {
  const found = ITEM_INDEX.get(item)
  return found ? PRESET_ITEM_GROUPS[found.groupIndex] : CUSTOM_GROUP
}

/** 商品在地圖上的標籤底色：看它屬於哪一組 */
export function itemColor(item: string): string {
  return itemGroup(item).color
}

/**
 * 依組別排序（主角群 → 柱 → 鬼與其他 → 通用 → 自訂），同色的排在一起；
 * 組裡照選擇器上的順序，自訂的照加入順序（sort 是穩定排序，同分會維持原順序）。
 */
export function sortByGroup<T>(list: T[], itemOf: (x: T) => string): T[] {
  const key = (x: T) => {
    const found = ITEM_INDEX.get(itemOf(x))
    return found ? found.groupIndex * 1000 + found.itemIndex : CUSTOM_GROUP_INDEX * 1000
  }
  return [...list].sort((a, b) => key(a) - key(b))
}

/** 這些商品用到了哪些組（照組別順序），給匯出圖片的圖例用 */
export function groupsUsed(items: string[]): ItemGroup[] {
  const used = new Set(items.map((item) => itemGroup(item)))
  return [...PRESET_ITEM_GROUPS, CUSTOM_GROUP].filter((g) => used.has(g))
}

export const CUSTOM_TAGS_STORAGE_KEY = 'popup-map:custom-tags'
export const CUSTOM_PRODUCT_TYPES_STORAGE_KEY = 'popup-map:custom-product-types'
