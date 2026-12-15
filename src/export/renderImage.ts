import { EVENT_TITLE, HASHTAG, SITE_URL } from '../config'
import { groupsUsed, type ItemGroup } from '../data/tags'
import {
  AISLE_COLOR, AISLE_FONT_SIZE, MAP_COLORS, PILL_RADIUS, PILL_WEIGHT,
  QUEUE_COLOR, QUEUE_DASH, QUEUE_FONT_SIZE, QUEUE_TEXT, aisleGlyphs, computeMapLayout, fontSpec, type MapLayout,
} from '../map/layout'
import type { Draft } from '../types'
import { formatDateLabel } from '../util/date'

// Threads / IG 直式貼文的建議尺寸（4:5）；標註很多、地圖被撐高時，圖片會往下加長
export const IMAGE_WIDTH = 1080
const MIN_IMAGE_HEIGHT = 1350

const PAD = 40
const BG = '#17142a'
const GOLD = '#e0b84a'
/** 地圖下方留給 hashtag／網址那一行的空間 */
const FOOTER_SPACE = 90
const FOOTER_OFFSET = 42
/** 有商品標籤時，地圖下方加一行顏色圖例 */
const LEGEND_SPACE = 56
const LEGEND_FONT_SIZE = 24
const LEGEND_DOT = 9
/** 地圖最多縮到這個比例，再小字就看不清楚；還放不下就把圖片加長 */
const MIN_MAP_SCALE = 0.85

/** 把整張貼文圖畫到 canvas 上，回傳 PNG Blob */
export async function renderImage(draft: Draft): Promise<Blob> {
  await document.fonts?.ready

  const map = computeMapLayout(draft)
  const mapTop = headerHeight(draft)
  const legend = groupsUsed(Object.values(draft.entries).flat().map((e) => e.item))
  const bottomSpace = FOOTER_SPACE + (legend.length ? LEGEND_SPACE : 0)
  // 先試著塞進 4:5；塞不下就縮小地圖，但不小於 MIN_MAP_SCALE，再不夠就加長圖片
  const fitWidth = (IMAGE_WIDTH - 24 * 2) / map.width
  const fitHeight = (MIN_IMAGE_HEIGHT - bottomSpace - mapTop) / map.height
  const scale = Math.max(MIN_MAP_SCALE, Math.min(fitWidth, fitHeight))
  const imageHeight = Math.max(MIN_IMAGE_HEIGHT, Math.ceil(mapTop + map.height * scale + bottomSpace))

  const canvas = document.createElement('canvas')
  canvas.width = IMAGE_WIDTH
  canvas.height = imageHeight
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = BG
  ctx.fillRect(0, 0, IMAGE_WIDTH, imageHeight)

  drawHeader(ctx, draft)
  drawMap(ctx, map, mapTop, scale)
  if (legend.length) drawLegend(ctx, legend, mapTop + map.height * scale + LEGEND_SPACE / 2 + 4)
  drawFooter(ctx, imageHeight - FOOTER_OFFSET)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('圖片產生失敗'))), 'image/png'),
  )
}

/** 地圖從哪個 y 開始畫：有留言就多一行 */
function headerHeight(draft: Draft): number {
  return draft.note.trim() ? 194 : 152
}

/** 標題、場次、留言 */
function drawHeader(ctx: CanvasRenderingContext2D, draft: Draft) {
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = MAP_COLORS.text
  ctx.font = fontSpec(40, 700)
  ctx.fillText(EVENT_TITLE, PAD, 72)
  ctx.fillStyle = GOLD
  ctx.font = fontSpec(36, 700)
  ctx.fillText(`${formatDateLabel(draft.date)} ${draft.session} 場　現場狀況`, PAD, 124)

  const note = draft.note.trim()
  if (!note) return
  ctx.fillStyle = MAP_COLORS.textMuted
  ctx.font = fontSpec(26)
  ctx.fillText(fitText(ctx, `「${note}」`, IMAGE_WIDTH - PAD * 2), PAD, 172)
}

/** 畫平面圖：每個區塊的標題與標籤跟網頁上同一份版面計算 */
function drawMap(ctx: CanvasRenderingContext2D, map: MapLayout, top: number, scale: number) {
  const left = (IMAGE_WIDTH - map.width * scale) / 2

  ctx.save()
  ctx.translate(left, top)
  ctx.scale(scale, scale)

  ctx.fillStyle = MAP_COLORS.floor
  ctx.strokeStyle = MAP_COLORS.wall
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.roundRect(6, 6, map.width - 12, map.height - 12, 16)
  ctx.fill()
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = AISLE_COLOR
  ctx.font = fontSpec(AISLE_FONT_SIZE)
  for (const g of map.aisleLabels.flatMap((label) => aisleGlyphs(label))) ctx.fillText(g.ch, g.x, g.y)

  // 排隊線：跟網頁上的 SVG 同一份位置
  ctx.fillStyle = QUEUE_COLOR
  ctx.font = fontSpec(QUEUE_FONT_SIZE, 700)
  ctx.fillText(QUEUE_TEXT, map.queue.textX, map.queue.textY)
  ctx.save()
  ctx.strokeStyle = QUEUE_COLOR
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.setLineDash(QUEUE_DASH)
  ctx.beginPath()
  ctx.moveTo(map.queue.lineX1, map.queue.lineY)
  ctx.lineTo(map.queue.lineX2, map.queue.lineY)
  ctx.stroke()
  ctx.restore()

  for (const { zone, title, entries, layout } of map.zones) {
    const tagged = !!title || entries.length > 0
    ctx.fillStyle = tagged ? MAP_COLORS.zoneTagged : MAP_COLORS.zone
    // 跟畫面上的地圖一樣：設定過的櫃位框線才變金黃色
    ctx.strokeStyle = tagged ? MAP_COLORS.zoneActive : MAP_COLORS.zoneStroke
    ctx.lineWidth = tagged ? 3 : 2
    ctx.beginPath()
    ctx.roundRect(zone.x, zone.y, zone.w, zone.h, 8)
    ctx.fill()
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = layout.titleColor
    ctx.font = fontSpec(layout.titleSize, layout.titleWeight)
    for (const line of layout.titleLines) ctx.fillText(line.text, line.x, line.y)

    ctx.font = fontSpec(layout.pillSize, PILL_WEIGHT)
    for (const p of layout.pills) {
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.roundRect(p.x, p.y, p.w, p.h, PILL_RADIUS)
      ctx.fill()
      ctx.fillStyle = MAP_COLORS.pillText
      for (const line of p.lines) ctx.fillText(line.text, line.x, line.y + 1)
    }
  }
  ctx.restore()
}

/** 顏色圖例：● 主角群 ● 柱 …（只列這張圖有用到的組），置中排成一行 */
function drawLegend(ctx: CanvasRenderingContext2D, groups: ItemGroup[], y: number) {
  ctx.font = fontSpec(LEGEND_FONT_SIZE, 600)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  const GAP = 28
  const items = groups.map((g) => ({ ...g, w: LEGEND_DOT * 2 + 10 + ctx.measureText(g.label).width }))
  let x = (IMAGE_WIDTH - (items.reduce((s, i) => s + i.w, 0) + GAP * (items.length - 1))) / 2
  for (const item of items) {
    ctx.fillStyle = item.color
    ctx.beginPath()
    ctx.arc(x + LEGEND_DOT, y, LEGEND_DOT, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = MAP_COLORS.textMuted
    ctx.fillText(item.label, x + LEGEND_DOT * 2 + 10, y)
    x += item.w + GAP
  }
}

function drawFooter(ctx: CanvasRenderingContext2D, y: number) {
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillStyle = GOLD
  ctx.font = fontSpec(30, 700)
  ctx.fillText(HASHTAG, PAD, y)
  ctx.textAlign = 'right'
  ctx.fillStyle = MAP_COLORS.textMuted
  ctx.font = fontSpec(22)
  ctx.fillText(`非官方・網友現場回報｜${SITE_URL}`, IMAGE_WIDTH - PAD, y)
}

/** 一行放不下就截斷 */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1)
  return `${t}…`
}
