import { describe, expect, it } from 'vitest'
import { CUSTOMERS } from '../../../data/customers'
import type { Expression } from '../../../types'
import { poseFor } from '../../game/pose'
import { PORTRAIT_H, PORTRAIT_W, TABLE_Y, buildPortrait, frameKey } from './portrait'
import type { Pose, PortraitFrame } from './portrait'
import { band, capsule, count, ellipse, poly, rect } from './raster'

const base: PortraitFrame = { expression: 'neutral', blink: false, mouthOpen: false, pose: 'rest', headDy: 0, breath: 0 }
const EXPRESSIONS: Expression[] = ['neutral', 'worried', 'happy', 'surprised']
const POSES: Pose[] = ['rest', 'chin', 'clasp', 'wave']

const alphaAt = (px: Uint8ClampedArray, x: number, y: number) => px[(y * PORTRAIT_W + x) * 4 + 3]
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.every((v, i) => v === b[i])

describe('래스터 도형', () => {
  it('타원·사각형·다각형·막대가 예상한 칸 수만큼 칠해진다', () => {
    expect(count(rect(2, 3, 4, 5))).toBe(20)
    const e = count(ellipse(20, 20, 6, 6))
    expect(e).toBeGreaterThan(100)
    expect(e).toBeLessThan(125)
    expect(count(poly([[0, 0], [10, 0], [10, 10], [0, 10]]))).toBe(100)
    expect(count(capsule(10, 10, 2, 30, 10, 2))).toBeGreaterThan(80)
  })

  it('가장자리 띠는 그 방향 끝 칸만 고른다', () => {
    expect(count(band(rect(0, 0, 10, 10), 1, 0, 1))).toBe(10)
    expect(count(band(rect(0, 0, 10, 10), 0, 1, 2))).toBe(20)
  })
})

describe('손님 픽셀 초상화', () => {
  it('10명 × 표정 4가지 × 자세 3가지가 모두 그려진다', () => {
    for (const c of CUSTOMERS) {
      for (const expression of EXPRESSIONS) {
        for (const pose of POSES) {
          const px = buildPortrait(c.look, { ...base, expression, pose })
          expect(px.length).toBe(PORTRAIT_W * PORTRAIT_H * 4)
          let opaque = 0
          for (let i = 3; i < px.length; i += 4) if (px[i] === 255) opaque++
          // 상반신이 화면의 상당 부분을 채운다
          expect(opaque).toBeGreaterThan(2500)
        }
      }
    }
  })

  it('몸통은 상판 줄에서 잘리고, 팔뚝과 손만 상판 위로 올라온다', () => {
    for (const c of CUSTOMERS) {
      const px = buildPortrait(c.look, base)
      // 상판 위 (팔이 놓인 자리)
      expect(alphaAt(px, 30, TABLE_Y + 3)).toBe(255)
      expect(alphaAt(px, 48, TABLE_Y + 5)).toBe(255)
      // 상판 아래쪽 멀리에는 아무것도 없다
      for (let x = 0; x < PORTRAIT_W; x++) expect(alphaAt(px, x, PORTRAIT_H - 1)).toBe(0)
    }
  })

  it('입 열기·눈 감기·고개 까딱·숨쉬기가 서로 다른 그림을 만든다', () => {
    const look = CUSTOMERS[0].look
    const closed = buildPortrait(look, base)
    expect(same(closed, buildPortrait(look, base))).toBe(true)
    expect(same(closed, buildPortrait(look, { ...base, mouthOpen: true }))).toBe(false)
    expect(same(closed, buildPortrait(look, { ...base, blink: true }))).toBe(false)
    expect(same(closed, buildPortrait(look, { ...base, headDy: -1 }))).toBe(false)
    expect(same(closed, buildPortrait(look, { ...base, breath: -1 }))).toBe(false)
  })

  it('표정마다 얼굴이 다르게 그려진다', () => {
    const look = CUSTOMERS[3].look
    const imgs = EXPRESSIONS.map((expression) => buildPortrait(look, { ...base, expression }))
    for (let i = 0; i < imgs.length; i++) for (let j = i + 1; j < imgs.length; j++) expect(same(imgs[i], imgs[j])).toBe(false)
  })

  it('손 흔들기 자세에서는 오른손이 어깨 위로 올라간다', () => {
    const look = CUSTOMERS[1].look
    // 오른쪽 어깨 바깥 위 영역에 칠해진 칸 수
    const filled = (px: Uint8ClampedArray) => {
      let n = 0
      for (let y = 55; y < 82; y++) for (let x = 104; x < 124; x++) if (alphaAt(px, x, y) === 255) n++
      return n
    }
    expect(filled(buildPortrait(look, { ...base, pose: 'wave' }))).toBeGreaterThan(40)
    expect(filled(buildPortrait(look, base))).toBe(0)
  })

  it('턱 괴기·손 흔들기에서도 반대쪽 팔은 상판 왼쪽에 남는다', () => {
    // 예전에는 든 팔이 왼쪽 팔 자리를 대신해 화면 왼쪽 상판이 비고 팔 두 개가 오른쪽에 몰렸다
    const leftCounter = (px: Uint8ClampedArray) => {
      let n = 0
      for (let y = TABLE_Y; y < PORTRAIT_H; y++) for (let x = 0; x < PORTRAIT_W / 2; x++) if (alphaAt(px, x, y) === 255) n++
      return n
    }
    for (const c of CUSTOMERS) {
      const rest = leftCounter(buildPortrait(c.look, base))
      for (const pose of ['chin', 'wave'] as const) {
        expect(leftCounter(buildPortrait(c.look, { ...base, pose }))).toBeGreaterThan(rest * 0.5)
      }
    }
  })

  it('체형마다 어깨 너비와 앉은키가 다르다', () => {
    // 몸통 가장 넓은 줄의 너비, 머리 꼭대기 줄
    const measure = (px: Uint8ClampedArray) => {
      const y = TABLE_Y - 20
      let l = -1
      let r = -1
      for (let x = 0; x < PORTRAIT_W; x++)
        if (alphaAt(px, x, y) === 255) {
          if (l < 0) l = x
          r = x
        }
      let top = 0
      while (top < PORTRAIT_H && !Array.from({ length: PORTRAIT_W }, (_, x) => alphaAt(px, x, top)).some((a) => a === 255)) top++
      return { width: r - l, top }
    }
    const look = CUSTOMERS[0].look
    const girlMiddle = measure(buildPortrait({ ...look, hairStyle: 'short', body: 'girl', age: 'middle', build: 'regular' }, base))
    const boyHigh = measure(buildPortrait({ ...look, hairStyle: 'short', body: 'boy', age: 'high', build: 'regular' }, base))
    const boyBroad = measure(buildPortrait({ ...look, hairStyle: 'short', body: 'boy', age: 'high', build: 'broad' }, base))
    expect(boyHigh.width).toBeGreaterThan(girlMiddle.width + 8)
    expect(boyBroad.width).toBeGreaterThan(boyHigh.width)
    // 중학생 여학생이 더 낮게 앉는다 (머리 꼭대기가 아래)
    expect(girlMiddle.top).toBeGreaterThan(boyHigh.top + 5)
  })

  it('캐시 열쇠는 프레임 상태를 모두 담는다', () => {
    const keys = new Set([
      frameKey(base),
      frameKey({ ...base, mouthOpen: true }),
      frameKey({ ...base, blink: true }),
      frameKey({ ...base, pose: 'chin' }),
      frameKey({ ...base, headDy: -1 }),
      frameKey({ ...base, breath: -1 }),
      frameKey({ ...base, expression: 'happy' }),
    ])
    expect(keys.size).toBe(7)
  })
})

describe('장면별 손님 자세', () => {
  it('인사·퇴장은 손 흔들기, 고민 이야기는 손 맞잡기, 상담은 턱 괴기, 나머지는 팔 올리기', () => {
    expect(poseFor('order', true)).toBe('wave')
    expect(poseFor('order', false)).toBe('rest')
    expect(poseFor('brew', false)).toBe('rest')
    expect(poseFor('served', false)).toBe('rest')
    expect(poseFor('story', false)).toBe('clasp')
    expect(poseFor('question', false)).toBe('chin')
    expect(poseFor('right', false)).toBe('rest')
    expect(poseFor('leaving', false)).toBe('wave')
  })
})
