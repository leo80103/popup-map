import Chip from '@mui/material/Chip'

interface Props {
  label: string
  selected: boolean
  onClick: () => void
  /** 有給才會出現 X；點 X 只會刪除，不會觸發 onClick（MUI 內部會擋掉） */
  onDelete?: () => void
  /** 單選群組（例如梯次）用 radio；其他都是可複選的開關按鈕 */
  role?: 'radio'
}

/** 標籤選擇器共用的 Chip：選中是金色實心，沒選是外框 */
export function TagChip({ label, selected, onClick, onDelete, role }: Props) {
  const a11y = role === 'radio' ? { role, 'aria-checked': selected } : { 'aria-pressed': selected }
  return (
    <Chip
      label={label}
      clickable
      onClick={onClick}
      onDelete={onDelete}
      color={selected ? 'primary' : 'default'}
      variant={selected ? 'filled' : 'outlined'}
      sx={{ fontSize: '0.95rem', fontWeight: selected ? 700 : 400 }}
      {...a11y}
    />
  )
}
