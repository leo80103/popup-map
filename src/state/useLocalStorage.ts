import { useEffect, useState } from 'react'

/**
 * 跟 useState 一樣，但會存在瀏覽器裡：重新整理頁面不會不見。
 * revive 可以在讀出舊資料時修正它（例如把日期改成今天、補上新欄位）。
 */
export function useLocalStorage<T>(key: string, initial: () => T, revive?: (saved: T) => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) return initial()
      const saved = JSON.parse(raw) as T
      return revive ? revive(saved) : saved
    } catch {
      return initial()
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // 無痕模式或容量滿了：不存也不影響使用
    }
  }, [key, value])

  return [value, setValue] as const
}
