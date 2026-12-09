// 재료 아이콘과 음료 컵 픽셀 그래픽
import type { IngredientId } from '../../types'
import { INGREDIENT_MAP } from '../../data/drinks'
import type { Grid } from './pixelGrid'
import { createGrid, fillEllipse, fillRect, fromRows, mix, outline, setPx, shade } from './pixelGrid'

const OUTLINE = '#2a1a22'

const ICON_ROWS: Record<IngredientId, { rows: string[]; pal: Record<string, string> }> = {
  milk: {
    rows: [
      '...wwww...',
      '..wwwwww..',
      '..bbbbbb..',
      '..wwwwww..',
      '..wbbbbw..',
      '..wbwwbw..',
      '..wbbbbw..',
      '..wwwwww..',
      '..ssssss..',
    ],
    pal: { w: '#fbf7ee', b: '#6fa8dc', s: '#d9d2c3' },
  },
  water: {
    rows: [
      '....bb....',
      '....bb....',
      '...bbbb...',
      '..bbbbbb..',
      '..bwbbbb..',
      '..bwbbbb..',
      '..bbbbbd..',
      '...bbdd...',
    ],
    pal: { b: '#7cc6ee', w: '#e9f8ff', d: '#4f9fcf' },
  },
  soda: {
    rows: [
      '...gggg...',
      '...gggg...',
      '..cccccc..',
      '..cwcccc..',
      '..ccccwc..',
      '..cwcccc..',
      '..cccwcc..',
      '..cccccc..',
      '...cccc...',
    ],
    pal: { g: '#8bd17c', c: '#bfeee8', w: '#ffffff' },
  },
  choco: {
    rows: [
      '..........',
      '.dddddddd.',
      '.dbbdbbdd.',
      '.dddddddd.',
      '.dbbdbbdd.',
      '.dddddddd.',
      '.dbbdbbdd.',
      '.dddddddd.',
    ],
    pal: { d: '#5a311c', b: '#8a5634' },
  },
  strawberry: {
    rows: [
      '...g..g...',
      '....gg....',
      '..rrrrrr..',
      '.rryrrrrr.',
      '.rrrrryrr.',
      '.rryrrrrr.',
      '..rrrryr..',
      '...rrrr...',
      '....rr....',
    ],
    pal: { g: '#5ea84a', r: '#e04a5f', y: '#ffe08a' },
  },
  matcha: {
    rows: [
      '.......gg.',
      '.....gggg.',
      '....ggggg.',
      '...gglggg.',
      '..gglgggg.',
      '..glgggg..',
      '..lggg....',
      '.l........',
    ],
    pal: { g: '#79a843', l: '#c7e39a' },
  },
  caramel: {
    rows: [
      '..........',
      '...aaaa...',
      '.w.aaaa.w.',
      '.wwayaaww.',
      '.wwaaaaww.',
      '.w.aaaa.w.',
      '...aaaa...',
    ],
    pal: { a: '#d98b2b', y: '#ffd27a', w: '#f6e3b4' },
  },
  whip: {
    rows: [
      '....ww....',
      '...wwww...',
      '..wwwwww..',
      '..wwwcww..',
      '.wwwwwwww.',
      '.wcwwwwcw.',
      '.cccccccc.',
    ],
    pal: { w: '#fffaf0', c: '#e8dcc6' },
  },
  ice: {
    rows: [
      '..........',
      '.iiii.....',
      '.iwii.....',
      '.iiii.iiii',
      '.iiii.iwii',
      '......iiii',
      '..iiiiiii.',
      '..iwiiiii.',
      '..iiiiiii.',
    ],
    pal: { i: '#bfe9ff', w: '#ffffff' },
  },
  marshmallow: {
    rows: [
      '..........',
      '.pppp.....',
      '.pwpp.....',
      '.pppp.www.',
      '......wcw.',
      '..pppp.ww.',
      '..pwpp....',
      '..pppp....',
    ],
    pal: { p: '#ffb3c8', w: '#fffaf6', c: '#f0e2dd' },
  },
}

const iconCache = new Map<IngredientId, Grid>()

export function ingredientIcon(id: IngredientId): Grid {
  const hit = iconCache.get(id)
  if (hit) return hit
  const def = ICON_ROWS[id]
  const g = fromRows(def.rows, def.pal)
  // 외곽선을 두를 여백 1칸 추가
  const padded = createGrid(g[0].length + 2, g.length + 2)
  g.forEach((row, y) => row.forEach((c, x) => c && setPx(padded, x + 1, y + 1, c)))
  const result = outline(padded, OUTLINE)
  iconCache.set(id, result)
  return result
}

export const CUP_W = 26
export const CUP_H = 30

/** 담긴 재료에 따라 컵 그림을 만든다 */
export function buildCup(items: IngredientId[]): Grid {
  const g = createGrid(CUP_W, CUP_H)
  const glass = '#e6f4f8'
  const glassEdge = '#b9d6de'
  // 손잡이
  fillEllipse(g, 21, 17, 4, 5.5, glassEdge)
  fillEllipse(g, 21, 17, 2.2, 3.6, '', () => true)
  for (let y = 0; y < CUP_H; y++) for (let x = 0; x < CUP_W; x++) if (g[y][x] === '') g[y][x] = null
  // 컵 몸통 (아래로 갈수록 살짝 좁아짐)
  const top = 9
  const bottom = 27
  const cupLeft = (y: number) => 4 + Math.floor((y - top) / 9)
  const cupRight = (y: number) => 19 - Math.floor((y - top) / 9)
  for (let y = top; y <= bottom; y++) fillRect(g, cupLeft(y), y, cupRight(y) - cupLeft(y), 1, glass)

  const base = items.find((i) => INGREDIENT_MAP[i].kind === 'base')
  const flavor = items.find((i) => INGREDIENT_MAP[i].kind === 'flavor')
  const toppings = items.filter((i) => INGREDIENT_MAP[i].kind === 'topping')

  // 음료 색
  let liquid: string | null = null
  let level = 0
  if (base && flavor) {
    liquid = mix(INGREDIENT_MAP[base].color, INGREDIENT_MAP[flavor].color, base === 'milk' ? 0.55 : 0.7)
    level = 15
  } else if (base) {
    liquid = INGREDIENT_MAP[base].color
    level = 13
  } else if (flavor) {
    liquid = INGREDIENT_MAP[flavor].color
    level = 4
  }
  if (liquid) {
    const surface = bottom - level + 1
    for (let y = surface; y <= bottom - 1; y++) {
      fillRect(g, cupLeft(y) + 1, y, cupRight(y) - cupLeft(y) - 2, 1, y === surface ? shade(liquid, 0.15) : liquid)
    }
    // 바닥에 가라앉은 시럽 층
    if (flavor && base) fillRect(g, cupLeft(bottom - 2) + 1, bottom - 2, cupRight(bottom - 2) - cupLeft(bottom - 2) - 2, 2, INGREDIENT_MAP[flavor].color)
    // 탄산 방울
    if (base === 'soda') {
      for (const [bx, by] of [[7, 22], [12, 19], [15, 24], [9, 16], [13, 14]]) if (by >= surface) setPx(g, bx, by, '#ffffff')
    }
  }
  // 유리 반사광
  for (let y = top + 2; y < bottom - 2; y++) setPx(g, cupLeft(y) + 1, y, '#ffffff')

  if (toppings.includes('ice')) {
    const ice = INGREDIENT_MAP.ice.color
    for (const [ix, iy] of [[7, 13], [12, 12], [9, 17]]) {
      fillRect(g, ix, iy, 3, 3, ice)
      setPx(g, ix, iy, '#ffffff')
    }
  }
  if (toppings.includes('whip')) {
    const w = INGREDIENT_MAP.whip.color
    fillEllipse(g, 11.5, 8, 7.5, 3, w)
    fillEllipse(g, 11.5, 5, 5, 2.5, w)
    fillEllipse(g, 11.5, 3, 2.5, 1.8, w)
    setPx(g, 9, 6, '#e8dcc6')
    setPx(g, 14, 8, '#e8dcc6')
  }
  if (toppings.includes('marshmallow')) {
    const p = INGREDIENT_MAP.marshmallow.color
    const y0 = toppings.includes('whip') ? 4 : 8
    fillRect(g, 6, y0, 3, 3, p)
    fillRect(g, 10, y0 - 1, 3, 3, '#fffaf6')
    fillRect(g, 14, y0, 3, 3, p)
  }
  // 받침 접시
  fillRect(g, 2, 28, 20, 1, '#c9b79c')
  return outline(g, OUTLINE)
}
