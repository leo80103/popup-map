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

/** 商品標籤：依角色分組，選擇器裡照這個順序顯示 */
export const PRESET_ITEM_GROUPS: { label: string; items: string[] }[] = [
  {
    label: '主角群',
    items: ['炭治郎', '禰豆子', '善逸', '伊之助', '香奈乎', '玄彌'],
  },
  {
    label: '柱',
    items: ['義勇', '煉獄', '宇髄', '蜜璃', '無一郎', '忍', '小芭內', '實彌', '悲鳴嶼'],
  },
  {
    label: '鬼與其他',
    items: ['無慘', '猗窩座', '童磨', '黑死牟', '獪岳', '珠世', '愈史郎', '產屋敷'],
  },
  {
    label: '通用',
    items: ['九柱', '七柱'],
  },
]

export const CUSTOM_TAGS_STORAGE_KEY = 'popup-map:custom-tags'
export const CUSTOM_PRODUCT_TYPES_STORAGE_KEY = 'popup-map:custom-product-types'
