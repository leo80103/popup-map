import { useMemo } from 'react'
import {
  AISLE_COLOR, AISLE_FONT_SIZE, FONT_FAMILY, MAP_COLORS, PILL_RADIUS, PILL_WEIGHT,
  QUEUE_COLOR, QUEUE_DASH, QUEUE_FONT_SIZE, QUEUE_TEXT, aisleGlyphs, computeMapLayout,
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

  return (
    <svg
      className="floor-map"
      viewBox={`0 0 ${map.width} ${map.height}`}
      role="group"
      aria-label="展場平面圖，點選區塊來標註商品"
      style={{ fontFamily: FONT_FAMILY }}
    >
      <rect x={6} y={6} width={map.width - 12} height={map.height - 12} rx={16}
        fill={MAP_COLORS.floor} stroke={MAP_COLORS.wall} strokeWidth={6} />

      <g aria-hidden="true" pointerEvents="none">
        {map.aisleLabels.flatMap((label) => aisleGlyphs(label)).map((g, i) => (
          <text key={i} x={g.x} y={g.y} fill={AISLE_COLOR} fontSize={AISLE_FONT_SIZE}
            textAnchor="middle" dominantBaseline="central">
            {g.ch}
          </text>
        ))}
      </g>

      <g aria-label={QUEUE_TEXT} pointerEvents="none">
        <text x={map.queue.textX} y={map.queue.textY} fill={QUEUE_COLOR} fontSize={QUEUE_FONT_SIZE} fontWeight={700}
          textAnchor="middle" dominantBaseline="central">
          {QUEUE_TEXT}
        </text>
        <line x1={map.queue.lineX1} x2={map.queue.lineX2} y1={map.queue.lineY} y2={map.queue.lineY}
          stroke={QUEUE_COLOR} strokeWidth={3} strokeDasharray={QUEUE_DASH.join(' ')} strokeLinecap="round" />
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
              fill={tagged ? MAP_COLORS.zoneTagged : MAP_COLORS.zone}
              // 點選中或設定過才變金黃色；選取中的框線加粗
              stroke={selected || tagged ? MAP_COLORS.zoneActive : MAP_COLORS.zoneStroke}
              strokeWidth={selected ? 6 : tagged ? 3 : 2}
            />
            {layout.titleLines.map((line, i) => (
              <text
                key={i} x={line.x} y={line.y}
                fill={layout.titleColor} fontSize={layout.titleSize} fontWeight={layout.titleWeight}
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
                    fill={MAP_COLORS.pillText} fontSize={layout.pillSize} fontWeight={PILL_WEIGHT}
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
    </svg>
  )
}
