import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import AddOutlined from '@mui/icons-material/AddOutlined'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import { MAP_PALETTES } from '../map/layout'
import { Section } from './Section'

export const COMMENT_MAX_LENGTH = 40

export interface CommentRow {
  zoneId: string
  /** 區塊目前的名稱（有標賣什麼就用標題，沒有就用位置名稱） */
  label: string
  text: string
  /** 沒有文字的註記不畫在圖上，所以沒有編號 */
  n: number | undefined
}

interface Props {
  rows: CommentRow[]
  /** 目前點選的區塊；沒選就是 undefined */
  selected: { zoneId: string; label: string } | undefined
  onSelect: (zoneId: string) => void
  onChange: (zoneId: string, text: string) => void
  onRemove: (zoneId: string) => void
  onClose: () => void
  /** 按「新增註記」：捲回地圖、提示使用者點一個區塊 */
  onStartPicking: () => void
}

/** 跟地圖上的圖釘同一個樣子：紅底白字的圓 */
function PinBadge({ n }: { n: number | undefined }) {
  const c = MAP_PALETTES[useTheme().palette.mode]
  return (
    <Box
      aria-hidden="true"
      sx={{
        width: 24, height: 24, borderRadius: '50%', flexShrink: 0, display: 'grid', placeItems: 'center',
        bgcolor: n ? c.pin : 'action.disabledBackground', color: c.pinText, fontSize: 13, fontWeight: 700,
      }}
    >
      {n ?? '–'}
    </Box>
  )
}

/**
 * 第二步的「地圖註記」：像 Figma 留言，點地圖上的區塊、寫一句說明，
 * 地圖上會出現編號，匯出圖片的地圖下方列出每個編號的說明。
 */
export function CommentPanel({ rows, selected, onSelect, onChange, onRemove, onClose, onStartPicking }: Props) {
  const current = selected && rows.find((r) => r.zoneId === selected.zoneId)

  return (
    <Section>
      {/* 標題寫成「可以做什麼」，不寫「選填」：寫選填的話，大家會以為這區不重要直接跳過 */}
      <Typography variant="h2" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        <PinBadge n={1} />在地圖上加註記
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 1.5 }}>
        補充現場狀況，例如哪一區被拿光了。地圖上會出現編號，圖片下方列出說明。
      </Typography>

      {selected
        ? (
          <Box sx={{ mb: rows.length ? 2 : 0 }}>
            <Typography sx={{ fontWeight: 600, mb: 1 }}>{selected.label}</Typography>
            <TextField
              // 換區塊時重新掛載，游標才會跳到新的輸入框
              key={selected.zoneId}
              autoFocus size="small" fullWidth multiline maxRows={3}
              value={current?.text ?? ''}
              onChange={(e) => onChange(selected.zoneId, e.target.value.replace(/\n/g, ''))}
              placeholder="例如：已經被拿光了、上層是九柱"
              helperText={`${current?.text.length ?? 0} / ${COMMENT_MAX_LENGTH}`}
              slotProps={{
                htmlInput: { maxLength: COMMENT_MAX_LENGTH, 'aria-label': `${selected.label} 的註記`, enterKeyHint: 'done' },
                formHelperText: { sx: { textAlign: 'right', mx: 0 } },
              }}
              // 按 Enter 就收起來；但注音／拼音選字時的 Enter 是在確認選字，不能攔
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); onClose() }
              }}
            />
            <Stack direction="row" sx={{ justifyContent: 'flex-end', gap: 1, mt: 0.5 }}>
              {current && <Button color="error" onClick={() => onRemove(selected.zoneId)}>刪除註記</Button>}
              <Button variant="outlined" onClick={onClose}>完成</Button>
            </Stack>
          </Box>
        )
        : rows.length === 0 && (
          // 還沒有註記時，先放一則淡色的範例，讓人看懂加完會長什麼樣子
          <Stack
            direction="row" aria-hidden="true"
            sx={{ alignItems: 'center', gap: 1, p: 1, mb: 1.5, border: 1, borderStyle: 'dashed', borderColor: 'divider', borderRadius: 1, opacity: 0.7 }}
          >
            <PinBadge n={1} />
            <div>
              <Typography variant="body2" color="text.secondary">範例・右牆</Typography>
              <Typography>已經被拿光了，推測是九柱</Typography>
            </div>
          </Stack>
        )}

      {rows.length > 0 && (
        <Stack component="ol" sx={{ listStyle: 'none', p: 0, m: 0, gap: 0.5 }}>
          {rows.map((r) => (
            <Stack
              component="li" key={r.zoneId} direction="row"
              sx={{
                alignItems: 'center', gap: 1, borderRadius: 1, pl: 1,
                bgcolor: r.zoneId === selected?.zoneId ? 'action.selected' : undefined,
              }}
            >
              <PinBadge n={r.n} />
              <Box
                component="button" type="button" onClick={() => onSelect(r.zoneId)}
                sx={{ flex: 1, minWidth: 0, textAlign: 'left', border: 0, bgcolor: 'transparent', color: 'inherit', font: 'inherit', cursor: 'pointer', py: 0.75 }}
              >
                <Typography variant="body2" color="text.secondary" noWrap>{r.label}</Typography>
                <Typography noWrap>{r.text.trim() || '（還沒寫）'}</Typography>
              </Box>
              <IconButton aria-label={`刪除 ${r.label} 的註記`} onClick={() => onRemove(r.zoneId)}>
                <DeleteOutlined fontSize="small" />
              </IconButton>
            </Stack>
          ))}
        </Stack>
      )}

      {!selected && (
        <Button variant="outlined" fullWidth startIcon={<AddOutlined />} onClick={onStartPicking} sx={{ mt: rows.length ? 1.5 : 0 }}>
          {rows.length ? '再加一則註記' : '新增註記'}
        </Button>
      )}
    </Section>
  )
}
