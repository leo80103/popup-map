import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlined from '@mui/icons-material/LightModeOutlined'
import AddLocationAltOutlined from '@mui/icons-material/AddLocationAltOutlined'
import TouchAppOutlined from '@mui/icons-material/TouchAppOutlined'
import { useEffect, useRef, useState } from 'react'
import { EVENT_TITLE } from './config'
import { CUSTOM_PRODUCT_TYPES_STORAGE_KEY, CUSTOM_TAGS_STORAGE_KEY } from './data/tags'
import { maxSegments, parseSegmentId, resolveZone, segmentCount, segmentId, splitsVertically, zoneById } from './data/zones'
import { CommentPanel, type CommentRow } from './components/CommentPanel'
import { useConfirm } from './components/ConfirmDialog'
import { ExportPanel } from './components/ExportPanel'
import { FloorMap } from './components/FloorMap'
import { Section } from './components/Section'
import { SessionPicker } from './components/SessionPicker'
import { ZoneSheet } from './components/ZoneSheet'
import { useColorMode } from './state/colorModeContext'
import { useDraft } from './state/useDraft'
import { useLocalStorage } from './state/useLocalStorage'
import { numberedComments } from './map/layout'
import { zoneTitleText } from './util/zoneTitle'

const MAX_CUSTOM_TAGS = 30

/** 自訂標籤只存在這台裝置；重複的不加、太多就丟掉最舊的 */
function useCustomList(key: string) {
  const [list, setList] = useLocalStorage<string[]>(key, () => [])
  const add = (tag: string) => setList((tags) => (tags.includes(tag) ? tags : [...tags, tag].slice(-MAX_CUSTOM_TAGS)))
  const remove = (tag: string) => setList((tags) => tags.filter((t) => t !== tag))
  return [list, add, remove] as const
}

type Page = 'edit' | 'note' | 'share'

/**
 * 地圖那一欄：電腦版 sticky，而且整張圖一定塞進視窗高度：地圖被標註撐高時等比例縮小，
 * 不出現捲動軸，編輯右邊時永遠看得到整張地圖
 */
const MAP_COLUMN_SX = {
  position: { md: 'sticky' }, top: { md: 16 },
  '& .floor-map': { maxHeight: { md: 'calc(100vh - 32px)' } },
} as const

/** 手機：地圖在上、設定在下；電腦（md 以上）：地圖固定在左、設定在右 */
const TWO_COLUMN_SX = { display: 'grid', gap: 2, gridTemplateColumns: { md: 'minmax(0, 3fr) minmax(0, 2fr)' }, alignItems: 'start' } as const

export default function App() {
  const colorMode = useColorMode()
  const theme = useTheme()
  const { draft, setSegments, setComment, removeComment, upsertEntries, removeEntry, toggleZoneTitle, removeTitleEverywhere, setField, reset } = useDraft()
  const [customTags, addCustomTag] = useCustomList(CUSTOM_TAGS_STORAGE_KEY)
  const [customProductTypes, addCustomProductType, removeCustomProductTypeFromList] = useCustomList(CUSTOM_PRODUCT_TYPES_STORAGE_KEY)
  const [askConfirm, confirmDialog] = useConfirm()

  /** 刪除自訂的「賣什麼」：從清單拿掉，已經標在地圖上的也一起拿掉（有用到才先確認） */
  const removeCustomProductType = (type: string) => {
    const used = Object.values(draft.zoneTitles).filter((list) => list.includes(type)).length
    const remove = () => {
      removeCustomProductTypeFromList(type)
      removeTitleEverywhere(type)
    }
    if (used) askConfirm(`「${type}」有 ${used} 個櫃位正在用，刪除後地圖上也會一起拿掉。確定刪除？`, '刪除', remove)
    else remove()
  }
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null)
  const selectedZone = selectedZoneId ? resolveZone(selectedZoneId, draft.splits) : undefined
  const selectedBase = selectedZone ? zoneById(parseSegmentId(selectedZone.id).baseId) : undefined

  /**
   * 改變選取中櫃位的段數。切少時，被拿掉的段如果有標註，先確認再併到剩下的最後一段；
   * 正在看的段被拿掉的話，改成看那一段。
   */
  const changeSegments = (n: number) => {
    if (!selectedZone || !selectedBase) return
    const current = segmentCount(draft.splits, selectedBase)
    const apply = () => {
      setSegments(selectedBase.id, n)
      if (parseSegmentId(selectedZone.id).k > n) setSelectedZoneId(segmentId(selectedBase.id, n))
    }
    const removedWithContent = Array.from({ length: Math.max(0, current - n) }, (_, i) => segmentId(selectedBase.id, n + 1 + i))
      .filter((id) => draft.zoneTitles[id] || draft.entries[id])
    if (removedWithContent.length) {
      askConfirm(n === 1
        ? '其他段已經有標註，合回一整塊後會全部放在一起。確定？'
        : `第 ${n + 1}${current - n > 1 ? `～${current}` : ''} 段已經有標註，會合併到第 ${n} 段。確定？`, '合併', apply)
    } else apply()
  }
  // 至少有一個區塊標了「賣什麼」或商品，才有東西可以分享
  const hasAnything = Object.keys(draft.zoneTitles).length > 0 || Object.keys(draft.entries).length > 0

  // 三個步驟：① 標註（edit）→ ② 場次與地圖註記（note）→ ③ 預覽與分享（share）。
  // 不存進 localStorage，重新整理會回到標註頁。
  // 每往下一步就 pushState 一筆歷史，手機「返回」手勢才會回到上一步，而不是直接離開網站。
  const [page, setPage] = useState<Page>('edit')
  useEffect(() => {
    const onPop = () => {
      const state = history.state as { page?: Page } | null
      setPage(state?.page ?? 'edit')
      setSelectedZoneId(null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const goNext = (next: Page) => {
    leaveComment()
    setSelectedZoneId(null)
    setPicking(false)
    history.pushState({ page: next }, '')
    setPage(next)
    window.scrollTo(0, 0)
  }
  // 用 history.back() 回去，跟手機返回手勢走同一條路（會觸發上面的 popstate）
  const goBack = () => {
    leaveComment()
    history.back()
  }

  // ---- 第二步的地圖註記 ----
  const numbers = new Map(numberedComments(draft).map((c) => [c.zoneId, c.n]))
  const zoneLabel = (zoneId: string) => {
    const zone = resolveZone(zoneId, draft.splits)
    return zoneTitleText(draft, zoneId) ?? zone?.name ?? zoneId
  }
  const commentRows: CommentRow[] = draft.comments.map((c) => ({ ...c, label: zoneLabel(c.zoneId), n: numbers.get(c.zoneId) }))
  /** 離開一個區塊時，沒寫字的註記就不留 */
  const leaveComment = () => {
    if (!selectedZoneId) return
    const c = draft.comments.find((x) => x.zoneId === selectedZoneId)
    if (c && !c.text.trim()) removeComment(selectedZoneId)
  }
  const selectCommentZone = (zoneId: string) => {
    if (zoneId !== selectedZoneId) leaveComment()
    setSelectedZoneId(zoneId)
    setPicking(false)
  }
  /** 按「新增註記」：手機上地圖在面板上方，先捲回地圖，再讓地圖外框閃一下，提示要點區塊 */
  const [picking, setPicking] = useState(false)
  const noteMapRef = useRef<HTMLDivElement>(null)
  const startPicking = () => {
    leaveComment()
    setSelectedZoneId(null)
    setPicking(true)
    noteMapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const confirmReset = () =>
    askConfirm('清空所有標註，重新開始？', '清空', () => {
      reset()
      setSelectedZoneId(null)
    })

  return (
    <Container maxWidth="lg" sx={{ pt: 2, pb: 6 }}>
      <Box component="header" sx={{ mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
          <Typography variant="h1" sx={{ mt: 0.5, mb: 0.75 }}>{EVENT_TITLE} 現場地圖產生器</Typography>
          {/* 按鈕上寫的是「按下去會切到哪個模式」 */}
          <Button
            size="small"
            color="inherit"
            onClick={colorMode.toggle}
            startIcon={colorMode.mode === 'dark' ? <LightModeOutlined /> : <DarkModeOutlined />}
            sx={{ flexShrink: 0, color: 'text.secondary', fontWeight: 600 }}
          >
            {colorMode.mode === 'dark' ? '日間' : '黑暗'}
          </Button>
        </Box>
        <Typography variant="body2" color="text.secondary">
          ① 點區塊標賣什麼 → ② 填場次、加註記 → ③ 預覽與分享。非官方工具，資料只存在你的手機裡。
        </Typography>
      </Box>

      {page === 'edit'
        ? (
          <Box component="main" sx={TWO_COLUMN_SX}>
            <Box sx={MAP_COLUMN_SX}>
              <FloorMap draft={draft} selectedZoneId={selectedZoneId} onSelectZone={setSelectedZoneId} />
            </Box>

            {/* 標註表單放在側欄最上面：電腦版在地圖右邊；手機版側欄排在地圖下方 */}
            <div>
              {selectedZone
                ? (
                  <ZoneSheet
                    key={selectedZone.id}
                    zone={selectedZone}
                    titles={draft.zoneTitles[selectedZone.id] ?? []}
                    entries={draft.entries[selectedZone.id] ?? []}
                    customTags={customTags}
                    customProductTypes={customProductTypes}
                    onAddCustomTag={addCustomTag}
                    onAddCustomProductType={addCustomProductType}
                    onRemoveCustomProductType={removeCustomProductType}
                    onToggleTitle={(t) => toggleZoneTitle(selectedZone.id, t)}
                    onUpsert={(items, status) => upsertEntries(selectedZone.id, items, status)}
                    onRemove={(item) => removeEntry(selectedZone.id, item)}
                    onClose={() => setSelectedZoneId(null)}
                    segments={{
                      count: segmentCount(draft.splits, selectedBase!),
                      max: maxSegments(selectedBase!),
                      vertical: splitsVertically(selectedBase!),
                    }}
                    onChangeSegments={changeSegments}
                  />
                )
                : (
                  <Typography color="text.secondary" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 2 }}>
                    <TouchAppOutlined fontSize="small" />點地圖上的區塊開始標註
                  </Typography>
                )}
              <Section>
                <Button variant="contained" fullWidth onClick={() => goNext('note')} disabled={!hasAnything}>完成，下一步</Button>
                {!hasAnything && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>先點地圖上的區塊，標這一層賣什麼</Typography>
                )}
              </Section>
              <Button fullWidth color="inherit" onClick={confirmReset} sx={{ color: 'text.secondary' }}>清空重來</Button>
            </div>
          </Box>
        )
        : page === 'note'
          ? (
            // 第二步：場次、留言、地圖註記。地圖一樣放左邊，點區塊就是替它加註記
            <Box component="main" sx={TWO_COLUMN_SX}>
              <Box sx={{ gridColumn: { md: '1 / -1' } }}>
                <Button color="inherit" onClick={goBack}>← 回去修改標註</Button>
              </Box>
              <Box ref={noteMapRef} sx={{ ...MAP_COLUMN_SX, scrollMarginTop: 8 }}>
                {/* 一進來就看得到：地圖可以點來加註記（面板在手機上排在地圖下面，不一定會被看到） */}
                <Box
                  role="status"
                  sx={{
                    display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1, mb: 1, borderRadius: 1,
                    border: 2, borderColor: picking ? 'primary.main' : 'divider',
                    bgcolor: picking ? 'action.selected' : 'background.paper', fontWeight: picking ? 700 : 400,
                    transition: 'all .2s',
                  }}
                >
                  <AddLocationAltOutlined color="primary" />
                  {picking ? '請點一下要註記的區塊' : '點地圖上的區塊，可以加一句註記（例如：這區被拿光了）'}
                </Box>
                <Box
                  sx={{
                    borderRadius: 2,
                    // 按「新增註記」後，地圖外框閃兩下
                    animation: picking ? 'map-pick-pulse 1s ease-in-out 2' : 'none',
                    '@keyframes map-pick-pulse': {
                      '0%, 100%': { boxShadow: '0 0 0 0 transparent' },
                      '50%': { boxShadow: `0 0 0 6px ${theme.palette.primary.main}` },
                    },
                    // 電腦版地圖上方多了提示列，地圖再矮一點才不會超出視窗
                    '& .floor-map': { maxHeight: { md: 'calc(100vh - 96px)' } },
                  }}
                >
                  <FloorMap draft={draft} selectedZoneId={selectedZoneId} onSelectZone={selectCommentZone} />
                </Box>
              </Box>
              <div>
                <CommentPanel
                  rows={commentRows}
                  selected={selectedZoneId ? { zoneId: selectedZoneId, label: zoneLabel(selectedZoneId) } : undefined}
                  onSelect={selectCommentZone}
                  onChange={setComment}
                  onRemove={(zoneId) => {
                    removeComment(zoneId)
                    if (zoneId === selectedZoneId) setSelectedZoneId(null)
                  }}
                  onClose={() => { leaveComment(); setSelectedZoneId(null) }}
                  onStartPicking={startPicking}
                />
                <SessionPicker date={draft.date} session={draft.session} note={draft.note} onChange={setField} />
                <Button variant="contained" fullWidth onClick={() => goNext('share')}>下一步：預覽與分享</Button>
              </div>
            </Box>
          )
          : (
            // 第三步：預覽與分享；單欄置中
            <Box component="main" sx={{ maxWidth: 640, mx: 'auto' }}>
              <Button color="inherit" onClick={goBack} sx={{ mb: 1.5 }}>← 上一步</Button>
              <ExportPanel draft={draft} />
            </Box>
          )}

      {confirmDialog}
    </Container>
  )
}
