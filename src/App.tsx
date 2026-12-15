import { useEffect, useRef, useState } from 'react'
import { EVENT_TITLE } from './config'
import { CUSTOM_PRODUCT_TYPES_STORAGE_KEY, CUSTOM_TAGS_STORAGE_KEY } from './data/tags'
import { zoneById } from './data/zones'
import { ExportPanel } from './components/ExportPanel'
import { FloorMap } from './components/FloorMap'
import { SessionPicker } from './components/SessionPicker'
import { ZoneSheet } from './components/ZoneSheet'
import { useDraft } from './state/useDraft'
import { useLocalStorage } from './state/useLocalStorage'

const MAX_CUSTOM_TAGS = 30

/** 自訂標籤只存在這台裝置；重複的不加、太多就丟掉最舊的 */
function useCustomList(key: string) {
  const [list, setList] = useLocalStorage<string[]>(key, () => [])
  const add = (tag: string) => setList((tags) => (tags.includes(tag) ? tags : [...tags, tag].slice(-MAX_CUSTOM_TAGS)))
  return [list, add] as const
}

export default function App() {
  const { draft, upsertEntries, removeEntry, toggleZoneTitle, setField, reset } = useDraft()
  const [customTags, addCustomTag] = useCustomList(CUSTOM_TAGS_STORAGE_KEY)
  const [customProductTypes, addCustomProductType] = useCustomList(CUSTOM_PRODUCT_TYPES_STORAGE_KEY)
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null)
  const selectedZone = selectedZoneId ? zoneById(selectedZoneId) : undefined
  // 按「完成」之後才顯示預覽與分享；不存進 localStorage，重新整理會回到未完成
  const [done, setDone] = useState(false)
  const hasEntries = Object.keys(draft.entries).length > 0
  const exportRef = useRef<HTMLDivElement>(null)

  // 手機上側欄排在地圖下方，按完成後把場次與預覽捲進畫面
  useEffect(() => {
    if (done) exportRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [done])

  const confirmReset = () => {
    if (confirm('清空所有標註，重新開始？')) {
      reset()
      setSelectedZoneId(null)
      setDone(false)
    }
  }

  return (
    <div className="app">
      <header className="app__header">
        <h1>{EVENT_TITLE} 現場地圖產生器</h1>
        <p>點區塊 → 標這層賣什麼、選商品和狀態 → 產生圖片分享。非官方工具，資料只存在你的手機裡。</p>
      </header>

      <main className="layout">
        <div className="layout__map">
          <FloorMap draft={draft} selectedZoneId={selectedZoneId} onSelectZone={setSelectedZoneId} />
        </div>

        {/* 標註表單放在側欄最上面：電腦版在地圖右邊；手機版側欄排在地圖下方，順序跟原本一樣 */}
        <div className="layout__side">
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
                onToggleTitle={(t) => toggleZoneTitle(selectedZone.id, t)}
                onUpsert={(items, status) => upsertEntries(selectedZone.id, items, status)}
                onRemove={(item) => removeEntry(selectedZone.id, item)}
                onClose={() => setSelectedZoneId(null)}
              />
            )
            : <p className="hint hint--center">👆 點地圖上的區塊開始標註</p>}
          {/* 場次和想說的話也在按「完成」之後才填 */}
          {done
            ? (
              <div ref={exportRef}>
                <SessionPicker date={draft.date} session={draft.session} note={draft.note} onChange={setField} />
                <ExportPanel draft={draft} />
              </div>
            )
            : (
              <section className="panel">
                <button type="button" className="btn btn--primary done-btn" onClick={() => setDone(true)} disabled={!hasEntries}>
                  完成，產生圖片
                </button>
                {!hasEntries && <p className="hint">先在地圖上標至少一項商品</p>}
              </section>
            )}
          <button type="button" className="btn btn--ghost reset" onClick={confirmReset}>清空重來</button>
        </div>
      </main>
    </div>
  )
}
