import type { IngredientId } from '../../types'
import { INGREDIENT_MAP } from '../../data/drinks'
import { liquidOf } from '../../lib/brewing'

// 제조 트레이의 큰 유리컵 (SVG 픽셀). 재료를 넣으면 색이 섞이며 차오르고, 토핑이 위에서 떨어진다.
// 논리 좌표 48×60. 컵 안쪽은 계단 모양 clipPath로 픽셀 느낌을 살린다.

const RIM = 16
const BOTTOM = 54
const DEPTH = BOTTOM - RIM // 38
const INNER = '9,16 35,16 35,29 34,29 34,42 33,42 33,54 11,54 11,42 10,42 10,29 9,29'

interface Props {
  items: IngredientId[]
  /** 방금 부은 재료 (붓는 물줄기 효과) */
  pour?: { id: IngredientId; n: number } | null
  steam?: boolean
  done?: boolean
  animate: boolean
  className?: string
}

export function AnimatedCup({ items, pour, steam, done, animate, className }: Props) {
  const { level, color, syrup } = liquidOf(items)
  const surfaceY = BOTTOM - DEPTH * level
  const toppings = items.filter((i) => INGREDIENT_MAP[i].kind === 'topping')
  const soda = items.includes('soda')
  const ease = animate ? 'transform 0.8s cubic-bezier(0.3, 1.2, 0.5, 1), fill 0.7s ease' : 'none'
  const names = items.map((i) => INGREDIENT_MAP[i].name).join(', ')

  return (
    <svg
      viewBox="0 0 48 60"
      className={`pixelated overflow-visible ${className ?? ''}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={items.length ? `컵에 담긴 재료: ${names}` : '빈 컵'}
    >
      <defs>
        <clipPath id="cup-inner">
          <polygon points={INNER} />
        </clipPath>
      </defs>

      {/* 받침 접시 */}
      <rect x="3" y="55" width="38" height="2" fill="#c9b79c" />
      <rect x="5" y="57" width="34" height="1" fill="#8f7d63" />

      {/* 손잡이 */}
      <rect x="35" y="22" width="8" height="2" fill="#2a1a22" />
      <rect x="41" y="22" width="2" height="20" fill="#2a1a22" />
      <rect x="35" y="40" width="8" height="2" fill="#2a1a22" />
      <rect x="36" y="24" width="5" height="16" fill="#b9d6de" opacity="0.5" />

      {/* 유리 바탕 */}
      <polygon points={INNER} fill="#f4fbfd" opacity="0.85" />

      <g clipPath="url(#cup-inner)">
        {/* 음료 */}
        <rect
          x="8"
          y={RIM}
          width="28"
          height={DEPTH}
          fill={color ?? 'transparent'}
          style={{ transform: `scaleY(${level})`, transformOrigin: 'bottom', transformBox: 'fill-box', transition: ease }}
        />
        {/* 표면 반짝임 */}
        {color && (
          <rect
            x="8"
            y={BOTTOM - 1}
            width="28"
            height="1"
            fill="#ffffff"
            opacity="0.45"
            style={{ transform: `translateY(${-(DEPTH * level - 1)}px)`, transition: ease }}
          />
        )}
        {/* 바닥에 가라앉은 시럽 */}
        <rect x="8" y={BOTTOM - 4} width="28" height="4" fill={syrup ?? 'transparent'} style={{ transition: ease, opacity: syrup ? 1 : 0 }} />
        {/* 탄산 방울 */}
        {soda &&
          animate &&
          [12, 17, 22, 27, 31].map((x, i) => (
            <rect
              key={x}
              x={x}
              y={BOTTOM - 3}
              width="1"
              height="1"
              fill="#ffffff"
              className="anim-bubble"
              style={{ animationDelay: `${i * 0.35}s` }}
            />
          ))}
        {/* 얼음 */}
        {toppings.includes('ice') && (
          <g className={animate ? 'anim-sdrop' : ''}>
            {[
              [13, surfaceY - 2],
              [20, surfaceY - 3],
              [26, surfaceY - 1],
            ].map(([x, y], i) => (
              <g key={i}>
                <rect x={x} y={Math.max(RIM, y)} width="6" height="6" fill="#cdefff" opacity="0.92" />
                <rect x={x} y={Math.max(RIM, y)} width="2" height="1" fill="#ffffff" />
                <rect x={x + 5} y={Math.max(RIM, y) + 1} width="1" height="5" fill="#9fcfe6" />
              </g>
            ))}
          </g>
        )}
      </g>

      {/* 유리 반사광과 테두리 */}
      <rect x="12" y="19" width="1" height="30" fill="#ffffff" opacity="0.7" />
      <polygon points={INNER} fill="none" stroke="#2a1a22" strokeWidth="1" />
      <rect x="8" y="15" width="28" height="1" fill="#b9d6de" />

      {/* 휘핑크림 */}
      {toppings.includes('whip') && (
        <g className={animate ? 'anim-sdrop' : ''}>
          <rect x="9" y="11" width="26" height="5" fill="#fffaf0" />
          <rect x="12" y="7" width="20" height="4" fill="#fffaf0" />
          <rect x="16" y="4" width="12" height="3" fill="#fffaf0" />
          <rect x="20" y="2" width="4" height="2" fill="#fffaf0" />
          <rect x="14" y="10" width="3" height="1" fill="#e8dcc6" />
          <rect x="26" y="13" width="4" height="1" fill="#e8dcc6" />
          <rect x="9" y="15" width="26" height="1" fill="#e8dcc6" />
        </g>
      )}
      {/* 마시멜로 */}
      {toppings.includes('marshmallow') && (
        <g className={animate ? 'anim-sdrop' : ''}>
          {(toppings.includes('whip')
            ? [
                [12, 6, '#ffb3c8'],
                [19, 3, '#fffaf6'],
                [26, 6, '#ffb3c8'],
              ]
            : [
                [11, 12, '#ffb3c8'],
                [18, 11, '#fffaf6'],
                [25, 12, '#ffb3c8'],
              ]
          ).map(([x, y, c], i) => (
            <g key={i}>
              <rect x={x as number} y={y as number} width="5" height="4" fill={c as string} />
              <rect x={x as number} y={(y as number) + 3} width="5" height="1" fill="#e9a3b8" opacity="0.7" />
            </g>
          ))}
        </g>
      )}

      {/* 붓는 물줄기 */}
      {pour && animate && (
        <rect
          key={pour.n}
          x="20"
          y="-6"
          width="4"
          height={surfaceY + 6}
          fill={INGREDIENT_MAP[pour.id].color}
          stroke="#2a1a22"
          strokeWidth="0.5"
          className="anim-pour"
        />
      )}

      {/* 김 */}
      {steam &&
        animate &&
        [0, 1, 2].map((i) => (
          <rect
            key={i}
            x={14 + i * 7}
            y="2"
            width="3"
            height="4"
            rx="1.5"
            fill="#ffffff"
            opacity="0"
            className="anim-puff"
            style={{ animationDelay: `${i * 0.7}s` }}
            shapeRendering="geometricPrecision"
          />
        ))}

      {/* 완성 반짝임 */}
      {done &&
        [
          [2, 8],
          [42, 4],
          [44, 48],
          [0, 40],
        ].map(([x, y], i) => (
          <g key={i} className={animate ? 'anim-twinkle' : ''} style={{ animationDelay: `${i * 0.3}s` }}>
            <rect x={x + 1} y={y} width="1" height="3" fill="#ffd47a" />
            <rect x={x} y={y + 1} width="3" height="1" fill="#ffd47a" />
          </g>
        ))}
    </svg>
  )
}
