import type { ReactNode } from 'react'
import type { Customer, Expression, SceneKind } from '../../types'
import { CafeBackground, CafeCounter } from './CafeBackground'
import { CustomerSprite } from './CustomerSprite'
import type { Pose } from './character/portrait'

// 카페 장면: 배경(CafeBackground) → 카운터(CafeCounter) → 손님(CustomerSprite) → 겹쳐 놓을 UI(children)
// 손님은 몸통이 상판 뒤쪽 모서리(y 138)에서 잘리고, 팔뚝은 상판 위에 올라온다.
// 논리 좌표 320×180 기준, 손님 초상화 128×160도 같은 픽셀 크기로 놓는다. 모든 배치는 퍼센트로 계산한다.

const pct = (v: number, total: number) => `${(v / total) * 100}%`

interface Props {
  scene: SceneKind
  customer?: Customer | null
  expression?: Expression
  customerState?: 'enter' | 'stay' | 'leave' | 'hidden'
  /** 손님이 말하는 중 (입·고개 움직임) */
  talking?: boolean
  pose?: Pose
  animate: boolean
  children?: ReactNode
  /** 장면 밖 UI에 남겨 둘 높이. 숫자는 px, 글자는 CSS 길이(예: 'var(--game-reserve)'). 장면이 화면을 넘지 않도록 너비를 제한한다 */
  reserve?: number | string
}

export function CafeScene({
  scene,
  customer,
  expression = 'neutral',
  customerState = 'stay',
  talking = false,
  pose = 'rest',
  animate,
  children,
  reserve = 380,
}: Props) {
  return (
    <div
      className="relative mx-auto aspect-[16/9] w-full overflow-hidden rounded-md border-4 border-[#1d1218] bg-cafe-night shadow-[0_8px_0_#120c10]"
      style={{ maxWidth: `max(320px, calc((100dvh - ${typeof reserve === 'number' ? `${reserve}px` : reserve}) * 16 / 9))` }}
    >
      <CafeBackground scene={scene} animate={animate} />
      <CafeCounter animate={animate} />
      {customer && customerState !== 'hidden' && (
        <div
          key={customer.id}
          className={`absolute ${customerState === 'enter' ? 'anim-enter' : customerState === 'leave' ? 'anim-leave' : ''}`}
          style={{ left: pct(96, 320), top: pct(4, 180), width: pct(128, 320), height: pct(160, 180) }}
        >
          <CustomerSprite
            customer={customer}
            expression={expression}
            talking={talking && customerState !== 'leave'}
            pose={pose}
            animate={animate}
            className="h-full w-full"
          />
        </div>
      )}
      {children}
    </div>
  )
}
