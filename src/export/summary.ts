import type { Draft } from '../types'
import { formatDateLabel } from '../util/date'
import { EVENT_TITLE } from '../config'

export function titleLine(draft: Draft): string {
  return `《${EVENT_TITLE}》${formatDateLabel(draft.date)} ${draft.session} 場`
}
