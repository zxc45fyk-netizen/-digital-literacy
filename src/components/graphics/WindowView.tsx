import { useEffect, useRef } from 'react'
import type { SceneKind } from '../../types'

// 창밖 풍경 Canvas: 낮 / 노을 / 비 / 밤. 논리 해상도 100×70을 정수배로 확대한다.
const W = 100
const H = 70

const SKIES: Record<SceneKind, string[]> = {
  day: ['#7ec8f2', '#94d3f4', '#a9dcf5', '#c3e7f7', '#dcf1f8'],
  sunset: ['#2d1b4e', '#5b2a62', '#9a3f67', '#d9636a', '#f29b6b', '#f8c27a'],
  rain: ['#3c4660', '#46516d', '#525e7a', '#5f6b86', '#6c7891'],
  night: ['#0d0f2b', '#141640', '#1c1d52', '#262563', '#312c70'],
}

interface Drop {
  x: number
  y: number
  speed: number
}

function draw(ctx: CanvasRenderingContext2D, scene: SceneKind, t: number, drops: Drop[]) {
  const sky = SKIES[scene]
  const band = Math.ceil(H / sky.length)
  sky.forEach((c, i) => {
    ctx.fillStyle = c
    ctx.fillRect(0, i * band, W, band)
    // 띠 경계 디더링
    if (i > 0) {
      ctx.fillStyle = sky[i - 1]
      for (let x = (i % 2); x < W; x += 2) ctx.fillRect(x, i * band, 1, 1)
    }
  })

  // 해/달/별
  if (scene === 'day') {
    ctx.fillStyle = '#fff3b0'
    ctx.fillRect(76, 8, 8, 8)
    ctx.fillRect(75, 9, 10, 6)
    ctx.fillRect(77, 7, 6, 10)
  } else if (scene === 'sunset') {
    // 산 너머로 지는 반원 해
    for (let dy = 0; dy <= 7; dy++) {
      const hw = Math.round(Math.sqrt(64 - dy * dy))
      ctx.fillStyle = dy > 5 ? '#ffe9a8' : '#ffc46b'
      ctx.fillRect(62 - hw, 42 - dy, hw * 2 + 1, 1)
    }
  } else if (scene === 'night') {
    ctx.fillStyle = '#fff6d6'
    ctx.fillRect(78, 8, 7, 7)
    ctx.fillStyle = SKIES.night[0]
    ctx.fillRect(81, 7, 5, 6)
    const stars = [[10, 6], [24, 14], [40, 5], [55, 12], [68, 20], [90, 26], [33, 22], [5, 24]]
    stars.forEach(([sx, sy], i) => {
      ctx.fillStyle = Math.floor(t / 600 + i) % 3 === 0 ? '#ffffff' : '#9aa2e0'
      ctx.fillRect(sx, sy, 1, 1)
    })
  }

  // 구름 (천천히 이동)
  if (scene !== 'night') {
    const cloud = scene === 'rain' ? '#7b86a0' : scene === 'sunset' ? '#f2a6a0' : '#ffffff'
    ctx.fillStyle = cloud
    const offs = [
      [(t / 260) % (W + 30) - 30, 10],
      [(t / 400 + 50) % (W + 30) - 30, 22],
    ]
    for (const [fx, cy] of offs) {
      const cx = Math.round(fx)
      ctx.fillRect(cx, cy, 18, 3)
      ctx.fillRect(cx + 3, cy - 2, 9, 2)
      ctx.fillRect(cx + 6, cy - 3, 4, 1)
    }
    if (scene === 'rain') {
      ctx.fillStyle = '#6a7590'
      ctx.fillRect(0, 0, W, 6)
    }
  }

  // 먼 산과 나무
  ctx.fillStyle = scene === 'night' ? '#1b1f3f' : scene === 'sunset' ? '#5a2d55' : scene === 'rain' ? '#3d4a5a' : '#7fb08a'
  for (let x = 0; x < W; x++) {
    const h = 6 + Math.round(3 * Math.sin(x / 9) + 2 * Math.sin(x / 4))
    ctx.fillRect(x, 48 - h, 1, h)
  }

  // 학교 건물
  const wall = scene === 'night' ? '#2a2b4a' : scene === 'sunset' ? '#7a4a5e' : scene === 'rain' ? '#59637a' : '#e8d9c0'
  const roof = scene === 'night' ? '#1c1c36' : scene === 'sunset' ? '#4e2a44' : scene === 'rain' ? '#3e475c' : '#b25d4a'
  ctx.fillStyle = roof
  ctx.fillRect(18, 30, 52, 3)
  ctx.fillStyle = wall
  ctx.fillRect(20, 33, 48, 22)
  ctx.fillRect(38, 24, 12, 9)
  ctx.fillStyle = roof
  ctx.fillRect(37, 23, 14, 2)
  // 시계
  ctx.fillStyle = '#f6efe0'
  ctx.fillRect(42, 26, 4, 4)
  ctx.fillStyle = '#333'
  ctx.fillRect(44, 27, 1, 2)
  // 창문
  const lit = scene === 'night' || scene === 'sunset'
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 8; col++) {
      const on = lit && (row * 8 + col) % 3 !== 1
      ctx.fillStyle = on ? '#ffd47a' : scene === 'day' ? '#8cc6e8' : '#3c4766'
      ctx.fillRect(22 + col * 6, 35 + row * 6, 4, 3)
    }
  }

  // 땅과 나무
  ctx.fillStyle = scene === 'night' ? '#151a2e' : scene === 'sunset' ? '#3e2a3e' : scene === 'rain' ? '#2f3b46' : '#6aa35b'
  ctx.fillRect(0, 55, W, H - 55)
  const tree = scene === 'night' ? '#1f2c33' : scene === 'sunset' ? '#3b3a4a' : scene === 'rain' ? '#33503f' : '#4f8f4a'
  for (const tx of [6, 78, 90]) {
    ctx.fillStyle = tree
    ctx.fillRect(tx - 4, 44, 9, 8)
    ctx.fillRect(tx - 3, 41, 7, 3)
    ctx.fillStyle = '#5a3a2a'
    ctx.fillRect(tx, 52, 2, 4)
  }
  // 길
  ctx.fillStyle = scene === 'night' ? '#2a2c44' : '#8d8d96'
  ctx.fillRect(0, 60, W, 4)
  ctx.fillStyle = '#d9d2b4'
  for (let x = (Math.floor(t / 120) % 8) - 8; x < W; x += 8) ctx.fillRect(x, 62, 4, 1)

  // 비
  if (scene === 'rain') {
    ctx.fillStyle = 'rgba(200,220,255,0.75)'
    for (const d of drops) {
      ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 3)
    }
    // 유리창 물방울
    ctx.fillStyle = 'rgba(220,235,255,0.6)'
    for (const [wx, wy] of [[12, 18], [30, 40], [52, 14], [70, 50], [88, 33], [44, 58]]) {
      ctx.fillRect(wx, wy, 2, 2)
      ctx.fillRect(wx, wy + 2, 1, 2)
    }
  }
}

interface Props {
  scene: SceneKind
  animate: boolean
  className?: string
}

export function WindowView({ scene, animate, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.imageSmoothingEnabled = false
    const drops: Drop[] = Array.from({ length: 70 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      speed: 1.2 + Math.random() * 1.2,
    }))
    let raf = 0
    let last = 0
    const start = performance.now()
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - last < 60) return // 약 16fps로 충분
      last = now
      for (const d of drops) {
        d.y += d.speed * 2
        d.x -= d.speed * 0.4
        if (d.y > H) {
          d.y = -3
          d.x = Math.random() * (W + 10)
        }
      }
      draw(ctx, scene, now - start, drops)
    }
    draw(ctx, scene, 0, drops)
    if (animate) raf = requestAnimationFrame(loop)
    const onVis = () => {
      if (document.hidden) cancelAnimationFrame(raf)
      else if (animate) raf = requestAnimationFrame(loop)
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [scene, animate])

  return <canvas ref={ref} width={W} height={H} className={`pixelated ${className ?? ''}`} aria-hidden />
}
