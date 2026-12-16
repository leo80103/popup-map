import qrcode from 'qrcode-generator'
import { EVENT_TITLE, HASHTAG, SITE_URL } from '../config'
import { groupsUsed, type ItemGroup } from '../data/tags'
import {
  AISLE_FONT_SIZE, MAP_PALETTES, PILL_RADIUS, PILL_WEIGHT, PIN_FONT_SIZE, PIN_R,
  QUEUE_DASH, QUEUE_FONT_SIZE, QUEUE_TEXT, aisleGlyphs, computeMapLayout, fontSpec, numberedComments, wrapChars,
  type ColorMode, type MapColors, type MapLayout,
} from '../map/layout'
import type { Draft } from '../types'
import { formatDateLabel } from '../util/date'

// 直式貼文的 4:5 比例；比 1080 寬一點，地圖的中島才放得下切段後的內容。標註很多、地圖被撐高時，圖片會往下加長
export const IMAGE_WIDTH = 1350
const MIN_IMAGE_HEIGHT = 1688

const PAD = 40
/**
 * 最底下：左邊 hashtag，右邊 QR code ＋「掃我也來標一張」。
 * 圖片會被轉傳到別的地方，看到的人掃 QR code 就能直接打開工具。
 */
const FOOTER_SPACE = 230
const QR_BOX = 172
const QR_BOTTOM = 36
const QR_URL = `https://${SITE_URL}`
/** 有商品標籤時，地圖下方加一行顏色圖例 */
const LEGEND_SPACE = 56
const LEGEND_FONT_SIZE = 24
const LEGEND_DOT = 9
/** 地圖下方的註記清單：① 說明文字（太長就折行，後面的行跟文字對齊） */
const COMMENT_FONT_SIZE = 38
const COMMENT_LINE_H = 54
const COMMENT_GAP = 12
const COMMENT_TOP = 32
/** 清單前面的編號圓圈跟著字放大 */
const COMMENT_PIN_R = 24
const COMMENT_PIN_FONT_SIZE = 28
const COMMENT_TEXT_X = PAD + COMMENT_PIN_R * 2 + 16
/** 地圖最多縮到這個比例，再小字就看不清楚；還放不下就把圖片加長 */
const MIN_MAP_SCALE = 0.85

/** 把整張貼文圖畫到 canvas 上，回傳 PNG Blob。配色跟著網頁目前的日間／黑暗模式 */
export async function renderImage(draft: Draft, mode: ColorMode): Promise<Blob> {
  const c = MAP_PALETTES[mode]
  await document.fonts?.ready

  const map = computeMapLayout(draft)
  const mapTop = headerHeight(draft)
  const legend = groupsUsed(Object.values(draft.entries).flat().map((e) => e.item))
  const comments = layoutComments(draft)
  const commentsSpace = comments.length ? COMMENT_TOP + comments.reduce((s, c) => s + c.lines.length * COMMENT_LINE_H + COMMENT_GAP, 0) : 0
  const bottomSpace = commentsSpace + FOOTER_SPACE + (legend.length ? LEGEND_SPACE : 0)
  // 先試著塞進 4:5；塞不下就縮小地圖，但不小於 MIN_MAP_SCALE，再不夠就加長圖片
  const fitWidth = (IMAGE_WIDTH - 24 * 2) / map.width
  const fitHeight = (MIN_IMAGE_HEIGHT - bottomSpace - mapTop) / map.height
  const scale = Math.max(MIN_MAP_SCALE, Math.min(fitWidth, fitHeight))
  const imageHeight = Math.max(MIN_IMAGE_HEIGHT, Math.ceil(mapTop + map.height * scale + bottomSpace))

  const canvas = document.createElement('canvas')
  canvas.width = IMAGE_WIDTH
  canvas.height = imageHeight
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = c.background
  ctx.fillRect(0, 0, IMAGE_WIDTH, imageHeight)

  drawHeader(ctx, c, draft)
  drawMap(ctx, c, map, mapTop, scale)
  const mapBottom = mapTop + map.height * scale
  if (comments.length) drawComments(ctx, c, comments, mapBottom + COMMENT_TOP)
  if (legend.length) drawLegend(ctx, c, legend, mapBottom + commentsSpace + LEGEND_SPACE / 2 + 4)
  drawFooter(ctx, c, imageHeight - QR_BOTTOM - QR_BOX)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('圖片產生失敗'))), 'image/png'),
  )
}

/** 地圖從哪個 y 開始畫：有留言就多一行 */
function headerHeight(draft: Draft): number {
  return draft.note.trim() ? 194 : 152
}

/** 標題、場次、留言 */
function drawHeader(ctx: CanvasRenderingContext2D, c: MapColors, draft: Draft) {
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = c.text
  ctx.font = fontSpec(40, 700)
  ctx.fillText(EVENT_TITLE, PAD, 72)
  ctx.fillStyle = c.accent
  ctx.font = fontSpec(36, 700)
  ctx.fillText(`${formatDateLabel(draft.date)} ${draft.session} 場　現場狀況`, PAD, 124)

  const note = draft.note.trim()
  if (!note) return
  ctx.fillStyle = c.textMuted
  ctx.font = fontSpec(26)
  ctx.fillText(fitText(ctx, `「${note}」`, IMAGE_WIDTH - PAD * 2), PAD, 172)
}

/** 畫平面圖：每個區塊的標題與標籤跟網頁上同一份版面計算 */
function drawMap(ctx: CanvasRenderingContext2D, c: MapColors, map: MapLayout, top: number, scale: number) {
  const left = (IMAGE_WIDTH - map.width * scale) / 2

  ctx.save()
  ctx.translate(left, top)
  ctx.scale(scale, scale)

  ctx.fillStyle = c.floor
  ctx.strokeStyle = c.wall
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.roundRect(6, 6, map.width - 12, map.height - 12, 16)
  ctx.fill()
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = c.aisle
  ctx.font = fontSpec(AISLE_FONT_SIZE)
  for (const g of map.aisleLabels.flatMap((label) => aisleGlyphs(label))) ctx.fillText(g.ch, g.x, g.y)

  // 排隊線：跟網頁上的 SVG 同一份位置
  ctx.fillStyle = c.queue
  ctx.font = fontSpec(QUEUE_FONT_SIZE, 700)
  ctx.fillText(QUEUE_TEXT, map.queue.textX, map.queue.textY)
  ctx.save()
  ctx.strokeStyle = c.queue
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
    ctx.fillStyle = tagged ? c.zoneTagged : c.zone
    // 跟畫面上的地圖一樣：設定過的櫃位框線才變金黃色
    ctx.strokeStyle = tagged ? c.zoneActive : c.zoneStroke
    ctx.lineWidth = tagged ? 3 : 2
    ctx.beginPath()
    ctx.roundRect(zone.x, zone.y, zone.w, zone.h, 8)
    ctx.fill()
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = layout.titleMuted ? c.textMuted : c.text
    ctx.font = fontSpec(layout.titleSize, layout.titleWeight)
    for (const line of layout.titleLines) ctx.fillText(line.text, line.x, line.y)

    ctx.font = fontSpec(layout.pillSize, PILL_WEIGHT)
    for (const p of layout.pills) {
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.roundRect(p.x, p.y, p.w, p.h, PILL_RADIUS)
      ctx.fill()
      ctx.fillStyle = c.pillText
      for (const line of p.lines) ctx.fillText(line.text, line.x, line.y + 1)
    }
  }
  // 註記編號：畫在所有區塊之後，跟網頁上的 SVG 同一份位置
  for (const pin of map.pins) drawPin(ctx, c, pin.n, pin.x, pin.y)
  ctx.restore()
}

function drawPin(ctx: CanvasRenderingContext2D, c: MapColors, n: number, x: number, y: number, r = PIN_R, fontSize = PIN_FONT_SIZE) {
  ctx.fillStyle = c.pin
  ctx.strokeStyle = c.floor
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = c.pinText
  ctx.font = fontSpec(fontSize, 700)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(n), x, y + 1)
}

/** 註記先折好行，才知道要留多少高度 */
function layoutComments(draft: Draft) {
  return numberedComments(draft).map(({ n, text }) => ({
    n,
    lines: wrapChars(text, IMAGE_WIDTH - COMMENT_TEXT_X - PAD, COMMENT_FONT_SIZE),
  }))
}

function drawComments(ctx: CanvasRenderingContext2D, c: MapColors, comments: ReturnType<typeof layoutComments>, top: number) {
  let y = top
  for (const { n, lines } of comments) {
    drawPin(ctx, c, n, PAD + COMMENT_PIN_R, y + COMMENT_LINE_H / 2, COMMENT_PIN_R, COMMENT_PIN_FONT_SIZE)
    ctx.fillStyle = c.text
    ctx.font = fontSpec(COMMENT_FONT_SIZE)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    lines.forEach((line, i) => ctx.fillText(line, COMMENT_TEXT_X, y + COMMENT_LINE_H / 2 + i * COMMENT_LINE_H))
    y += lines.length * COMMENT_LINE_H + COMMENT_GAP
  }
}

/** 顏色圖例：● 主角群 ● 柱 …（只列這張圖有用到的組），置中排成一行 */
function drawLegend(ctx: CanvasRenderingContext2D, c: MapColors, groups: ItemGroup[], y: number) {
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
    ctx.fillStyle = c.textMuted
    ctx.fillText(item.label, x + LEGEND_DOT * 2 + 10, y)
    x += item.w + GAP
  }
}

/** top：QR code 方塊的上緣 */
function drawFooter(ctx: CanvasRenderingContext2D, c: MapColors, top: number) {
  const qrX = IMAGE_WIDTH - PAD - QR_BOX
  const midY = top + QR_BOX / 2
  drawQrCode(ctx, QR_URL, qrX, top, QR_BOX)

  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillStyle = c.accent
  ctx.font = fontSpec(34, 700)
  ctx.fillText(HASHTAG, PAD, midY)

  const textX = qrX - 24
  ctx.textAlign = 'right'
  ctx.fillStyle = c.text
  ctx.font = fontSpec(30, 700)
  ctx.fillText('掃我，也來標一張現場地圖', textX, midY - 22)
  ctx.fillStyle = c.textMuted
  ctx.font = fontSpec(24)
  ctx.fillText(`${SITE_URL}・非官方・免登入`, textX, midY + 22)
}

/**
 * QR code 一律白底深色格子（黑暗模式也一樣）：手機相機對「淺底深格」最好掃。
 * 四周留 2 格白邊，掃描器才找得到定位點。
 */
function drawQrCode(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  const count = qr.getModuleCount()
  const QUIET = 2
  // 每格取整數像素，格子之間才不會有細縫
  const cell = Math.floor(size / (count + QUIET * 2))
  const offset = (size - cell * count) / 2

  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.roundRect(x, y, size, size, 14)
  ctx.fill()
  ctx.fillStyle = '#1d1810'
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) ctx.fillRect(Math.round(x + offset) + col * cell, Math.round(y + offset) + row * cell, cell, cell)
    }
  }
}

/** 一行放不下就截斷 */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1)
  return `${t}…`
}
