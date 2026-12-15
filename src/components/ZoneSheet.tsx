import { useState } from 'react'
import { PRESET_ITEM_GROUPS, PRESET_PRODUCT_TYPES } from '../data/tags'
import type { Entry, StatusId, Zone } from '../types'

interface Props {
  zone: Zone
  titles: string[]
  entries: Entry[]
  customTags: string[]
  customProductTypes: string[]
  onAddCustomTag: (tag: string) => void
  onAddCustomProductType: (type: string) => void
  onToggleTitle: (title: string) => void
  onUpsert: (items: string[], status: StatusId) => void
  onRemove: (item: string) => void
  onClose: () => void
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
    <form className="custom-tag" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_TAG_LENGTH}
        placeholder={placeholder} aria-label={label} />
      <button type="submit" className="btn" disabled={!text.trim()}>建立</button>
    </form>
  )
}

/**
 * 點區塊後跳出的面板：
 * ① 這一層賣什麼（可複選，會成為地圖上的標題）
 * ② 點商品就加進去（預設有貨）；再點一次商品就移除
 */
export function ZoneSheet({
  zone, titles, entries, customTags, customProductTypes,
  onAddCustomTag, onAddCustomProductType, onToggleTitle, onUpsert, onRemove, onClose,
}: Props) {
  const productTypes = [...PRESET_PRODUCT_TYPES, ...customProductTypes.filter((t) => !PRESET_PRODUCT_TYPES.includes(t))]
  const groups = customTags.length
    ? [...PRESET_ITEM_GROUPS, { label: '我的自訂標籤', items: customTags }]
    : PRESET_ITEM_GROUPS
  const existing = new Set(entries.map((e) => e.item))

  const toggle = (item: string) => {
    if (existing.has(item)) onRemove(item)
    else onUpsert([item], DEFAULT_STATUS)
  }

  return (
    <div className="sheet" role="dialog" aria-label={`標註 ${zone.name}`}>
      <div className="sheet__header">
        <div>
          <h2>{titles.length ? titles.join('・') : '（還沒標賣什麼）'}</h2>
          <span className="sheet__position">{zone.name}</span>
        </div>
        <button type="button" className="btn btn--ghost" onClick={onClose}>完成</button>
      </div>

      <p className="sheet__hint">① 這一層賣什麼？（可多選，會顯示成地圖上的標題）</p>
      <div className="chips">
        {productTypes.map((t) => (
          <button
            key={t} type="button"
            className={`chip ${titles.includes(t) ? 'is-selected' : ''}`}
            aria-pressed={titles.includes(t)}
            onClick={() => onToggleTitle(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <CustomInput
        placeholder="找不到？自己建立（例如：聯名飲料杯）"
        label="自訂商品類型"
        onSubmit={(t) => { onAddCustomProductType(t); if (!titles.includes(t)) onToggleTitle(t) }}
      />

      <p className="sheet__hint">② 有哪些商品？（可多選，再點一次取消）</p>
      {groups.map((g) => (
        <div key={g.label} className="chip-group">
          <span className="chip-group__label">{g.label}</span>
          <div className="chips">
            {g.items.map((item) => (
              <button
                key={item} type="button"
                className={`chip ${existing.has(item) ? 'is-selected' : ''}`}
                onClick={() => toggle(item)}
                aria-pressed={existing.has(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      ))}
      <CustomInput
        placeholder="找不到？自己建立標籤"
        label="自訂標籤名稱"
        onSubmit={(t) => { onAddCustomTag(t); if (!existing.has(t)) onUpsert([t], DEFAULT_STATUS) }}
      />
    </div>
  )
}
