import type { SceneKind } from '../../types'
import { WindowView } from './WindowView'

// 학교 안 비밀 카페 배경 (논리 좌표 320×180, SVG 픽셀 + CSS 애니메이션)
// 뒤에서 앞으로: 벽·창틀·메뉴판·선반·전구 줄 → 창밖(Canvas) → 조명 빛 → (손님) → 카운터·에스프레소 머신
// 모든 위치는 퍼센트로 계산해 화면 크기와 상관없이 같은 비율로 보인다.

const pct = (v: number, total: number) => `${(v / total) * 100}%`

const MENU = [
  { name: '초코라떼', price: '●●' },
  { name: '딸기에이드', price: '●●●' },
  { name: '녹차라떼', price: '●●' },
  { name: '카라멜소다', price: '●●●' },
]

// 색이 조금씩 다른 벽돌 몇 장 (고정 위치라 매번 같게 보인다)
const BRICK_TINTS: [number, number, string][] = [
  [0, 4, '#7a3f5c'],
  [136, 10, '#5a3a6e'],
  [200, 4, '#7a3f5c'],
  [8, 34, '#5a3a6e'],
  [160, 28, '#7a3f5c'],
  [296, 22, '#5a3a6e'],
  [272, 88, '#7a3f5c'],
  [184, 52, '#5a3a6e'],
  [136, 76, '#7a3f5c'],
  [200, 88, '#5a3a6e'],
  [0, 70, '#7a3f5c'],
  [304, 58, '#7a3f5c'],
]

const BULB_COLORS = ['#ffd47a', '#ff9bc8', '#8fe3d8', '#ffd47a', '#c9a3ff']

/** 벽, 창틀, 네온 간판, 메뉴판, 선반, 전구 줄, 펜던트 조명 */
function Backdrop({ animate }: { animate: boolean }) {
  const bulbs = Array.from({ length: 21 }, (_, i) => {
    const x = 6 + i * 15
    const y = 6 + Math.round(3 * Math.sin((i / 20) * Math.PI * 4) ** 2)
    return { x, y, color: BULB_COLORS[i % BULB_COLORS.length], delay: (i % 5) * 0.6 }
  })
  return (
    <svg viewBox="0 0 320 180" className="pixelated absolute inset-0 h-full w-full" shapeRendering="crispEdges" aria-hidden>
      <defs>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#241f3d" />
          <stop offset="100%" stopColor="#3b2339" />
        </linearGradient>
        {/* 벽돌 무늬: 16×12 한 칸에 두 줄, 아랫줄은 반 칸 어긋남 */}
        <pattern id="brick" width="16" height="12" patternUnits="userSpaceOnUse" y="4">
          <rect width="16" height="12" fill="#3a2440" opacity="0.32" />
          <rect y="5" width="16" height="1" fill="#16101f" opacity="0.55" />
          <rect y="11" width="16" height="1" fill="#16101f" opacity="0.55" />
          <rect x="15" width="1" height="5" fill="#16101f" opacity="0.55" />
          <rect x="7" y="6" width="1" height="5" fill="#16101f" opacity="0.55" />
          <rect x="1" y="0" width="6" height="1" fill="#6a4466" opacity="0.35" />
          <rect x="9" y="6" width="5" height="1" fill="#6a4466" opacity="0.35" />
        </pattern>
      </defs>
      {/* 벽: 위는 남색, 아래로 갈수록 보랏빛 + 자두색 벽돌 */}
      <rect width="320" height="180" fill="url(#wall)" />
      <rect y="4" width="320" height="92" fill="url(#brick)" />
      {BRICK_TINTS.map(([x, y, c]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="13" height="5" fill={c} opacity="0.35" />
      ))}

      {/* 천장 들보 */}
      <rect width="320" height="4" fill="#1a1016" />
      {/* 벽 아래 나무 판자(징두리) */}
      <rect y="96" width="320" height="42" fill="#3e2418" />
      <rect y="95" width="320" height="2" fill="#6b3f2a" />
      {Array.from({ length: 27 }, (_, i) => (
        <rect key={i} x={i * 12} y="97" width="1" height="41" fill="#2c1810" />
      ))}

      {/* 창틀 (창밖은 Canvas) */}
      <rect x="20" y="18" width="108" height="78" fill="#5a3524" />
      <rect x="22" y="20" width="104" height="74" fill="#3e2418" />
      <rect x="16" y="14" width="116" height="5" fill="#5b3a6b" />
      {Array.from({ length: 15 }, (_, i) => (
        <rect key={i} x={16 + i * 8} y="19" width="6" height="3" fill="#7a4f8c" />
      ))}
      <rect x="16" y="96" width="116" height="4" fill="#6b3f2a" />
      {/* 창턱 화분 */}
      <rect x="100" y="88" width="10" height="8" fill="#b5653f" />
      <rect x="99" y="86" width="12" height="2" fill="#c77a4e" />
      <rect x="102" y="78" width="3" height="8" fill="#4f8f4a" />
      <rect x="105" y="80" width="4" height="6" fill="#5ea84a" />
      <rect x="99" y="81" width="3" height="4" fill="#5ea84a" />


      {/* 칠판 메뉴판 (손님 오른쪽 벽) */}
      <rect x="212" y="26" width="58" height="60" fill="#6b3f2a" />
      <rect x="215" y="29" width="52" height="54" fill="#22382f" />
      <rect x="215" y="29" width="52" height="2" fill="#2b463b" />
      <text x="241" y="38.5" textAnchor="middle" fontSize="5.6" fontFamily="DungGeunMo, sans-serif" fill="#f2e7c9">
        오늘의 메뉴
      </text>
      <rect x="223" y="41" width="36" height="0.6" fill="#cfd8c4" opacity="0.6" />
      {MENU.map((m, i) => (
        <g key={m.name}>
          <text x="219.5" y={49 + i * 8} fontSize="4.4" fontFamily="DungGeunMo, sans-serif" fill="#e3ead8">
            {m.name}
          </text>
          <text x="264" y={49 + i * 8} textAnchor="end" fontSize="3.6" fontFamily="DungGeunMo, sans-serif" fill="#f2c14e">
            {m.price}
          </text>
        </g>
      ))}
      {/* 분필 그림: 작은 컵과 하트 */}
      <rect x="256" y="74" width="5" height="4" fill="none" stroke="#e3ead8" strokeWidth="0.6" />
      <rect x="261" y="75" width="1.5" height="2" fill="none" stroke="#e3ead8" strokeWidth="0.5" />
      <rect x="219" y="75" width="2" height="1" fill="#e58aa0" />
      <rect x="222" y="75" width="2" height="1" fill="#e58aa0" />
      <rect x="219" y="76" width="5" height="1" fill="#e58aa0" />
      <rect x="220" y="77" width="3" height="1" fill="#e58aa0" />
      <rect x="221" y="78" width="1" height="1" fill="#e58aa0" />
      <rect x="214" y="85" width="56" height="2" fill="#8a5634" />
      <rect x="224" y="84" width="4" height="1" fill="#f6efe0" />

      {/* 손님 뒤쪽 벽: 둥근 시계 (손님이 없을 때 보인다) */}
      <rect x="160" y="40" width="16" height="16" rx="8" fill="#f6efe0" stroke="#6b3f2a" strokeWidth="2" shapeRendering="geometricPrecision" />
      <rect x="167.5" y="43" width="1" height="6" fill="#2a1a22" />
      <rect x="168" y="48" width="4" height="1" fill="#2a1a22" />

      {/* 선반 (오른쪽 끝) */}
      {[44, 76].map((y) => (
        <g key={y}>
          <rect x="274" y={y} width="42" height="3" fill="#6b3f2a" />
          <rect x="276" y={y + 3} width="2" height="4" fill="#3e2418" />
          <rect x="312" y={y + 3} width="2" height="4" fill="#3e2418" />
        </g>
      ))}
      {/* 위 칸: 컵 두 개, 원두 병, 꿀단지 */}
      {[277, 287].map((x, i) => (
        <g key={x}>
          <rect x={x} y="36" width="7" height="8" fill={['#f2e7c9', '#d9707a'][i]} />
          <rect x={x + 7} y="38" width="2" height="3" fill={['#f2e7c9', '#d9707a'][i]} />
        </g>
      ))}
      <rect x="298" y="28" width="10" height="16" fill="#c9e3e8" />
      <rect x="298" y="34" width="10" height="10" fill="#6b3a22" />
      <rect x="299" y="26" width="8" height="3" fill="#8a5634" />
      <rect x="309" y="37" width="6" height="7" fill="#f2c14e" />
      <rect x="309" y="35" width="6" height="2" fill="#a86418" />
      {/* 아래 칸: 책, 화분, 학교 시간표 */}
      {[277, 282, 287].map((x, i) => (
        <rect key={x} x={x} y={64 + (i % 2)} width="5" height={12 - (i % 2)} fill={['#d9455f', '#4d8fd1', '#f2c14e'][i]} />
      ))}
      <rect x="294" y="64" width="10" height="12" fill="#4f8f4a" />
      <rect x="297" y="60" width="4" height="4" fill="#5ea84a" />
      <rect x="295" y="70" width="8" height="6" fill="#b5653f" />
      <rect x="306" y="62" width="9" height="14" fill="#f6efe0" />
      {[0, 1, 2].map((r) => (
        <g key={r}>
          {[0, 1].map((c) => (
            <rect key={c} x={307 + c * 4} y={64 + r * 4} width="3" height="3" fill={['#ffd1d8', '#cde6ff', '#d9f2c9'][(r + c) % 3]} />
          ))}
        </g>
      ))}

      {/* 전구 줄 */}
      <polyline
        points={bulbs.map((b) => `${b.x},${b.y - 1}`).join(' ')}
        fill="none"
        stroke="#120c10"
        strokeWidth="0.6"
        shapeRendering="geometricPrecision"
      />
      {bulbs.map((b, i) => (
        <rect
          key={i}
          x={b.x - 1}
          y={b.y}
          width="2"
          height="3"
          fill={b.color}
          className={animate ? 'anim-twinkle' : ''}
          style={{ animationDelay: `${b.delay}s` }}
        />
      ))}

      {/* 펜던트 조명 */}
      {[96, 236].map((x) => (
        <g key={x}>
          <rect x={x} y="0" width="1" height="16" fill="#120c10" />
          <polygon points={`${x - 7},24 ${x + 8},24 ${x + 4},16 ${x - 3},16`} fill="#d98b2b" />
          <rect x={x - 7} y="24" width="16" height="1" fill="#a86418" />
          <rect x={x - 1} y="25" width="3" height="2" fill="#fff3c4" />
        </g>
      ))}
    </svg>
  )
}

/** 따뜻한 조명 번짐 + 가장자리 남색 그늘 */
export function CafeLighting({ animate }: { animate: boolean }) {
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <radialGradient id="glow">
          <stop offset="0%" stopColor="#ffd47a" stopOpacity="0.55" />
          <stop offset="45%" stopColor="#ffb347" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#ffb347" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="vignette" cx="50%" cy="45%" r="75%">
          <stop offset="60%" stopColor="#120d24" stopOpacity="0" />
          <stop offset="100%" stopColor="#120d24" stopOpacity="0.55" />
        </radialGradient>
      </defs>
      <g className={animate ? 'anim-flicker' : ''}>
        <circle cx="96" cy="30" r="70" fill="url(#glow)" />
        <circle cx="236" cy="30" r="70" fill="url(#glow)" />
      </g>
      <rect width="320" height="180" fill="url(#vignette)" />
    </svg>
  )
}

/** 에스프레소 머신 (카운터 왼쪽). 증기와 커피 방울이 움직인다 */
function EspressoMachine({ animate }: { animate: boolean }) {
  return (
    <g>
      {/* 몸체 */}
      <rect x="10" y="94" width="46" height="30" fill="#9aa6b2" />
      <rect x="10" y="94" width="46" height="3" fill="#c9d3dc" />
      <rect x="12" y="98" width="42" height="1" fill="#7d8996" />
      {/* 위쪽 컵 데우개 위의 작은 잔 */}
      <rect x="14" y="90" width="6" height="4" fill="#f6efe0" />
      <rect x="22" y="90" width="6" height="4" fill="#d9707a" />
      <rect x="30" y="91" width="6" height="3" fill="#f6efe0" />
      {/* 압력계 */}
      <rect x="40" y="99" width="9" height="9" fill="#2a1a22" />
      <rect x="41" y="100" width="7" height="7" fill="#f6efe0" />
      <rect x="44" y="101" width="1" height="3" fill="#d9455f" />
      <rect x="44" y="103" width="2" height="1" fill="#d9455f" />
      {/* 추출구(그룹 헤드)와 손잡이 */}
      <rect x="18" y="104" width="14" height="4" fill="#5a6470" />
      <rect x="21" y="108" width="8" height="3" fill="#3a434d" />
      <rect x="29" y="109" width="12" height="2" fill="#2a1a22" />
      {/* 받침 위의 잔 */}
      <rect x="20" y="116" width="10" height="7" fill="#f6efe0" />
      <rect x="30" y="118" width="2" height="3" fill="#f6efe0" />
      <rect x="21" y="117" width="8" height="2" fill="#6b3a22" />
      {/* 떨어지는 커피 방울 */}
      <rect x="24.5" y="111" width="1" height="4" fill="#6b3a22" className={animate ? 'anim-drip' : ''} />
      {/* 물받이 */}
      <rect x="14" y="122" width="34" height="2" fill="#5a6470" />
      {/* 스팀 봉 */}
      <rect x="51" y="104" width="2" height="12" fill="#c9d3dc" />
      <rect x="50" y="115" width="4" height="2" fill="#9aa6b2" />
      {/* 불빛 */}
      <rect x="14" y="100" width="3" height="3" fill="#5ea84a" />
      <rect x="14" y="104" width="3" height="3" fill="#f2c14e" className={animate ? 'anim-twinkle' : ''} />
      {/* 증기 */}
      {animate &&
        [0, 1, 2].map((i) => (
          <rect
            key={i}
            x={50 + (i % 2)}
            y="110"
            width="4"
            height="4"
            rx="2"
            fill="#ffffff"
            opacity="0"
            className="anim-puff"
            style={{ animationDelay: `${i * 0.9}s` }}
            shapeRendering="geometricPrecision"
          />
        ))}
      {animate &&
        [0, 1].map((i) => (
          <rect
            key={`c${i}`}
            x={23 + i * 3}
            y="112"
            width="2"
            height="3"
            rx="1"
            fill="#ffffff"
            opacity="0"
            className="anim-puff"
            style={{ animationDelay: `${0.4 + i * 1.1}s` }}
            shapeRendering="geometricPrecision"
          />
        ))}
    </g>
  )
}

// 상판 나뭇결 (x, y, 길이)
const GRAIN: [number, number, number][] = [
  [4, 141, 40],
  [70, 143, 52],
  [150, 140, 30],
  [214, 144, 46],
  [276, 141, 34],
  [20, 148, 30],
  [96, 151, 44],
  [178, 149, 28],
  [240, 152, 50],
  [40, 154, 36],
  [130, 155, 30],
]

/** 앞쪽 카운터: 손님이 팔을 올리는 깊은 나무 상판(y 138~158), 앞판, 에스프레소 머신, 종 */
export function CafeCounter({ animate }: { animate: boolean }) {
  const planks = Array.from({ length: 14 }, (_, i) => i * 24)
  return (
    <svg viewBox="0 0 320 180" className="pixelated pointer-events-none absolute inset-0 h-full w-full" shapeRendering="crispEdges" aria-hidden>
      <defs>
        <linearGradient id="countertop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5e3622" />
          <stop offset="100%" stopColor="#9a5f3a" />
        </linearGradient>
        <radialGradient id="counterlamp" cx="0.5" cy="0" r="0.6">
          <stop offset="0%" stopColor="#ffd9a0" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#ffd9a0" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* 상판 윗면 (뒤쪽은 어둡고 앞쪽으로 밝아짐) */}
      <rect x="0" y="138" width="320" height="20" fill="url(#countertop)" />
      <rect x="0" y="138" width="320" height="1" fill="#2a160e" />
      {GRAIN.map(([x, y, w]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height="1" fill="#4a2a1a" opacity="0.45" />
      ))}
      <rect x="0" y="138" width="320" height="20" fill="url(#counterlamp)" />
      {/* 앞 모서리: 빛 받는 윗변 + 두꺼운 테두리 */}
      <rect x="0" y="157" width="320" height="2" fill="#c8875a" />
      <rect x="0" y="159" width="320" height="3" fill="#7a4a30" />
      <rect x="0" y="162" width="320" height="1" fill="#3a2016" />
      {/* 앞판 */}
      <rect x="0" y="163" width="320" height="17" fill="#5e3624" />
      {planks.map((x) => (
        <rect key={x} x={x} y="163" width="1" height="17" fill="#40241a" />
      ))}
      <g transform="translate(0 24)">
        <EspressoMachine animate={animate} />
        {/* 설탕 단지 */}
        <rect x="62" y="116" width="8" height="8" fill="#f6efe0" />
        <rect x="61" y="114" width="10" height="2" fill="#d9707a" />
        <rect x="62" y="123" width="8" height="1" fill="#c9bfae" />
        {/* 계산대 종 */}
        <rect x="286" y="118" width="10" height="6" fill="#f2c14e" />
        <rect x="288" y="118" width="2" height="4" fill="#ffe29a" />
        <rect x="290" y="115" width="2" height="3" fill="#f2c14e" />
        <rect x="284" y="123" width="14" height="1" fill="#a86418" />
      </g>
      {/* 기계·소품 그림자 */}
      <rect x="12" y="148" width="44" height="2" fill="#2a160e" opacity="0.5" />
      <rect x="60" y="148" width="12" height="1" fill="#2a160e" opacity="0.5" />
      <rect x="283" y="148" width="16" height="1" fill="#2a160e" opacity="0.5" />
    </svg>
  )
}

/** 창문 안쪽에 걸린 네온 간판. 창밖 풍경(HTML 레이어) 위에 그려야 해서 따로 둔다. */
function NeonSign({ animate }: { animate: boolean }) {
  return (
    <svg viewBox="0 0 320 180" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <filter id="neon" x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* 네온 간판 (창문 안쪽 위에 걸려 손님 머리에 가리지 않는다) */}
      <g filter="url(#neon)">
        <rect x="46" y="25" width="56" height="12" rx="2" fill="#1a1024" fillOpacity="0.55" stroke="#c98bff" strokeWidth="0.8" shapeRendering="geometricPrecision" />
        <text
          x="74"
          y="33.6"
          textAnchor="middle"
          fontSize="6.4"
          fontFamily="DungGeunMo, sans-serif"
          fill="#ffc2f0"
          className={animate ? 'anim-neon' : ''}
          shapeRendering="geometricPrecision"
        >
          SECRET BREW
        </text>
      </g>
    </svg>
  )
}

interface Props {
  scene: SceneKind
  animate: boolean
}

/** 카페 배경 전체(손님 뒤쪽 레이어): 벽 → 창밖 풍경 → 조명 */
export function CafeBackground({ scene, animate }: Props) {
  return (
    <>
      <Backdrop animate={animate} />
      <div className="absolute" style={{ left: pct(22, 320), top: pct(20, 180), width: pct(104, 320), height: pct(74, 180) }}>
        <WindowView scene={scene} animate={animate} className="h-full w-full" />
        {/* 창살 */}
        <div className="absolute inset-y-0 left-1/2 w-[3%] -translate-x-1/2 bg-[#5a3524]" />
        <div className="absolute inset-x-0 top-1/2 h-[4%] -translate-y-1/2 bg-[#5a3524]" />
      </div>
      <NeonSign animate={animate} />
      <CafeLighting animate={animate} />
    </>
  )
}
