import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { CUSTOM_ITEM_COLOR, CUSTOM_ITEM_GROUP_LABEL, PRESET_ITEM_GROUPS, PRESET_PRODUCT_TYPES, type ItemGroup } from '../data/tags'
import { ChipGroup } from './ChipGroup'
import { TagChip } from './TagChip'
import type { Entry, StatusId, Zone } from '../types'

interface Props {
  zone: Zone
  titles: string[]
  entries: Entry[]
  customTags: string[]
  customProductTypes: string[]
  onAddCustomTag: (tag: string) => void
  onAddCustomProductType: (type: string) => void
  onRemoveCustomProductType: (type: string) => void
  onToggleTitle: (title: string) => void
  onUpsert: (items: string[], status: StatusId) => void
  onRemove: (item: string) => void
  onClose: () => void
  /** 這個區塊所屬的櫃位目前切成幾段、最多幾段、是不是上下切 */
  segments: { count: number; max: number; vertical: boolean }
  onChangeSegments: (n: number) => void
}

const MAX_TAG_LENGTH = 12
/** 點商品就直接加進去，狀態一律先當作「有貨」 */
const DEFAULT_STATUS: StatusId = 'available'

/** 「找不到？自己建立」的輸入框 */
function CustomInput({ placeholder, label, onSubmit }: { placeholder: string; label: string; onSubmit: (text: string) => void }) {
  const [text, setText] = useState('')
  const submit = () => {
    const t = text.trim().slice(0, MAX_TAG_LENGTH)
    if (!t) return
    onSubmit(t)
    setText('')
  }
  return (
    <Stack component="form" direction="row" spacing={1} sx={{ mt: 0.5, mb: 0.5 }} onSubmit={(e) => { e.preventDefault(); submit() }}>
      <TextField
        size="small" fullWidth value={text} onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        slotProps={{ htmlInput: { maxLength: MAX_TAG_LENGTH, 'aria-label': label } }}
      />
      <Button type="submit" variant="outlined" disabled={!text.trim()} sx={{ flexShrink: 0 }}>建立</Button>
    </Stack>
  )
}

/**
 * 點區塊後跳出的面板：
 * ① 這一層賣什麼（可複選，會成為地圖上的標題）
 * ② 點商品就加進去（預設有貨）；再點一次商品就移除
 */
export function ZoneSheet({
  zone, titles, entries, customTags, customProductTypes,
  onAddCustomTag, onAddCustomProductType, onRemoveCustomProductType, onToggleTitle, onUpsert, onRemove, onClose,
  segments, onChangeSegments,
}: Props) {
  // 自訂的「賣什麼」獨立成一組；跟預設重複的不另外列
  const ownProductTypes = customProductTypes.filter((t) => !PRESET_PRODUCT_TYPES.includes(t))
  const groups: ItemGroup[] = customTags.length
    ? [...PRESET_ITEM_GROUPS, { label: CUSTOM_ITEM_GROUP_LABEL, items: customTags, color: CUSTOM_ITEM_COLOR }]
    : PRESET_ITEM_GROUPS
  const existing = new Set(entries.map((e) => e.item))

  const toggle = (item: string) => {
    if (existing.has(item)) onRemove(item)
    else onUpsert([item], DEFAULT_STATUS)
  }

  return (
    <Paper role="dialog" aria-label={`標註 ${zone.name}`} sx={{ p: 2, mb: 2, borderWidth: 2, borderColor: 'primary.main' }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <div>
          <Typography variant="h2">{titles.length ? titles.join('・') : '（還沒標賣什麼）'}</Typography>
          <Typography variant="body2" color="text.secondary">{zone.name}</Typography>
        </div>
        <Button variant="outlined" color="inherit" onClick={onClose} sx={{ flexShrink: 0 }}>完成</Button>
      </Stack>

      {segments.max > 1 && (
        <SegmentPicker {...segments} onChange={onChangeSegments} />
      )}

      <StepTitle>① 這一層賣什麼？（可多選，會顯示成地圖上的標題）</StepTitle>
      <ChipGroup label="常見類型">
        {PRESET_PRODUCT_TYPES.map((t) => (
          <TagChip key={t} label={t} selected={titles.includes(t)} onClick={() => onToggleTitle(t)} />
        ))}
      </ChipGroup>
      {ownProductTypes.length > 0 && (
        <ChipGroup label="我的自訂類型">
          {ownProductTypes.map((t) => (
            <TagChip
              key={t} label={t} selected={titles.includes(t)}
              onClick={() => onToggleTitle(t)}
              onDelete={() => onRemoveCustomProductType(t)}
            />
          ))}
        </ChipGroup>
      )}
      <CustomInput
        placeholder="找不到？自己建立（例如：聯名飲料杯）"
        label="自訂商品類型"
        onSubmit={(t) => {
          // 跟預設類型同名就直接選預設的，不另外建一個
          if (!PRESET_PRODUCT_TYPES.includes(t)) onAddCustomProductType(t)
          if (!titles.includes(t)) onToggleTitle(t)
        }}
      />

      <StepTitle>② 有哪些商品？（可多選，再點一次取消）</StepTitle>
      {groups.map((g) => (
        <ChipGroup key={g.label} label={g.label} color={g.color}>
          {g.items.map((item) => (
            <TagChip key={item} label={item} selected={existing.has(item)} onClick={() => toggle(item)} />
          ))}
        </ChipGroup>
      ))}
      <CustomInput
        placeholder="找不到？自己建立標籤"
        label="自訂標籤名稱"
        onSubmit={(t) => { onAddCustomTag(t); if (!existing.has(t)) onUpsert([t], DEFAULT_STATUS) }}
      />
    </Paper>
  )
}

function StepTitle({ children }: { children: string }) {
  return <Typography sx={{ fontWeight: 600, mt: 1.75, mb: 1 }}>{children}</Typography>
}

/** 「這個櫃位切成幾段」：同一個櫃位擺好幾種商品時，切開來各自標 */
function SegmentPicker({ count, max, vertical, onChange }: { count: number; max: number; vertical: boolean; onChange: (n: number) => void }) {
  return (
    <div>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
        一個櫃位擺好幾種商品？可以切開來各自標
      </Typography>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <ToggleButtonGroup
          size="small" exclusive color="primary" value={count}
          // 再點一次目前的段數會傳 null，忽略
          onChange={(_, n: number | null) => { if (n) onChange(n) }}
          aria-label="這個櫃位切成幾段"
        >
          {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
            <ToggleButton key={n} value={n} sx={{ px: 1.5, py: 0.25 }}>{n === 1 ? '不切' : `${n} 段`}</ToggleButton>
          ))}
        </ToggleButtonGroup>
        {count > 1 && (
          <Typography variant="body2" color="text.secondary">
            {vertical ? '第 1 段在最上面' : '第 1 段在最左邊'}
          </Typography>
        )}
      </Stack>
    </div>
  )
}
