// 活動設定：換一場快閃店時，改這個檔案和 data/zones.ts、data/tags.ts 就好

/** 圖片與文案的活動名稱（自己取的描述性名稱，不沿用網友貼文的標題） */
export const EVENT_TITLE = 'ufotable POP-UP 展 2026・台北'

/** Threads 主題標籤：上線後不要再改，不然彙整會斷掉 */
export const HASHTAG = '#鬼滅POPUP地圖'

/** 圖片浮水印與文案末尾的網址（Cloudflare Pages 正式站） */
export const SITE_URL = 'popup-map.pages.dev'

/** 表定梯次（每小時一場） */
export const SESSION_TIMES = [
  '11:00', '12:00', '13:00', '14:00', '15:00', '16:00',
  '17:00', '18:00', '19:00', '20:00', '21:00',
]

/** 活動所在時區，用來決定「今天」和預設梯次 */
export const SITE_TIMEZONE = 'Asia/Taipei'
