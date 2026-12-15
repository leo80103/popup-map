import type { Draft } from '../types'

/** 一區可以標好幾種「賣什麼」，地圖和文案上用「・」串起來；沒標就是 undefined */
export function zoneTitleText(draft: Draft, zoneId: string): string | undefined {
  const titles = draft.zoneTitles[zoneId]
  return titles?.length ? titles.join('・') : undefined
}
