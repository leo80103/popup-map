import { SESSION_TIMES, SITE_TIMEZONE } from '../config'

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

/** 活動時區的「現在」：回傳 YYYY-MM-DD 與 HH:mm */
function nowInSite(): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SITE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  }
}

export function todayInSite(): string {
  return nowInSite().date
}

/**
 * 預設梯次：現在這個小時的那一場（15:40 → 15:00）。
 * 開場前選第一場；最後一場之後（活動延遲到半夜）選最後一場。
 */
export function defaultSession(): string {
  const { time } = nowInSite()
  const past = SESSION_TIMES.filter((t) => t <= time)
  return past.at(-1) ?? SESSION_TIMES[0]
}

/** 2026-12-14 → 12/14（一） */
export function formatDateLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) return date
  // 只用年月日算星期，跟時區無關
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  return `${m}/${d}（${weekday}）`
}
