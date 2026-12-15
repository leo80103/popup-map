import TextField from '@mui/material/TextField'
import { SESSION_TIMES } from '../config'
import { ChipGroup } from './ChipGroup'
import { Section, SectionTitle } from './Section'
import { TagChip } from './TagChip'

interface Props {
  date: string
  session: string
  note: string
  onChange: (key: 'date' | 'session' | 'note', value: string) => void
}

export const NOTE_MAX_LENGTH = 60

export function SessionPicker({ date, session, note, onChange }: Props) {
  return (
    <Section title="場次">
      <TextField
        type="date" size="small" fullWidth value={date} sx={{ mb: 1.5 }}
        onChange={(e) => e.target.value && onChange('date', e.target.value)}
        slotProps={{ htmlInput: { 'aria-label': '日期' } }}
      />
      <ChipGroup role="radiogroup" aria-label="梯次">
        {SESSION_TIMES.map((t) => (
          <TagChip key={t} label={t} role="radio" selected={t === session} onClick={() => onChange('session', t)} />
        ))}
      </ChipGroup>

      <SectionTitle first={false}>留言（選填）</SectionTitle>
      <TextField
        size="small" fullWidth value={note}
        onChange={(e) => onChange('note', e.target.value)}
        placeholder="例如：排了兩小時，A4 區人最多"
        helperText={`${note.length} / ${NOTE_MAX_LENGTH}`}
        slotProps={{ htmlInput: { maxLength: NOTE_MAX_LENGTH, 'aria-label': '留言' }, formHelperText: { sx: { textAlign: 'right', mx: 0 } } }}
      />
    </Section>
  )
}
