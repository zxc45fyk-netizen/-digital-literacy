// 픽셀 격자 도우미: 도형을 칸 단위로 칠하고, 자동 외곽선을 두르고, SVG 사각형으로 합친다.

export type Grid = (string | null)[][]

export function createGrid(w: number, h: number): Grid {
  return Array.from({ length: h }, () => Array<string | null>(w).fill(null))
}

export function setPx(g: Grid, x: number, y: number, c: string | null): void {
  if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = c
}

export function fillRect(g: Grid, x: number, y: number, w: number, h: number, c: string): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setPx(g, i, j, c)
}

export function fillEllipse(
  g: Grid,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  c: string,
  filter?: (x: number, y: number) => boolean,
): void {
  for (let y = 0; y < g.length; y++) {
    for (let x = 0; x < g[0].length; x++) {
      const dx = (x + 0.5 - cx) / rx
      const dy = (y + 0.5 - cy) / ry
      if (dx * dx + dy * dy <= 1 && (!filter || filter(x, y))) g[y][x] = c
    }
  }
}

/** 문자열 격자 + 팔레트로 칠하기. '.'과 ' '는 투명 */
export function stamp(g: Grid, rows: string[], palette: Record<string, string>, ox = 0, oy = 0): void {
  rows.forEach((row, y) => {
    Array.from(row).forEach((ch, x) => {
      const c = palette[ch]
      if (c) setPx(g, ox + x, oy + y, c)
    })
  })
}

export function fromRows(rows: string[], palette: Record<string, string>): Grid {
  const w = Math.max(...rows.map((r) => r.length))
  const g = createGrid(w, rows.length)
  stamp(g, rows, palette)
  return g
}

/** 칠해진 칸 바깥 테두리에 외곽선을 두른다 (상하좌우 이웃 기준) */
export function outline(g: Grid, color: string): Grid {
  const h = g.length
  const w = g[0].length
  const out = g.map((row) => [...row])
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (g[y][x]) continue
      const n =
        (y > 0 && g[y - 1][x]) || (y < h - 1 && g[y + 1][x]) || (x > 0 && g[y][x - 1]) || (x < w - 1 && g[y][x + 1])
      if (n) out[y][x] = color
    }
  }
  return out
}

export interface PixelRun {
  x: number
  y: number
  w: number
  c: string
}

/** 가로로 같은 색이 이어지는 칸을 하나의 사각형으로 합친다 */
export function gridToRuns(g: Grid): PixelRun[] {
  const runs: PixelRun[] = []
  g.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const c = row[x]
      if (!c) {
        x++
        continue
      }
      let w = 1
      while (x + w < row.length && row[x + w] === c) w++
      runs.push({ x, y, w, c })
      x += w
    }
  })
  return runs
}

/** 16진수 색을 밝게(+)/어둡게(-) */
export function shade(hex: string, amount: number): string {
  const n = hex.replace('#', '')
  const full = n.length === 3 ? n.split('').map((ch) => ch + ch).join('') : n
  const num = parseInt(full, 16)
  const adj = (v: number) => Math.max(0, Math.min(255, Math.round(v + amount * (amount > 0 ? 255 - v : v))))
  const r = adj((num >> 16) & 255)
  const gg = adj((num >> 8) & 255)
  const b = adj(num & 255)
  return `#${((1 << 24) | (r << 16) | (gg << 8) | b).toString(16).slice(1)}`
}

/** 두 색 섞기 (t: 0~1) */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.replace('#', ''), 16)
  const pb = parseInt(b.replace('#', ''), 16)
  const ch = (p: number, s: number) => (p >> s) & 255
  const m = (s: number) => Math.round(ch(pa, s) * (1 - t) + ch(pb, s) * t)
  return `#${((1 << 24) | (m(16) << 16) | (m(8) << 8) | m(0)).toString(16).slice(1)}`
}
