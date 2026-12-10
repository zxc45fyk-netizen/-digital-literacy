// 학생 손님 픽셀 초상화 (128×160, 장면 픽셀과 1:1 밀도)
// 카운터 뒤에 앉아 팔을 상판에 올린 상반신. 벡터 도형 → 픽셀 마스크 → 색 외곽선 → 얼굴 부품 순서로 그린다.
// 모든 캐릭터는 이 게임을 위해 새로 만든 가상의 학생이다.
//
// 좌표계: 도형은 "설계 단위"(가운데 x 48, 눈높이 y 32, 상판 y 100)로 적고, 두 공간으로 옮겨 그린다.
// - 머리 공간(HS): 얼굴·머리카락·귀. 모든 손님이 같은 크기(큰 얼굴)로, 체형에 맞춰 높이만 달라진다.
// - 몸 공간(BS): 목 아래·몸통·팔. 체형(여/남, 중/고, 마름/보통/넓음)에 따라 어깨 너비와 앉은키가 달라진다.

import type { CustomerLook, Expression } from '../../../types'
import { mix, shade } from '../pixelGrid'
import { H, Layer, W, band, bezier, capsule, clip, ellipse, emptyMask, inter, minus, mirrorPoly, poly, shift, smooth, strokePath, union } from './raster'
import type { Mask, Pt } from './raster'

export { W as PORTRAIT_W, H as PORTRAIT_H }

export type Pose = 'rest' | 'chin' | 'clasp' | 'wave'

export interface PortraitFrame {
  expression: Expression
  blink: boolean
  mouthOpen: boolean
  pose: Pose
  /** 말할 때 고개 까딱 (0 또는 -1) */
  headDy: number
  /** 숨쉬기: 어깨와 머리가 1px 올라감 (0 또는 -1) */
  breath: number
}

/** 상판 뒤쪽 모서리 줄 (장면 y 138과 겹친다). 몸통은 여기서 잘리고, 팔뚝은 상판 위에 놓인다 */
export const TABLE_Y = 134
const CX = 64
const INK = '#170a1e'
/** 얼굴 크기 배율 (설계 단위 → 픽셀) */
const HEAD_SCALE = 1.62
/** 몸 세로 배율 */
const BODY_SY = 1.25

const D = { backHair: 0, neck: 1, torso: 2, hood: 3, ear: 3, head: 4, hair: 7, gear: 8, upperArm: 9, foreArm: 10, handL: 11, handR: 12 }

// ---------- 좌표 공간 ----------

class Space {
  readonly ox: number
  readonly oy: number
  readonly ay: number
  readonly sx: number
  readonly sy: number
  readonly lift: (y: number) => number
  constructor(ox: number, oy: number, ay: number, sx: number, sy: number, lift: (y: number) => number = () => 0) {
    this.ox = ox
    this.oy = oy
    this.ay = ay
    this.sx = sx
    this.sy = sy
    this.lift = lift
  }
  X(x: number): number {
    return this.ox + (x - 48) * this.sx
  }
  Y(y: number): number {
    return this.oy + (y - this.ay) * this.sy + this.lift(y)
  }
  pt(x: number, y: number): Pt {
    return [this.X(x), this.Y(y)]
  }
  pts(list: readonly Pt[]): Pt[] {
    return list.map(([x, y]) => this.pt(x, y))
  }
  r(v: number): number {
    return (v * (this.sx + this.sy)) / 2
  }
  ellipse(cx: number, cy: number, rx: number, ry: number): Mask {
    return ellipse(this.X(cx), this.Y(cy), rx * this.sx, ry * this.sy)
  }
  poly(list: readonly Pt[], smoothing = 0): Mask {
    const p = this.pts(list)
    return poly(smoothing ? smooth(p, smoothing) : p)
  }
  rect(x: number, y: number, w: number, h: number): Mask {
    return this.poly([
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ])
  }
  capsule(ax: number, ay: number, ar: number, bx: number, by: number, br: number): Mask {
    return capsule(this.X(ax), this.Y(ay), this.r(ar), this.X(bx), this.Y(by), this.r(br))
  }
  stroke(list: readonly Pt[], r: number, rEnd = r): Mask {
    return strokePath(this.pts(list), this.r(r), this.r(rEnd))
  }
  /** 설계 y보다 위쪽 줄만 남긴다 */
  above(m: Mask, y: number): Mask {
    return clip(m, 0, 0, W, Math.round(this.Y(y)))
  }
  below(m: Mask, y: number): Mask {
    return clip(m, 0, Math.round(this.Y(y)), W, H)
  }
}

/** 서로 다른 공간의 두 점을 잇는 막대 (팔꿈치는 몸 공간, 손목은 머리 공간일 때) */
const bridge = (a: Pt, ar: number, b: Pt, br: number) => capsule(a[0], a[1], ar, b[0], b[1], br)

interface Figure {
  HS: Space
  BS: Space
  girl: boolean
  /** 목 윗부분 반너비 (머리 공간 단위) */
  neckW: number
}

function figure(look: CustomerLook, f: PortraitFrame): Figure {
  const girl = look.body === 'girl'
  const middle = look.age === 'middle'
  const sx = (girl ? 1.28 : 1.46) + (middle ? -0.06 : 0.04) + (look.build === 'slim' ? -0.07 : look.build === 'broad' ? 0.12 : 0)
  // 앉은키: 중학생·여학생은 조금 낮게
  const sink = (middle ? 7 : 0) + (girl ? 3 : 0)
  const up = sink + f.breath
  const lift = (y: number) => up * (y <= 88 ? 1 : y >= 100 ? 0 : (100 - y) / 12)
  const BS = new Space(CX, TABLE_Y, 100, sx, BODY_SY, lift)
  // 턱이 목 위에 오도록 얼굴 높이를 정한다
  const neckGap = girl ? 5 : 4
  const ey = TABLE_Y + (49 - 100) * BODY_SY - 14 * HEAD_SCALE - neckGap + up + f.headDy
  const HS = new Space(CX, ey, 32, HEAD_SCALE, HEAD_SCALE)
  return { HS, BS, girl, neckW: girl ? 3.5 : 4.5 }
}

// ---------- 색 ----------

interface Palette {
  skin: string
  skinSh: string
  skinSh2: string
  skinHi: string
  lip: string
  lipHi: string
  blush: string
  hair: string
  hairSh: string
  hairSh2: string
  hairHi: string
  hairBack: string
  brow: string
  lash: string
  iris: string
  irisHi: string
  cloth: string
  clothSh: string
  clothSh2: string
  clothHi: string
  accent: string
  accentSh: string
  shirt: string
  shirtSh: string
}

function palette(look: CustomerLook): Palette {
  const { skin, hair, outfitColor: cloth, accent } = look
  const iris = look.eyeColor ?? '#3b2722'
  return {
    skin,
    skinSh: mix(shade(skin, -0.2), '#9a4f78', 0.26),
    skinSh2: mix(shade(skin, -0.34), '#5e2650', 0.32),
    skinHi: mix(skin, '#fff3e2', 0.45),
    lip: mix(shade(skin, -0.45), '#8a2440', 0.5),
    lipHi: mix(skin, '#e07a8c', 0.42),
    blush: mix(skin, '#ff7b8e', 0.4),
    hair,
    hairSh: mix(shade(hair, -0.3), '#160c2c', 0.3),
    hairSh2: mix(shade(hair, -0.5), '#0e0618', 0.45),
    hairHi: mix(shade(hair, 0.14), '#e8b8c8', 0.14),
    hairBack: mix(shade(hair, -0.22), '#160c2c', 0.25),
    brow: mix(shade(hair, -0.25), '#1a0e20', 0.45),
    lash: mix(shade(hair, -0.5), '#120818', 0.65),
    iris,
    irisHi: mix(shade(iris, 0.38), '#ffd9a8', 0.2),
    cloth,
    clothSh: mix(shade(cloth, -0.24), '#2a1840', 0.25),
    clothSh2: mix(shade(cloth, -0.42), '#1a0c2c', 0.38),
    clothHi: mix(shade(cloth, 0.18), '#ffe2b8', 0.14),
    accent,
    accentSh: mix(shade(accent, -0.32), '#2a1840', 0.2),
    shirt: '#eceef3',
    shirtSh: '#b9bad2',
  }
}

// ---------- 머리카락 ----------

interface HairParts {
  front: Mask
  back: Mask
  /** 머리끈·헤어핀처럼 머리 위에 얹는 작은 장식 (accent 색) */
  ties: Mask
  /** 가닥 사이 결 (진한 선) */
  strands: Pt[][]
}

/** 앞머리 가닥: 이마 위 띠(baseY)에서 끝점(tip)까지 내려오는 뾰족한 삼각형 */
function locks(S: Space, tips: readonly (readonly [number, number, number?])[], baseY: number, half = 3.2): Mask {
  const out = emptyMask()
  for (const [tx, ty, lean = 0] of tips) {
    const m = S.poly(
      [
        [tx - half - lean, baseY],
        [tx + half - lean, baseY],
        [tx + 0.6, ty],
        [tx - 0.6, ty],
      ],
      1,
    )
    for (let i = 0; i < out.length; i++) if (m[i]) out[i] = 1
  }
  return out
}

/** 가닥 결: 가닥 끝에서 위로 올라가는 선 */
const strandsOf = (tips: readonly (readonly [number, number, number?])[], baseY: number): Pt[][] =>
  tips.slice(0, -1).map(([tx, ty, lean = 0], i) => {
    const nx = tips[i + 1][0]
    const mx = (tx + nx) / 2
    return [
      [mx - lean * 0.6, baseY + 1],
      [mx + 0.3, Math.min(ty, tips[i + 1][1]) - 1.6],
    ]
  })

function hairParts(look: CustomerLook, fig: Figure): HairParts {
  const { HS, BS } = fig
  const capOf = (rx: number, ry: number, cut: number) => HS.above(HS.ellipse(48, 27, rx, ry), cut)
  const temples = (bottom: number, width = 4.2) =>
    union(
      HS.poly([[34, 20], [34 + width, 21], [38.2, bottom - 4], [36.6, bottom], [34.4, bottom - 2]], 1),
      HS.poly([[62, 20], [62 - width, 21], [57.8, bottom - 4], [59.4, bottom], [61.6, bottom - 2]], 1),
    )
  const none = emptyMask()

  switch (look.hairStyle) {
    case 'short': {
      const tips = [
        [37.5, 27, -1],
        [41.5, 27.5, -1.5],
        [45.5, 26.5, -1.5],
        [49.5, 27, -1.5],
        [53.5, 25.5, -1],
        [57.5, 26, -0.5],
        [60.5, 25],
      ] as const
      const front = union(capOf(14.8, 15.4, 23), temples(32), locks(HS, tips, 18))
      return { front, back: none, ties: none, strands: strandsOf(tips, 18) }
    }
    case 'spiky': {
      const spikes: [number, number][] = [
        [32.5, 17],
        [36, 10.5],
        [42, 7],
        [49, 6],
        [55.5, 8],
        [60.5, 12],
        [64, 19],
      ]
      let front = union(capOf(15.6, 16.2, 23), temples(33, 4.6))
      for (const [sx, sy] of spikes) {
        const ang = Math.atan2(sy - 27, sx - 48)
        const a = 0.22
        const r = 13
        front = union(
          front,
          HS.poly([
            [48 + Math.cos(ang - a) * r, 27 + Math.sin(ang - a) * r],
            [48 + Math.cos(ang + a) * r, 27 + Math.sin(ang + a) * r],
            [sx, sy],
          ]),
        )
      }
      const tips = [
        [37, 29, -1],
        [40.5, 25.5, -1],
        [44, 29.5, -1.5],
        [48, 26, -1.5],
        [52, 29, -1],
        [55.5, 25.5, -1],
        [59, 28],
      ] as const
      front = union(front, locks(HS, tips, 18, 2.8))
      return { front, back: none, ties: none, strands: strandsOf(tips, 18) }
    }
    case 'curtain': {
      // 가운데 가르마, 커튼처럼 양옆으로 흘러내리는 앞머리
      const left = HS.poly([[48.4, 15], [46, 19.5], [41.5, 24], [37.5, 30.5], [35, 27], [36, 18]], 2)
      const right = HS.poly([[47.6, 15], [50, 19.5], [54.5, 24], [58.5, 30.5], [61, 27], [60, 18]], 2)
      const front = union(capOf(15, 15.6, 21), left, right, temples(33, 4.4))
      const strands: Pt[][] = [
        [[46.5, 17], [40, 26]],
        [[44.5, 17], [37.5, 24]],
        [[49.5, 17], [56, 26]],
        [[51.5, 17], [58.5, 24]],
      ]
      return { front, back: none, ties: none, strands }
    }
    case 'bob': {
      const sideL = HS.poly([[34, 19], [40.5, 20], [39.8, 33], [40.6, 42.5], [38.2, 46.2], [33.4, 44], [32.6, 31]], 2)
      const sideR = HS.poly([[62, 19], [55.5, 20], [56.2, 33], [55.4, 42.5], [57.8, 46.2], [62.6, 44], [63.4, 31]], 2)
      const tips = [
        [38.5, 26.5],
        [42.5, 26],
        [46.5, 26.5],
        [50.5, 26],
        [54.5, 26.5],
        [57.8, 25.5],
      ] as const
      const bangs = union(HS.above(HS.ellipse(48, 26, 13.6, 12), 24), locks(HS, tips, 21, 2.6))
      const front = union(capOf(15.2, 15.4, 24), sideL, sideR, bangs)
      const back = HS.poly([[33, 24], [32, 44], [36, 47.5], [60, 47.5], [64, 44], [63, 24]], 2)
      const ties = look.pin ? HS.poly([[54, 21.5], [59.5, 18.5], [60.5, 20], [55, 23]]) : none
      const strands: Pt[][] = [...strandsOf(tips, 21), [[36.5, 30], [37.5, 44]], [[59.5, 30], [58.5, 44]]]
      return { front, back, ties, strands }
    }
    case 'long': {
      const swoop = HS.poly([[51, 13.5], [45, 18], [40, 24.5], [37, 31], [35, 26], [37.5, 16]], 2)
      const right = locks(
        HS,
        [
          [52.5, 24.5, -1],
          [56, 26.5, -0.5],
          [59.4, 25.5],
        ],
        18,
        3,
      )
      // 어깨 앞으로 흘러내리는 옆머리: 위는 머리 공간, 아래는 몸 공간
      const lockL = strokePath([HS.pt(36.6, 22), HS.pt(34.6, 34), BS.pt(33.6, 58), BS.pt(33.8, 68), BS.pt(35, 76)], HS.r(3.6), HS.r(1.6))
      const lockR = strokePath([HS.pt(59.6, 22), HS.pt(61.6, 34), BS.pt(62.4, 58), BS.pt(62.2, 66), BS.pt(61.2, 72)], HS.r(3.4), HS.r(1.4))
      const front = union(capOf(15, 15.6, 23), swoop, right, lockL, lockR)
      const back = poly(smooth([HS.pt(33, 16), HS.pt(29.5, 34), BS.pt(29, 60), BS.pt(30, 90), BS.pt(66, 90), BS.pt(67, 60), HS.pt(66.5, 34), HS.pt(63, 16)], 2))
      const ties = look.pin ? HS.poly([[55, 19.5], [60.5, 17], [61.4, 18.6], [56, 21]]) : none
      const strands: Pt[][] = [
        [[47, 16], [39, 27]],
        [[44, 17], [37, 25]],
        [[54.5, 18], [55.5, 25]],
      ]
      return { front, back, ties, strands }
    }
    case 'ponytail': {
      const tips = [
        [39, 25.5, 1],
        [43, 23.5, 1],
        [53, 23.5, -1],
        [57, 25.5, -1],
      ] as const
      const front = union(
        capOf(14.4, 15, 22),
        locks(HS, tips, 17, 3.4),
        HS.stroke([[37, 20], [36.2, 30], [37, 39], [38.2, 43]], 1.5, 0.8),
        HS.stroke([[59, 20], [59.8, 30], [59, 39], [57.8, 43]], 1.5, 0.8),
      )
      const tail = strokePath([...HS.pts(bezier([58, 19], [70, 26], [67, 46], 6)), BS.pt(64, 62), BS.pt(62.5, 70)], HS.r(4.6), HS.r(1.6))
      const ties = HS.ellipse(60.2, 20.2, 2.6, 2.2)
      const strands: Pt[][] = [
        [[48, 14.5], [48, 21]],
        [[44, 15.5], [41.5, 22]],
        [[52, 15.5], [54.5, 22]],
      ]
      return { front, back: tail, ties, strands }
    }
    case 'bun': {
      const bun = union(HS.ellipse(48, 11.4, 7.4, 5.4), HS.ellipse(46, 10.4, 4, 4))
      const tips = [
        [39.5, 24, 1],
        [44, 22.5, 0.5],
        [52, 22.5, -0.5],
        [56.5, 24, -1],
      ] as const
      const front = union(
        capOf(14.6, 15.2, 22),
        bun,
        locks(HS, tips, 17, 3),
        HS.stroke([[36.8, 21], [36, 32], [37, 40.5]], 1.3, 0.7),
        HS.stroke([[59.2, 21], [60, 32], [59, 40.5]], 1.3, 0.7),
      )
      const ties = inter(HS.rect(40, 15.2, 16, 1.6), HS.ellipse(48, 15.2, 7.2, 2.6))
      const strands: Pt[][] = [
        [[45, 8], [43, 13]],
        [[50, 7.5], [51.5, 13]],
        [[48, 17], [48, 21]],
      ]
      return { front, back: emptyMask(), ties, strands }
    }
  }
}

// ---------- 팔 ----------

interface ArmParts {
  upper: Mask
  fore: Mask
  hand: Mask
  /** 소매 끝 (셔츠 소매·고무단) */
  cuff: Mask
  /** 손가락 사이 선 */
  fingers: Pt[][]
  handDepth: number
}

/** 상판에 팔을 올린 기본 자세 (왼쪽·오른쪽 대칭) */
function restArm(BS: Space, side: -1 | 1): ArmParts {
  const m = (x: number) => 48 + side * (x - 48)
  const fore = BS.capsule(m(22.5), 101, 5.6, m(40), 105.4, 4.2)
  const left = side === -1
  return {
    upper: BS.capsule(m(27.6), 63, 6.6, m(22.8), 97, 5.8),
    fore,
    cuff: inter(fore, BS.capsule(m(38.2), 105.2, 4.6, m(40), 105.4, 4.6)),
    hand: left ? union(BS.ellipse(45, 106, 5.8, 4), BS.ellipse(42.2, 104.4, 3.4, 3)) : union(BS.ellipse(51.2, 104.4, 5.8, 3.9), BS.ellipse(54, 103, 3.4, 3)),
    fingers: left
      ? [
          [BS.pt(45.6, 104), BS.pt(46.2, 106.6)],
          [BS.pt(47.4, 104.4), BS.pt(48, 107)],
        ]
      : [
          [BS.pt(47.6, 103.4), BS.pt(48.2, 106)],
          [BS.pt(49.4, 103.8), BS.pt(50, 106.4)],
        ],
    handDepth: left ? D.handL : D.handR,
  }
}

function arms(pose: Pose, fig: Figure): ArmParts[] {
  const { BS, HS } = fig
  // 손님 자신의 왼팔(보는 사람 기준 오른쪽, side -1로 뒤집음)과 오른팔(보는 사람 기준 왼쪽)
  const left = restArm(BS, -1)
  const right = restArm(BS, 1)
  // 턱 괴기·손 흔들기에서 상판에 남는 오른팔: 혼자 놓인 손처럼 가운데로 덜 뻗는다
  const lone = () => {
    right.fore = BS.capsule(22.5, 101, 5.6, 36, 104.6, 4.4)
    right.cuff = inter(right.fore, BS.capsule(34.2, 104.4, 4.8, 36, 104.6, 4.8))
    right.hand = union(BS.ellipse(40.6, 105.2, 5.4, 3.9), BS.ellipse(43.4, 103.8, 3.2, 2.8))
    right.fingers = [
      [BS.pt(41.4, 103.2), BS.pt(42, 105.8)],
      [BS.pt(43.2, 103.6), BS.pt(43.8, 106.2)],
    ]
  }
  if (pose === 'chin') {
    // 왼쪽 팔꿈치(보는 사람 기준 오른쪽)를 상판에 대고 손등으로 턱을 괸다
    lone()
    const elbow = BS.pt(70, 98)
    const wrist = HS.pt(57.6, 56)
    const fore = bridge(elbow, BS.r(5.4), wrist, HS.r(3.6))
    left.upper = BS.capsule(68.4, 63, 6.6, 70.6, 95, 5.8)
    left.fore = fore
    left.cuff = inter(fore, bridge(wrist, HS.r(4), HS.pt(58.6, 58.2), HS.r(4)))
    left.hand = union(HS.ellipse(55.6, 49.6, 4.2, 4.6), HS.ellipse(57.6, 53.4, 3.4, 3))
    left.fingers = [
      [HS.pt(52.4, 48), HS.pt(54.4, 48.4)],
      [HS.pt(52.4, 50.2), HS.pt(54.4, 50.6)],
    ]
  } else if (pose === 'clasp') {
    // 두 팔꿈치를 상판에 대고 턱 아래에서 손을 맞잡는다
    for (const [arm, side] of [
      [left, -1],
      [right, 1],
    ] as const) {
      const m = (x: number) => 48 + side * (x - 48)
      const elbow = BS.pt(m(25.5), 98)
      const wrist = HS.pt(m(42.4), 57)
      arm.upper = BS.capsule(m(27.6), 63, 6.6, m(25.6), 95, 5.8)
      arm.fore = bridge(elbow, BS.r(5.4), wrist, HS.r(3.8))
      arm.cuff = inter(arm.fore, bridge(wrist, HS.r(4.2), HS.pt(m(41), 59.4), HS.r(4.2)))
    }
    left.hand = union(HS.ellipse(45.2, 52.6, 4.6, 4.4), HS.ellipse(43.6, 55.4, 3.4, 2.8))
    right.hand = union(HS.ellipse(50.8, 52.2, 4.6, 4.4), HS.ellipse(52.4, 55.2, 3.4, 2.8))
    right.fingers = [
      [HS.pt(47.4, 49.4), HS.pt(49.4, 50.8)],
      [HS.pt(47, 51.6), HS.pt(49.2, 53)],
      [HS.pt(47, 53.8), HS.pt(49, 55)],
    ]
    left.fingers = []
  } else if (pose === 'wave') {
    // 왼손(보는 사람 기준 오른쪽)을 들어 흔든다
    lone()
    const ex = 80
    const ey = 80
    const fore = BS.capsule(ex, ey, 5.4, 82, 60, 4)
    left.upper = BS.capsule(68.4, 63, 6.6, ex, ey, 5.6)
    left.fore = fore
    left.cuff = inter(fore, BS.capsule(82, 60, 4.4, 81.6, 63, 4.4))
    const hx = 82.4
    const hy = 52
    left.hand = union(
      BS.ellipse(hx, hy + 2, 4.2, 4.2),
      BS.capsule(hx - 3, hy - 5, 0.95, hx - 3, hy + 1, 0.95),
      BS.capsule(hx - 1, hy - 6.4, 0.95, hx - 1, hy + 1, 0.95),
      BS.capsule(hx + 1, hy - 6, 0.95, hx + 1, hy + 1, 0.95),
      BS.capsule(hx + 3, hy - 4.6, 0.95, hx + 3, hy + 1, 0.95),
      BS.capsule(hx - 4.4, hy + 3.4, 1.3, hx - 6.6, hy - 0.4, 1.1),
    )
    left.fingers = [-2, 0, 2].map((dx) => [BS.pt(hx + dx, hy - 3), BS.pt(hx + dx, hy + 1)])
  }
  return [left, right]
}

// ---------- 얼굴 부품 (외곽선 뒤에 그린다) ----------

type EyeState = 'open' | 'blink' | 'happy' | 'wide'

// 보는 사람 기준 왼쪽 눈 (8×여러 줄). 0번째 열이 눈꼬리(바깥쪽). 오른쪽 눈은 좌우를 뒤집는다.
// 가운데 줄(EYE_ROW)이 눈높이. L 속눈썹, W 흰자, I 눈동자, P 동공, i 눈동자 아래 밝은 부분, H 반짝임, s 눈 밑 그늘, l 옅은 눈꼬리
const EYE_ROW = 2
const EYES: Record<'girl' | 'boy', Record<EyeState, string[]>> = {
  girl: {
    open: ['..LLLLLL.', 'LLLLLLLLL', 'LLWHIPIWl', '..WIIIIW.', '...iiii..', '....ss...'],
    blink: ['.........', '.........', '.........', 'LLLLLLLL.', '.lssssss.', '.........'],
    happy: ['.........', '..LLLLL..', '.LL...LL.', 'L.......l', '.........', '.........'],
    wide: ['...LLLL..', '.LLLLLLLL', 'LWWHIPIWl', '.WWIIIIW.', '.WWiiiiW.', '..WWWW...', '...ss....'],
  },
  boy: {
    open: ['.........', '.LLLLLLL.', 'LLLHIPIW.', '..WIIIIW.', '...iiii..', '....ss...'],
    blink: ['.........', '.........', '.........', '.LLLLLLL.', '..sssss..', '.........'],
    happy: ['.........', '.........', '..LLLLL..', '.LL...LL.', '.........', '.........'],
    wide: ['.........', '.LLLLLLL.', '.LWHIPIWl', '.WWIIIIW.', '.WWiiiiW.', '..WWWW...', '...ss....'],
  },
}

// 눈썹: 열마다 눈높이 기준 몇 줄 위인지 (0번째 열이 바깥쪽)
const BROWS: Record<Expression, number[]> = {
  neutral: [-5, -6, -6, -7, -7, -7, -7, -6, -6],
  worried: [-5, -5, -6, -6, -7, -7, -8, -8, -8],
  happy: [-6, -7, -7, -8, -8, -8, -7, -7, -6],
  surprised: [-7, -8, -9, -9, -9, -9, -9, -8, -8],
}

// 입 모양: [가운데에서 시작 열, 줄들]. M 입술선, m 입 안, g 혀, t 이, U 아랫입술(밝음), s 그늘
type Mouth = [number, string[]]
const MOUTHS: Record<'girl' | 'boy', Record<Expression, { closed: Mouth; open: Mouth }>> = {
  girl: {
    neutral: { closed: [-3, ['.MMMM.', '..UU..']], open: [-3, ['.MMMM.', 'MmmmmM', '.MggM.', '..UU..']] },
    worried: { closed: [-3, ['..MM..', '.M..M.', '..ss..']], open: [-3, ['.MMMM.', 'MmmmmM', '.UUUU.']] },
    happy: { closed: [-4, ['M......M', '.MMMMMM.', '..UUUU..']], open: [-4, ['MMMMMMMM', '.tttttt.', '.mggggm.', '..UUUU..']] },
    surprised: { closed: [-2, ['.MM.', 'MmmM', '.UU.']], open: [-2, ['.MM.', 'MmmM', 'MmgM', '.UU.']] },
  },
  boy: {
    neutral: { closed: [-3, ['MMMMMM', '..ss..']], open: [-3, ['.MMMM.', 'MmmmmM', '.mggm.', '..ss..']] },
    worried: { closed: [-3, ['.MMMM.', 'M....M', '..ss..']], open: [-3, ['.MMMM.', 'MmmmmM', '.MMMM.']] },
    happy: { closed: [-4, ['M......M', '.MMMMMM.', '...ss...']], open: [-4, ['MMMMMMMM', '.tttttt.', '.mggggm.', '..MMMM..']] },
    surprised: { closed: [-2, ['.MM.', 'MmmM', '.MM.']], open: [-2, ['.MM.', 'MmmM', 'MmgM', '.MM.']] },
  },
}

/** 보는 사람 기준 왼쪽 픽셀 x를 얼굴 가운데 축으로 뒤집기 */
const mirrorX = (x: number) => 2 * CX - 1 - x

function drawFace(L: Layer, p: Palette, look: CustomerLook, f: PortraitFrame, fig: Figure): void {
  const { HS } = fig
  const kind = fig.girl ? 'girl' : 'boy'
  const ey = Math.round(HS.Y(32))
  const ex = Math.round(HS.X(42.4)) - 4 // 왼쪽 눈 0번째 열 x
  const noseY = Math.round(HS.Y(37.4)) - ey
  const mouthY = Math.round(HS.Y(40.2)) - ey
  const both = (x: number, y: number, color: string, flip?: string) => {
    L.px(x, y, color, D.head)
    L.px(mirrorX(x), y, flip ?? color, D.head)
  }

  // 눈
  const eyeState: EyeState = f.expression === 'happy' ? 'happy' : f.blink ? 'blink' : f.expression === 'surprised' ? 'wide' : 'open'
  const key: Record<string, string> = {
    L: p.lash,
    W: '#f3eee8',
    I: p.iris,
    P: mix(p.iris, '#0a0610', 0.6),
    i: p.irisHi,
    H: '#ffffff',
    s: p.skinSh,
    l: mix(p.skin, p.lash, 0.45),
  }
  EYES[kind][eyeState].forEach((row, r) => {
    Array.from(row).forEach((ch, c) => {
      const color = key[ch]
      if (!color) return
      both(ex + c, ey - EYE_ROW + r, color)
    })
  })
  // 쌍꺼풀·눈두덩 그늘
  for (let c = 2; c < 8; c++) both(ex + c, ey - EYE_ROW - 1, mix(p.skin, p.skinSh, 0.7))
  // 눈 밑 살짝 그늘 (눈꼬리 쪽)
  both(ex + 1, ey + 2, mix(p.skin, p.skinSh, 0.6))

  // 눈썹 (남학생은 두껍게)
  BROWS[f.expression].forEach((dy, c) => {
    both(ex + c, ey + dy, p.brow)
    if (!fig.girl && c > 0 && c < 8) both(ex + c, ey + dy + 1, mix(p.brow, p.skin, 0.35))
    else if (fig.girl && c > 1 && c < 6) both(ex + c, ey + dy + 1, mix(p.brow, p.skin, 0.65))
  })

  // 코: 오른쪽 콧대 그늘 + 콧방울 + 코끝 밝음 (빛은 왼쪽 창문에서)
  for (let y = ey + 2; y < ey + noseY - 1; y++) L.px(CX + 1, y, p.skinSh, D.head)
  L.px(CX + 2, ey + noseY - 2, p.skinSh, D.head)
  L.px(CX - 2, ey + noseY - 2, p.skinHi, D.head)
  L.px(CX - 1, ey + noseY - 1, p.skinHi, D.head)
  for (const [dx, c] of [
    [-2, p.skinSh],
    [-1, p.skinSh2],
    [0, p.skinSh],
    [1, p.skinSh2],
    [2, p.skinSh],
  ] as const)
    L.px(CX + dx, ey + noseY, c, D.head)
  L.px(CX + 3, ey + noseY - 1, p.skinSh, D.head)

  // 볼 홍조
  const blush = f.expression === 'happy' || f.expression === 'surprised' ? p.blush : mix(p.skin, p.blush, fig.girl ? 0.45 : 0.25)
  for (let c = 1; c < 6; c++) both(ex + c, ey + 6, blush)
  for (let c = 2; c < 5; c++) both(ex + c, ey + 7, mix(blush, p.skin, 0.5))

  // 입
  const [mx, rows] = f.mouthOpen ? MOUTHS[kind][f.expression].open : MOUTHS[kind][f.expression].closed
  const mk: Record<string, string> = { M: p.lip, m: '#4a1626', g: '#c75a6a', t: '#f6efe8', U: p.lipHi, s: p.skinSh }
  rows.forEach((row, r) => {
    Array.from(row).forEach((ch, c) => {
      if (mk[ch]) L.px(CX + mx + c, ey + mouthY + r, mk[ch], D.head)
    })
  })

  // 안경: 둥근 사각 테 + 렌즈 반사광
  if (look.glasses) {
    const frame = mix(p.lash, look.accent, 0.35)
    const x0 = ex - 1
    const x1 = ex + 9
    for (let x = x0 + 1; x < x1; x++) {
      L.px(x, ey - 4, frame)
      L.px(mirrorX(x), ey - 4, frame)
      L.px(x, ey + 3, frame)
      L.px(mirrorX(x), ey + 3, frame)
    }
    for (let y = ey - 3; y < ey + 3; y++) {
      for (const x of [x0, x1]) {
        L.px(x, y, frame)
        L.px(mirrorX(x), y, frame)
      }
    }
    for (let x = x1 + 1; x < mirrorX(x1); x++) L.px(x, ey - 2, frame)
    for (let x = x0 - 3; x < x0; x++) {
      L.px(x, ey - 2, frame)
      L.px(mirrorX(x), ey - 2, frame)
    }
    for (const [dx, dy] of [
      [6, -3],
      [7, -2],
      [5, -2],
    ]) {
      L.px(x0 + dx, ey + dy, '#e9f6ff')
      L.px(mirrorX(x0 + dx), ey + dy, '#d4e8f5')
    }
  }
}

// ---------- 전체 ----------

/** 한 프레임을 RGBA 바이트로 그린다 (128×160) */
export function buildPortrait(look: CustomerLook, f: PortraitFrame): Uint8ClampedArray<ArrayBuffer> {
  const L = new Layer()
  const p = palette(look)
  const fig = figure(look, f)
  const { HS, BS } = fig
  const hair = hairParts(look, fig)

  // 1) 뒷머리
  L.fill(hair.back, p.hairBack, D.backHair)
  L.paint(band(hair.back, 1, 0, 3), p.hairSh, D.backHair)

  // 2) 목 (위는 머리 공간, 아래는 몸 공간)
  const neck = poly([HS.pt(48 - fig.neckW, 37), HS.pt(48 + fig.neckW, 37), BS.pt(54, 56), BS.pt(42, 56)])
  L.fill(neck, p.skin, D.neck)
  L.paint(union(HS.above(neck, 48), band(neck, 1, 0, 4)), p.skinSh, D.neck)
  L.paint(HS.above(neck, 45.5), p.skinSh2, D.neck)

  // 3) 몸통 (상판 줄에서 잘린다)
  const torsoPts: Pt[] = [
    [42, 49],
    [35, 51.6],
    [28, 55],
    [24, 60],
    [22.6, 68],
    [22, 84],
    [21.6, 108],
  ]
  const torso = clip(BS.poly(mirrorPoly(torsoPts, 48), 2), 0, 0, W, TABLE_Y)
  L.fill(torso, p.cloth, D.torso)
  drawOutfit(L, look, p, torso, fig)
  L.paint(band(torso, 1, 0, 6), p.clothSh, D.torso)
  L.paint(band(torso, -1, 0, 2), p.clothHi, D.torso)
  // 어깨 윗면 밝음 + 머리·목이 가슴에 드리운 그늘
  L.paint(minus(band(torso, 0, -1, 2), BS.ellipse(48, 52, 12, 6)), p.clothHi, D.torso)
  L.paint(BS.ellipse(49, 51.4, 9, 3.6), p.clothSh, D.torso)

  // 4) 귀와 얼굴
  const ears = union(HS.ellipse(35.2, 33, 2.8, 3.8), HS.ellipse(60.8, 33, 2.8, 3.8))
  L.fill(ears, p.skin, D.ear)
  L.paint(union(HS.ellipse(35.6, 33.6, 1, 1.9), HS.ellipse(60.4, 33.6, 1, 1.9)), p.skinSh, D.ear)
  const jawPts: Pt[] = fig.girl
    ? [
        [36, 24],
        [36.3, 33],
        [38.4, 39.4],
        [42.2, 43.8],
        [45.8, 46],
      ]
    : [
        [35.6, 24],
        [35.8, 34],
        [37, 40.4],
        [41, 44.6],
        [45.2, 46.4],
      ]
  const head = union(HS.ellipse(48, 28, 12.5, 14), HS.poly(mirrorPoly(jawPts, 48), 2))
  L.fill(head, p.skin, D.head)
  // 얼굴 명암: 오른쪽 볼 그늘 두 단계, 왼쪽 가장자리 밝음, 턱 아래
  L.paint(HS.below(band(head, 1, 0, 6), 28), p.skinSh, D.head)
  L.paint(HS.below(band(head, 1, 0, 2), 33), p.skinSh2, D.head)
  // 광대 아래 그늘
  L.paint(HS.stroke([[56.6, 37.4], [54.6, 41.6]], 0.5), p.skinSh, D.head)
  L.paint(HS.below(HS.above(band(head, -1, 0, 2), 39), 26), p.skinHi, D.head)
  L.paint(HS.below(band(head, 0, 1, 2), 42), p.skinSh, D.head)

  // 5) 앞머리 + 이마에 드리운 그늘 + 머리 결과 윤기
  L.fill(hair.front, p.hair, D.hair)
  const cast = minus(union(shift(hair.front, 0, 1), shift(hair.front, 1, 2), shift(hair.front, 1, 3)), hair.front)
  L.paint(cast, p.skinSh, D.head)
  L.paint(cast, p.clothSh, D.torso)
  L.paint(union(band(hair.front, 0, 1, 3), band(hair.front, 1, 0, 3)), p.hairSh, D.hair)
  L.paint(union(band(hair.front, 0, 1, 1), band(hair.front, 1, 0, 1)), p.hairSh2, D.hair)
  for (const s of hair.strands) L.paint(HS.stroke(s, 0.38), p.hairSh, D.hair)
  for (const [x0, y0, x1, y1] of [
    [38.5, 20.5, 41.5, 17],
    [42.5, 18.5, 45.5, 15.5],
  ] as const) {
    L.paint(HS.stroke([[x0, y0], [x1, y1]], 0.3), p.hairHi, D.hair)
  }
  L.fill(hair.ties, p.accent, D.gear)
  L.paint(band(hair.ties, 1, 1, 1), p.accentSh, D.gear)

  // 6) 헤드셋
  if (look.headset) drawHeadset(L, look, p, fig)

  // 7) 팔과 손 (왼팔 → 오른팔 순서로 쌓는다)
  const armParts = arms(f.pose, fig)
  // 팔과 몸통 사이 그늘 (겨드랑이·옆구리)
  const armUnion = union(...armParts.map((a) => a.upper))
  L.paint(minus(union(shift(armUnion, 2, 0), shift(armUnion, -2, 0), shift(armUnion, 0, 2)), armUnion), p.clothSh2, D.torso)
  for (const a of armParts) {
    L.fill(a.upper, p.cloth, D.upperArm)
    L.paint(band(a.upper, 1, 0, 3), p.clothSh, D.upperArm)
    L.paint(band(a.upper, -1, 0, 1), p.clothHi, D.upperArm)
    L.fill(a.fore, p.cloth, D.foreArm)
    L.paint(band(a.fore, 0, 1, 3), p.clothSh, D.foreArm)
    L.paint(band(a.fore, 0, -1, 1), p.clothHi, D.foreArm)
    // 팔꿈치 주름
    L.paint(inter(a.fore, band(a.upper, 0, 1, 2)), p.clothSh2, D.foreArm)
    if (look.outfit === 'blazer') L.paint(a.cuff, p.shirt, D.foreArm)
    else L.paint(a.cuff, p.clothSh, D.foreArm)
    L.fill(a.hand, p.skin, a.handDepth)
    L.paint(band(a.hand, 0, 1, 2), p.skinSh, a.handDepth)
    L.paint(band(a.hand, 1, 0, 1), p.skinSh, a.handDepth)
    L.paint(band(a.hand, -1, -1, 1), p.skinHi, a.handDepth)
  }
  for (const a of armParts) for (const [s, e] of a.fingers) L.paint(strokePath([s, e], 0.4), p.skinSh2, a.handDepth)

  // 8) 색 외곽선 (몸통·윗팔 아랫단은 카운터에 가려지므로 열어 둔다)
  L.outline(INK, 0.76, 0.56, TABLE_Y, D.upperArm)

  // 9) 얼굴 부품
  drawFace(L, p, look, f, fig)

  // 10) 상판에 드리운 팔 그림자
  const onCounter = clip(union(...armParts.map((a) => union(a.fore, a.hand))), 0, TABLE_Y, W, H)
  L.shadow(clip(union(shift(onCounter, 1, 2), shift(onCounter, 2, 3)), 0, TABLE_Y, W, H), '#2a1220', 110)
  L.shadow(clip(BS.rect(18, 100, 60, 1.8), 0, TABLE_Y, W, H), '#2a1220', 70)

  return L.toRGBA()
}

function drawOutfit(L: Layer, look: CustomerLook, p: Palette, torso: Mask, fig: Figure): void {
  const { BS } = fig
  switch (look.outfit) {
    case 'blazer': {
      const v = BS.poly([
        [43, 48.6],
        [53, 48.6],
        [48, 70],
      ])
      L.paint(v, p.shirt, D.torso)
      L.paint(band(v, 1, 0, 2), p.shirtSh, D.torso)
      // 깃 (셔츠 칼라)
      L.fill(inter(torso, BS.poly([[42.4, 48.6], [47.4, 52.8], [44.4, 55]])), p.shirt, D.hood)
      L.fill(inter(torso, BS.poly([[53.6, 48.6], [48.6, 52.8], [51.6, 55]])), p.shirtSh, D.hood)
      if (look.neckwear === 'ribbon') {
        const bow = union(
          BS.poly([[48, 54.6], [42.6, 51.6], [42.8, 57.8]]),
          BS.poly([[48, 54.6], [53.4, 51.6], [53.2, 57.8]]),
          BS.poly([[47, 55], [45, 62.5], [47.2, 61.6]]),
          BS.poly([[49, 55], [51, 62.5], [48.8, 61.6]]),
        )
        L.fill(bow, p.accent, D.hood)
        L.paint(band(bow, 1, 1, 1), p.accentSh, D.hood)
        L.fill(BS.rect(46.8, 53.4, 2.4, 2.4), p.accentSh, D.hood)
      } else {
        const tie = BS.poly([[46.9, 54], [49.1, 54], [49.9, 65], [48, 67.6], [46.1, 65]])
        L.fill(tie, p.accent, D.hood)
        L.paint(band(tie, 1, 0, 1), p.accentSh, D.hood)
        for (const yy of [57.5, 61.5]) L.paint(BS.stroke([[46, yy], [50, yy - 1.4]], 0.4), p.accentSh, D.hood)
        L.fill(BS.rect(46.7, 52, 2.6, 2.4), p.accentSh, D.hood)
      }
      // 라펠 (깃 가장자리 선과 접힌 깃)
      L.paint(BS.stroke([[41, 50], [44.6, 62], [48, 75]], 0.5), p.clothSh2, D.torso)
      L.paint(BS.stroke([[55, 50], [51.4, 62], [48, 75]], 0.5), p.clothSh2, D.torso)
      L.paint(BS.poly([[41, 50.5], [38, 58], [43.6, 62], [44.4, 61.4], [41.6, 52]]), p.clothHi, D.torso)
      L.paint(BS.stroke([[40, 52], [38, 58], [43.4, 62]], 0.45), p.clothSh2, D.torso)
      L.paint(BS.stroke([[56, 52], [58, 58], [52.6, 62]], 0.45), p.clothSh2, D.torso)
      // 가슴 엠블럼 + 단추 + 주머니
      L.paint(BS.rect(56.6, 68, 5, 5), '#e2b34a', D.torso)
      L.paint(BS.rect(57.6, 69, 3, 3), p.accent, D.torso)
      L.paint(BS.stroke([[55, 75], [63, 75]], 0.45), p.clothSh2, D.torso)
      for (const yy of [82, 92]) L.paint(BS.ellipse(48, yy, 1, 0.9), p.clothSh2, D.torso)
      break
    }
    case 'hoodie': {
      // 목둘레 후드: 어깨 위에 놓인 두꺼운 고리
      const ring = minus(BS.ellipse(48, 52, 14.4, 7), BS.ellipse(48, 49.4, 7.2, 4.4))
      L.fill(ring, shade(p.cloth, -0.06), D.hood)
      L.paint(band(ring, 0, -1, 2), p.clothSh, D.hood)
      L.paint(BS.above(ring, 50), p.clothSh2, D.hood)
      L.paint(band(ring, -1, 1, 1), p.clothHi, D.hood)
      // 끈
      for (const [x0, x1] of [
        [45, 44.4],
        [51, 51.6],
      ] as const) {
        L.paint(BS.stroke([[x0, 56], [x1, 68]], 0.45), shade(p.accent, -0.05), D.torso)
        L.paint(BS.rect(x1 - 1, 68, 2, 3), p.accentSh, D.torso)
      }
      // 주머니 윗선 + 옷 주름
      L.paint(BS.stroke([[34, 94], [62, 94]], 0.42), p.clothSh2, D.torso)
      L.paint(BS.stroke([[34, 94], [31, 100]], 0.42), p.clothSh2, D.torso)
      L.paint(BS.stroke([[62, 94], [65, 100]], 0.42), p.clothSh2, D.torso)
      L.paint(BS.stroke([[38, 70], [41, 82]], 0.4), p.clothSh, D.torso)
      L.paint(BS.stroke([[58, 70], [55, 80]], 0.4), p.clothSh, D.torso)
      break
    }
    case 'sweater': {
      // 니트 결 + 둥근 목둘레 + 셔츠 깃
      const knit = emptyMask()
      const top = Math.round(BS.Y(56))
      for (let i = 0; i < knit.length; i++) {
        const x = i % W
        const y = Math.floor(i / W)
        knit[i] = torso[i] && y > top && x % 3 === 0 && y % 2 === 0 ? 1 : 0
      }
      L.paint(knit, shade(p.cloth, -0.08), D.torso)
      const rib = BS.below(minus(BS.ellipse(48, 50, 9, 5), BS.ellipse(48, 48.6, 6.6, 3.6)), 49)
      L.paint(rib, p.clothSh, D.torso)
      L.fill(inter(torso, BS.poly([[42.2, 49], [47.6, 53.2], [44, 55.6]])), p.shirt, D.hood)
      L.fill(inter(torso, BS.poly([[53.8, 49], [48.4, 53.2], [52, 55.6]])), p.shirtSh, D.hood)
      // 가슴의 작은 무늬
      L.paint(BS.rect(55.5, 66, 3, 1), p.accent, D.torso)
      L.paint(BS.rect(56.5, 65, 1, 3), p.accent, D.torso)
      break
    }
    case 'cardigan': {
      // 블라우스 + 리본 위에 앞이 트인 카디건
      const front = BS.poly([[41.6, 48.6], [54.4, 48.6], [53.2, 101], [42.8, 101]])
      L.paint(front, p.shirt, D.torso)
      L.paint(band(front, 1, 0, 1), p.shirtSh, D.torso)
      const cardiganL = BS.poly([[36, 50], [42.6, 50.5], [44.4, 66], [44.2, 101], [30, 101]])
      const cardiganR = BS.poly([[60, 50], [53.4, 50.5], [51.6, 66], [51.8, 101], [66, 101]])
      L.paint(union(cardiganL, cardiganR), p.cloth, D.torso)
      L.paint(BS.stroke([[42.6, 52], [44.4, 66], [44.6, 101]], 0.55), p.clothSh2, D.torso)
      L.paint(BS.stroke([[53.4, 52], [51.6, 66], [51.4, 101]], 0.55), p.clothSh2, D.torso)
      for (const yy of [70, 80, 90]) L.paint(BS.ellipse(43, yy, 0.8, 0.8), p.accent, D.torso)
      const bow = union(BS.poly([[48, 53], [43.6, 50.6], [43.8, 55.6]]), BS.poly([[48, 53], [52.4, 50.6], [52.2, 55.6]]))
      L.fill(bow, p.accent, D.hood)
      L.fill(BS.rect(47, 52, 2, 2), p.accentSh, D.hood)
      break
    }
  }
}

function drawHeadset(L: Layer, look: CustomerLook, p: Palette, fig: Figure): void {
  const { HS, BS } = fig
  const dark = '#3a3446'
  const darkSh = '#26212e'
  if (look.headset === 'neck') {
    const cups = union(BS.ellipse(40, 56, 4.6, 3.4), BS.ellipse(56, 56, 4.6, 3.4))
    L.fill(cups, dark, D.gear)
    L.paint(band(cups, 0, 1, 1), darkSh, D.gear)
    L.paint(union(BS.ellipse(40, 55.4, 2.2, 1.4), BS.ellipse(56, 55.4, 2.2, 1.4)), p.accent, D.gear)
    return
  }
  const bandMask = HS.above(minus(HS.ellipse(48, 27.4, 16, 16), HS.ellipse(48, 28.4, 14.2, 14.4)), 28)
  L.fill(bandMask, dark, D.gear)
  const cups = union(HS.ellipse(34.6, 32, 3.4, 5), HS.ellipse(61.4, 32, 3.4, 5))
  L.fill(cups, dark, D.gear)
  L.paint(union(HS.rect(33, 29, 2, 6), HS.rect(61, 29, 2, 6)), p.accent, D.gear)
  L.fill(HS.stroke([[34, 36], [36.6, 41.6], [41.6, 43.6]], 0.55), darkSh, D.gear)
  L.fill(HS.ellipse(42.2, 43.6, 1.2, 1), p.accent, D.gear)
}

/** 캐시 열쇠 */
export function frameKey(f: PortraitFrame): string {
  return `${f.expression}|${f.blink ? 1 : 0}|${f.mouthOpen ? 1 : 0}|${f.pose}|${f.headDy}|${f.breath}`
}
