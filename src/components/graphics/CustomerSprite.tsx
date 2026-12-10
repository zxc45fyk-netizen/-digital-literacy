import { useCallback, useEffect, useState } from 'react'
import type { Customer, Expression } from '../../types'
import { PORTRAIT_H, PORTRAIT_W, buildPortrait, frameKey } from './character/portrait'
import type { Pose, PortraitFrame } from './character/portrait'

interface Props {
  customer: Customer
  expression: Expression
  /** 말하는 중 (대사가 타이핑되거나 읽어주기가 읽는 동안): 입이 움직이고 고개를 살짝 까딱인다 */
  talking?: boolean
  /** 팔 자세: 상판에 팔 올리기 · 턱 괴기 · 손 흔들기 */
  pose?: Pose
  animate?: boolean
  className?: string
}

/** 표정이 바뀔 때 머리 옆에 잠깐 뜨는 감정 말풍선 */
const EMOTES: Partial<Record<Expression, { icon: string; label: string; color: string }>> = {
  happy: { icon: '♪', label: '기뻐요', color: '#ffd47a' },
  surprised: { icon: '!', label: '깜짝 놀랐어요', color: '#ffffff' },
  worried: { icon: '…', label: '걱정돼요', color: '#c9e3ff' },
}

// 그린 프레임은 다시 그리지 않도록 보관 (손님 id + 프레임 상태)
const cache = new Map<string, ImageData>()
function frameImage(customer: Customer, f: PortraitFrame): ImageData {
  const key = `${customer.id}|${frameKey(f)}`
  let img = cache.get(key)
  if (!img) {
    if (cache.size > 600) cache.clear()
    img = new ImageData(buildPortrait(customer.look, f), PORTRAIT_W, PORTRAIT_H)
    cache.set(key, img)
  }
  return img
}

/**
 * 화면에 그릴 canvas 배율. 장면은 화면 크기에 맞춰 정수배가 아닌 비율(예: 2.7배)로 커지므로
 * 128×160을 그대로 늘리면(pixelated) 픽셀이 2칸·3칸으로 들쭉날쭉해 얼굴선이 깨져 보인다.
 * 그래서 canvas 안에서 먼저 6배로 또렷하게 키우고(최근접 이웃), 화면에는 부드럽게 줄여 보여 준다.
 */
const UPSCALE = 6
let scratch: HTMLCanvasElement | null = null
function drawUpscaled(canvas: HTMLCanvasElement, img: ImageData) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  if (!scratch) {
    scratch = document.createElement('canvas')
    scratch.width = PORTRAIT_W
    scratch.height = PORTRAIT_H
  }
  const sctx = scratch.getContext('2d')
  if (!sctx) {
    ctx.putImageData(img, 0, 0)
    return
  }
  sctx.putImageData(img, 0, 0)
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(scratch, 0, 0, canvas.width, canvas.height)
}

/**
 * 학생 손님 픽셀 초상화 (128×160, 장면과 같은 픽셀 크기).
 * 대기: 숨쉬기(어깨 1px), 눈 깜빡임. 말할 때: 입 열고 닫기 + 고개 까딱. 표정이 바뀌면 들썩이며 감정 말풍선.
 */
export function CustomerSprite({ customer, expression, talking = false, pose = 'rest', animate = true, className }: Props) {
  const [blink, setBlink] = useState(false)
  const [breath, setBreath] = useState(0)
  const [mouth, setMouth] = useState({ open: false, dy: 0 })
  const [prevExpr, setPrevExpr] = useState(expression)
  const [emote, setEmote] = useState<{ expr: Expression; n: number } | null>(null)

  // 표정 전환 감지 (렌더 중 이전 값과 비교)
  if (prevExpr !== expression) {
    setPrevExpr(expression)
    setEmote(EMOTES[expression] ? { expr: expression, n: (emote?.n ?? 0) + 1 } : null)
  }

  useEffect(() => {
    if (!emote) return
    const t = window.setTimeout(() => setEmote(null), 1600)
    return () => window.clearTimeout(t)
  }, [emote])

  // 눈 깜빡임
  useEffect(() => {
    if (!animate) return
    let timer: number
    let open: number
    const schedule = () => {
      timer = window.setTimeout(() => {
        setBlink(true)
        open = window.setTimeout(() => setBlink(false), 130)
        schedule()
      }, 2400 + Math.random() * 2600)
    }
    schedule()
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(open)
    }
  }, [animate])

  // 숨쉬기: 1.7초마다 어깨가 1px 오르내림
  useEffect(() => {
    if (!animate) return
    const t = window.setInterval(() => setBreath((b) => (b ? 0 : -1)), 1700)
    return () => window.clearInterval(t)
  }, [animate])

  // 말하기: 불규칙한 간격으로 입을 여닫고, 몇 번에 한 번 고개를 까딱
  useEffect(() => {
    if (!animate || !talking) return
    let timer: number
    let n = 0
    const step = () => {
      n++
      setMouth((m) => ({ open: !m.open, dy: n % 6 < 3 ? -1 : 0 }))
      timer = window.setTimeout(step, 90 + Math.random() * 90)
    }
    step()
    return () => {
      window.clearTimeout(timer)
      setMouth({ open: false, dy: 0 })
    }
  }, [animate, talking])

  const eyesShut = blink && expression !== 'happy'
  const mouthOpen = animate && talking && mouth.open
  const headDy = animate && talking ? mouth.dy : 0
  const breathDy = animate ? breath : 0

  const frame: PortraitFrame = { expression, blink: eyesShut, mouthOpen, pose, headDy, breath: breathDy }
  const img = frameImage(customer, frame)

  // 콜백 ref로 그린다: 프레임이 바뀔 때뿐 아니라 canvas가 새로 만들어질 때(감정 말풍선이 뜨고 질 때
  // 들썩임 효과를 다시 시작하려고 감싼 div를 새로 붙인다)도 바로 그려서 손님이 사라지지 않는다.
  const paint = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (canvas) drawUpscaled(canvas, img)
    },
    [img],
  )

  const e = emote ? EMOTES[emote.expr] : undefined
  return (
    <div className={`relative ${className ?? ''}`}>
      <div key={emote?.n ?? 0} className={`h-full w-full ${animate && emote ? 'anim-react' : ''}`}>
        <canvas
          ref={paint}
          width={PORTRAIT_W * UPSCALE}
          height={PORTRAIT_H * UPSCALE}
          role="img"
          aria-label={`${customer.name} 손님`}
          className="block h-full w-full"
        />
      </div>
      {e && (
        <span
          key={`e${emote?.n}`}
          role="img"
          aria-label={e.label}
          className="anim-pop absolute right-[4%] top-[2%] flex h-[13%] min-h-6 w-[20%] min-w-6 items-center justify-center rounded-md border-3 border-cafe-ink text-[clamp(0.9rem,2.2vw,1.6rem)] font-bold leading-none text-cafe-ink shadow-[0_3px_0_#2a1a22]"
          style={{ background: e.color }}
        >
          {e.icon}
        </span>
      )}
    </div>
  )
}
