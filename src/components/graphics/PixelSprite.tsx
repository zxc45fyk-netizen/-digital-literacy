import { memo, useMemo } from 'react'
import type { CSSProperties } from 'react'
import type { Grid } from './pixelGrid'
import { gridToRuns } from './pixelGrid'

interface Props {
  grid: Grid
  className?: string
  title?: string
  style?: CSSProperties
}

/** 픽셀 격자를 또렷한 SVG로 그린다 (크기는 CSS로 조절) */
export const PixelSprite = memo(function PixelSprite({ grid, className, title, style }: Props) {
  const runs = useMemo(() => gridToRuns(grid), [grid])
  const h = grid.length
  const w = grid[0]?.length ?? 0
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={`pixelated ${className ?? ''}`}
      style={style}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {runs.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1.02} fill={r.c} />
      ))}
    </svg>
  )
})
