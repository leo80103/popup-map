import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlined from '@mui/icons-material/LightModeOutlined'
import TouchAppOutlined from '@mui/icons-material/TouchAppOutlined'
import { useEffect, useState } from 'react'
import { EVENT_TITLE } from './config'
import { CUSTOM_PRODUCT_TYPES_STORAGE_KEY, CUSTOM_TAGS_STORAGE_KEY } from './data/tags'
import { maxSegments, parseSegmentId, resolveZone, segmentCount, segmentId, splitsVertically, zoneById } from './data/zones'
import { useConfirm } from './components/ConfirmDialog'
import { ExportPanel } from './components/ExportPanel'
import { FloorMap } from './components/FloorMap'
import { Section } from './components/Section'
import { SessionPicker } from './components/SessionPicker'
import { ZoneSheet } from './components/ZoneSheet'
import { useColorMode } from './state/colorModeContext'
import { useDraft } from './state/useDraft'
import { useLocalStorage } from './state/useLocalStorage'

const MAX_CUSTOM_TAGS = 30

/** 自訂標籤只存在這台裝置；重複的不加、太多就丟掉最舊的 */
function useCustomList(key: string) {
  const [list, setList] = useLocalStorage<string[]>(key, () => [])
  const add = (tag: string) => setList((tags) => (tags.includes(tag) ? tags : [...tags, tag].slice(-MAX_CUSTOM_TAGS)))
  const remove = (tag: string) => setList((tags) => tags.filter((t) => t !== tag))
  return [list, add, remove] as const
}

export default function App() {
  const colorMode = useColorMode()
  const { draft, setSegments, upsertEntries, removeEntry, toggleZoneTitle, removeTitleEverywhere, setField, reset } = useDraft()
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

  // 兩頁：標註（edit）→ 按「完成」→ 場次與分享（share）。
  // 不存進 localStorage，重新整理會回到標註頁。
  // 進分享頁時 pushState 一筆歷史，手機「返回」手勢才會回到標註頁，而不是直接離開網站。
  const [page, setPage] = useState<'edit' | 'share'>('edit')
  useEffect(() => {
    const onPop = () => setPage('edit')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const goShare = () => {
    setSelectedZoneId(null)
    history.pushState({ page: 'share' }, '')
    setPage('share')
    window.scrollTo(0, 0)
  }
  // 用 history.back() 回去，跟手機返回手勢走同一條路（會觸發上面的 popstate）
  const goEdit = () => history.back()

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
          點區塊 → 標這層賣什麼、選商品 → 下一步填場次、產生圖片分享。非官方工具，資料只存在你的手機裡。
        </Typography>
      </Box>

      {page === 'edit'
        ? (
          // 手機：地圖在上、設定在下；電腦（md 以上）：地圖固定在左、設定在右
          <Box component="main" sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'minmax(0, 3fr) minmax(0, 2fr)' }, alignItems: 'start' }}>
            <Box
              sx={{
                // 電腦版地圖 sticky，而且整張圖一定塞進視窗高度：地圖被標註撐高時等比例縮小，
                // 不出現捲動軸，編輯右邊時永遠看得到整張地圖
                position: { md: 'sticky' }, top: { md: 16 },
                '& .floor-map': { maxHeight: { md: 'calc(100vh - 32px)' } },
              }}
            >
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
                <Button variant="contained" fullWidth onClick={goShare} disabled={!hasAnything}>完成，下一步</Button>
                {!hasAnything && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>先點地圖上的區塊，標這一層賣什麼</Typography>
                )}
              </Section>
              <Button fullWidth color="inherit" onClick={confirmReset} sx={{ color: 'text.secondary' }}>清空重來</Button>
            </div>
          </Box>
        )
        : (
          // 第二頁：場次、留言、預覽與分享；單欄置中
          <Box component="main" sx={{ maxWidth: 640, mx: 'auto' }}>
            <Button color="inherit" onClick={goEdit} sx={{ mb: 1.5 }}>← 回去修改標註</Button>
            <SessionPicker date={draft.date} session={draft.session} note={draft.note} onChange={setField} />
            <ExportPanel draft={draft} />
          </Box>
        )}

      {confirmDialog}
    </Container>
  )
}
