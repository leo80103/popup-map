# popup-map：快閃店現場地圖產生器

讓去過快閃店的人，在 1 分鐘內做出一張「哪區有什麼、賣完了沒」的地圖圖片，再自己貼到 Threads。

- 網站**不收集、不顯示**任何人的回報，只是製圖工具；資料只存在使用者自己的瀏覽器（localStorage）
- 純前端（React + Vite + TypeScript），沒有後端、沒有 AI
- 目前設定：2026 ufotable WEBSHOP POP-UP 展（台北，2026/12/11–2027/1/24）

## 開發

```bash
pnpm install
pnpm dev      # http://localhost:5173
pnpm build    # 型別檢查 + 建置到 dist/
pnpm lint
```

## 換一場活動要改的檔案

| 檔案 | 內容 |
|---|---|
| `src/config.ts` | 活動名稱、Threads 主題標籤、網址、梯次時間、時區 |
| `src/data/zones.ts` | 平面圖區塊（尺寸由走道與櫃子寬度算出）；中島分前後兩層、櫃子之間保留走道，只用中性的位置名稱 |
| `src/data/tags.ts` | 「這層賣什麼」的預設選項、商品標籤、狀態與記號（○△×↻） |

## 結構

| 路徑 | 用途 |
|---|---|
| `src/components/FloorMap.tsx` | 網頁上的 SVG 平面圖 |
| `src/components/ZoneSheet.tsx` | 點區塊後的標註面板（選商品 → 選狀態） |
| `src/export/renderImage.ts` | 用 canvas 畫 1080×1350 的分享圖 |
| `src/export/caption.ts` | 產生貼文文案（含主題標籤） |
| `src/map/layout.ts` | 每個區塊的標題與標籤排版（SVG 與 canvas 共用同一份計算，兩邊才會長得一樣） |

## 注意

- 平面圖參考 Threads 網友手繪的 3D 地圖**自行重畫**，位置為大概，區塊名稱不沿用原圖；每層賣什麼由使用者自己標。上線前建議私訊原作者致謝或邀請合作
- 打開頁面時日期與梯次一律重設成「今天、現在這個小時」；同一天的標註會保留，隔天自動清空
- 不使用官方 logo、角色圖、商品照片
- Threads 一篇貼文只能有一個主題標籤，文案只放 `HASHTAG`
- 分享按鈕用 Web Share API；Threads App 收到分享時會不會帶文字要用手機實測，所以分享時也會同時把文案複製到剪貼簿
