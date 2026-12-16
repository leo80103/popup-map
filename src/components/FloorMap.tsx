import { useTheme } from '@mui/material/styles'
import { useMemo, type CSSProperties } from 'react'
import {
  AISLE_FONT_SIZE, FONT_FAMILY, MAP_PALETTES, PILL_RADIUS, PILL_WEIGHT, PIN_FONT_SIZE, PIN_R,
  QUEUE_DASH, QUEUE_FONT_SIZE, QUEUE_TEXT, aisleGlyphs, computeMapLayout,
} from '../map/layout'
import type { Draft } from '../types'

interface Props {
  draft: Draft
  selectedZoneId: string | null
  onSelectZone: (zoneId: string) => void
}

export function FloorMap({ draft, selectedZoneId, onSelectZone }: Props) {
  // 區塊會依內容撐高，整張圖的大小跟著標註變
  const map = useMemo(() => computeMapLayout(draft), [draft])
  // 跟著 MUI 主題的日間／黑暗模式換配色
  const colors = MAP_PALETTES[useTheme().palette.mode]

  return (
    <svg
      className="floor-map"
      viewBox={`0 0 ${map.width} ${map.height}`}
      role="group"
      aria-label="展場平面圖，點選區塊來標註商品"
      // --hover-brightness 給 index.css 的 hover 效果用
      style={{ fontFamily: FONT_FAMILY, '--hover-brightness': colors.hoverBrightness } as CSSProperties}
    >
      <rect x={6} y={6} width={map.width - 12} height={map.height - 12} rx={16}
        fill={colors.floor} stroke={colors.wall} strokeWidth={6} />

      <g aria-hidden="true" pointerEvents="none">
        {map.aisleLabels.flatMap((label) => aisleGlyphs(label)).map((g, i) => (
          <text key={i} x={g.x} y={g.y} fill={colors.aisle} fontSize={AISLE_FONT_SIZE}
            textAnchor="middle" dominantBaseline="central">
            {g.ch}
          </text>
        ))}
      </g>

      <g aria-label={QUEUE_TEXT} pointerEvents="none">
        <text x={map.queue.textX} y={map.queue.textY} fill={colors.queue} fontSize={QUEUE_FONT_SIZE} fontWeight={700}
          textAnchor="middle" dominantBaseline="central">
          {QUEUE_TEXT}
        </text>
        <line x1={map.queue.lineX1} x2={map.queue.lineX2} y1={map.queue.lineY} y2={map.queue.lineY}
          stroke={colors.queue} strokeWidth={3} strokeDasharray={QUEUE_DASH.join(' ')} strokeLinecap="round" />
      </g>

      {map.zones.map(({ zone, title, entries, layout }) => {
        const selected = zone.id === selectedZoneId
        const tagged = !!title || entries.length > 0

        return (
          <g
            key={zone.id}
            className="zone"
            onClick={() => onSelectZone(zone.id)}
            role="button"
            tabIndex={0}
            aria-label={`${title ?? zone.name}，已標註 ${entries.length} 項`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectZone(zone.id) }
            }}
          >
            <rect
              x={zone.x} y={zone.y} width={zone.w} height={zone.h} rx={8}
              fill={tagged ? colors.zoneTagged : colors.zone}
              // 點選中或設定過才變金黃色；選取中的框線加粗
              stroke={selected || tagged ? colors.zoneActive : colors.zoneStroke}
              strokeWidth={selected ? 6 : tagged ? 3 : 2}
            />
            {layout.titleLines.map((line, i) => (
              <text
                key={i} x={line.x} y={line.y}
                fill={layout.titleMuted ? colors.textMuted : colors.text} fontSize={layout.titleSize} fontWeight={layout.titleWeight}
                textAnchor="middle" dominantBaseline="central"
              >
                {line.text}
              </text>
            ))}
            {layout.pills.map((p, i) => (
              <g key={i}>
                <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={PILL_RADIUS} fill={p.color} />
                {p.lines.map((line, j) => (
                  <text
                    key={j} x={line.x} y={line.y}
                    fill={colors.pillText} fontSize={layout.pillSize} fontWeight={PILL_WEIGHT}
                    textAnchor="middle" dominantBaseline="central"
                  >
                    {line.text}
                  </text>
                ))}
              </g>
            ))}
          </g>
        )
      })}

      {/* 註記編號：畫在所有區塊之後才不會被蓋住；不吃點擊，點下去還是選到底下的區塊 */}
      <g pointerEvents="none" aria-hidden="true">
        {map.pins.map((pin) => (
          <g key={pin.n}>
            <circle cx={pin.x} cy={pin.y} r={PIN_R} fill={colors.pin} stroke={colors.floor} strokeWidth={3} />
            <text x={pin.x} y={pin.y} fill={colors.pinText} fontSize={PIN_FONT_SIZE} fontWeight={700}
              textAnchor="middle" dominantBaseline="central">
              {pin.n}
            </text>
          </g>
        ))}
      </g>
    </svg>
  )
}
