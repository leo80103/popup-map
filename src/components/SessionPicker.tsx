import { SESSION_TIMES } from '../config'

interface Props {
  date: string
  session: string
  note: string
  onChange: (key: 'date' | 'session' | 'note', value: string) => void
}

export const NOTE_MAX_LENGTH = 60

export function SessionPicker({ date, session, note, onChange }: Props) {
  return (
    <section className="panel">
      <h2 className="panel__title">場次</h2>
      <input
        type="date"
        className="date-input"
        value={date}
        onChange={(e) => e.target.value && onChange('date', e.target.value)}
        aria-label="日期"
      />
      <div className="chips" role="radiogroup" aria-label="梯次">
        {SESSION_TIMES.map((t) => (
          <button
            key={t} type="button" role="radio"
            className={`chip ${t === session ? 'is-selected' : ''}`}
            aria-checked={t === session}
            onClick={() => onChange('session', t)}
          >
            {t}
          </button>
        ))}
      </div>

      <h2 className="panel__title">想說的話（選填）</h2>
      <input
        className="note-input"
        value={note}
        maxLength={NOTE_MAX_LENGTH}
        onChange={(e) => onChange('note', e.target.value)}
        placeholder="例如：排了兩小時，A4 區人最多"
      />
    </section>
  )
}
