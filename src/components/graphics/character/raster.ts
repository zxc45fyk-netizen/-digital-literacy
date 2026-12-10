// 픽셀 초상화용 작은 래스터라이저 (순수 함수, Canvas 없이 동작 → 테스트 가능)
// 벡터 도형(타원·다각형·굵은 선)을 픽셀 중심 기준으로 칸에 칠해 "마스크"를 만들고,
// 마스크를 색·깊이 버퍼에 쌓은 뒤 깊이 차이로 색 외곽선을 두른다.

export const W = 128
export const H = 160

export type Mask = Uint8Array
export type Pt = readonly [number, number]

export function emptyMask(): Mask {
  return new Uint8Array(W * H)
}

function fromPred(x0: number, y0: number, x1: number, y1: number, pred: (x: number, y: number) => boolean): Mask {
  const m = emptyMask()
  const xa = Math.max(0, Math.floor(x0))
  const xb = Math.min(W - 1, Math.ceil(x1))
  const ya = Math.max(0, Math.floor(y0))
  const yb = Math.min(H - 1, Math.ceil(y1))
  for (let y = ya; y <= yb; y++) {
    for (let x = xa; x <= xb; x++) if (pred(x + 0.5, y + 0.5)) m[y * W + x] = 1
  }
  return m
}

export function ellipse(cx: number, cy: number, rx: number, ry: number): Mask {
  return fromPred(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1)
}

export function rect(x: number, y: number, w: number, h: number): Mask {
  return fromPred(x, y, x + w, y + h, (px, py) => px >= x && px < x + w && py >= y && py < y + h)
}

/** 다각형 (짝홀 규칙, 픽셀 중심 판정) */
export function poly(pts: readonly Pt[]): Mask {
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  return fromPred(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => {
    let inside = false
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]
      const [xj, yj] = pts[j]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
    }
    return inside
  })
}

/** 끊기지 않는 1픽셀 선 (8방향으로 이어진 칸). 가는 선을 픽셀 중심 판정으로 칠하면 대각선이 점선처럼 끊긴다 */
export function pixelLine(ax: number, ay: number, bx: number, by: number): Mask {
  const m = emptyMask()
  let x0 = Math.floor(ax)
  let y0 = Math.floor(ay)
  const x1 = Math.floor(bx)
  const y1 = Math.floor(by)
  const dx = Math.abs(x1 - x0)
  const dy = -Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx + dy
  for (;;) {
    if (x0 >= 0 && x0 < W && y0 >= 0 && y0 < H) m[y0 * W + x0] = 1
    if (x0 === x1 && y0 === y1) break
    const e2 = 2 * err
    if (e2 >= dy) {
      err += dy
      x0 += sx
    }
    if (e2 <= dx) {
      err += dx
      y0 += sy
    }
  }
  return m
}

/** 이 굵기(반지름)보다 가는 선은 1픽셀 선으로 그린다 */
const THIN = 0.72

/** 양 끝 굵기가 다른 둥근 막대 (팔, 머리카락 가닥) */
export function capsule(ax: number, ay: number, ar: number, bx: number, by: number, br: number): Mask {
  if (Math.max(ar, br) < THIN) return pixelLine(ax, ay, bx, by)
  const dx = bx - ax
  const dy = by - ay
  const len2 = dx * dx + dy * dy || 1
  const r = Math.max(ar, br)
  return fromPred(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r, (x, y) => {
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2))
    const qx = ax + dx * t
    const qy = ay + dy * t
    const rr = ar + (br - ar) * t
    return (x - qx) ** 2 + (y - qy) ** 2 <= rr * rr
  })
}

/** 점들을 잇는 선(굵기 r). 열린 곡선 */
export function strokePath(pts: readonly Pt[], r: number, rEnd = r): Mask {
  const out = emptyMask()
  for (let i = 0; i < pts.length - 1; i++) {
    const t0 = i / (pts.length - 1)
    const t1 = (i + 1) / (pts.length - 1)
    orInto(out, capsule(pts[i][0], pts[i][1], r + (rEnd - r) * t0, pts[i + 1][0], pts[i + 1][1], r + (rEnd - r) * t1))
  }
  return out
}

/** 2차 베지어 곡선 위의 점들 */
export function bezier(p0: Pt, c: Pt, p1: Pt, steps = 8): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const u = 1 - t
    out.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]])
  }
  return out
}

/** 닫힌 다각형 모서리를 둥글게 (Chaikin) */
export function smooth(pts: readonly Pt[], iterations = 2): Pt[] {
  let cur: Pt[] = [...pts]
  for (let k = 0; k < iterations; k++) {
    const next: Pt[] = []
    for (let i = 0; i < cur.length; i++) {
      const a = cur[i]
      const b = cur[(i + 1) % cur.length]
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25])
      next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75])
    }
    cur = next
  }
  return cur
}

/** 좌우 대칭 다각형: 왼쪽 절반 점들을 가운데 축(cx)으로 뒤집어 이어 붙인다 */
export function mirrorPoly(left: readonly Pt[], cx: number): Pt[] {
  const right = [...left].reverse().map(([x, y]) => [2 * cx - x, y] as Pt)
  return [...left, ...right]
}

function orInto(dst: Mask, src: Mask): void {
  for (let i = 0; i < dst.length; i++) if (src[i]) dst[i] = 1
}

export function union(...ms: Mask[]): Mask {
  const out = emptyMask()
  for (const m of ms) orInto(out, m)
  return out
}

export function inter(a: Mask, b: Mask): Mask {
  const out = emptyMask()
  for (let i = 0; i < out.length; i++) out[i] = a[i] & b[i]
  return out
}

export function minus(a: Mask, b: Mask): Mask {
  const out = emptyMask()
  for (let i = 0; i < out.length; i++) out[i] = a[i] && !b[i] ? 1 : 0
  return out
}

export function shift(m: Mask, dx: number, dy: number): Mask {
  const out = emptyMask()
  for (let y = 0; y < H; y++) {
    const sy = y - dy
    if (sy < 0 || sy >= H) continue
    for (let x = 0; x < W; x++) {
      const sx = x - dx
      if (sx >= 0 && sx < W && m[sy * W + sx]) out[y * W + x] = 1
    }
  }
  return out
}

/** 가로·세로 범위로 자르기 */
export function clip(m: Mask, x0: number, y0: number, x1: number, y1: number): Mask {
  const out = emptyMask()
  for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) out[y * W + x] = m[y * W + x]
  }
  return out
}

/** (dx,dy) 방향으로 n칸 안에 마스크 바깥이 있는 칸 = 그쪽을 향한 가장자리 띠 */
export function band(m: Mask, dx: number, dy: number, n = 1): Mask {
  const out = emptyMask()
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!m[y * W + x]) continue
      for (let k = 1; k <= n; k++) {
        const nx = x + dx * k
        const ny = y + dy * k
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || !m[ny * W + nx]) {
          out[y * W + x] = 1
          break
        }
      }
    }
  }
  return out
}

export function count(m: Mask): number {
  let n = 0
  for (let i = 0; i < m.length; i++) n += m[i]
  return n
}

// ---------- 색 ----------

export function rgb(hex: string): number {
  const n = hex.replace('#', '')
  const full = n.length === 3 ? n.split('').map((c) => c + c).join('') : n
  return parseInt(full, 16)
}

function mixNum(a: number, b: number, t: number): number {
  const ch = (p: number, s: number) => (p >> s) & 255
  const m = (s: number) => Math.round(ch(a, s) * (1 - t) + ch(b, s) * t)
  return (m(16) << 16) | (m(8) << 8) | m(0)
}

/** 색·알파·깊이 버퍼 */
export class Layer {
  readonly col = new Int32Array(W * H)
  readonly alpha = new Uint8Array(W * H)
  readonly dep = new Int8Array(W * H).fill(-1)

  /** 불투명하게 칠하고 깊이를 기록 */
  fill(m: Mask, color: string, depth: number): void {
    const c = rgb(color)
    for (let i = 0; i < m.length; i++) {
      if (!m[i]) continue
      this.col[i] = c
      this.alpha[i] = 255
      this.dep[i] = depth
    }
  }

  /** 이미 칠해진 칸 위에만 색을 바꾼다 (깊이 유지). depth를 주면 그 깊이 칸에만 */
  paint(m: Mask, color: string, depth?: number): void {
    const c = rgb(color)
    for (let i = 0; i < m.length; i++) {
      if (!m[i] || this.alpha[i] !== 255) continue
      if (depth !== undefined && this.dep[i] !== depth) continue
      this.col[i] = c
    }
  }

  /** 빈칸에만 반투명 그림자 (카운터에 드리운 팔 그림자 등) */
  shadow(m: Mask, color: string, alpha: number): void {
    const c = rgb(color)
    for (let i = 0; i < m.length; i++) {
      if (!m[i] || this.alpha[i]) continue
      this.col[i] = c
      this.alpha[i] = alpha
    }
  }

  /** 지금 특정 깊이인 칸들의 마스크 */
  region(depth: number): Mask {
    const out = emptyMask()
    for (let i = 0; i < out.length; i++) out[i] = this.alpha[i] === 255 && this.dep[i] === depth ? 1 : 0
    return out
  }

  /** 픽셀 하나 (얼굴 부품용). depth를 주면 그 깊이 칸에만 */
  px(x: number, y: number, color: string, depth?: number): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return
    const i = y * W + x
    if (depth !== undefined && (this.alpha[i] !== 255 || this.dep[i] !== depth)) return
    this.col[i] = rgb(color)
    this.alpha[i] = 255
    if (depth === undefined && this.dep[i] < 0) this.dep[i] = 99
  }

  /**
   * 색 외곽선: 바깥(빈칸)과 닿은 칸은 진하게, 더 뒤쪽 깊이와 닿은 칸은 조금 진하게.
   * 자기 색을 외곽선 색 쪽으로 섞어서, 부위마다 다른 "색 있는 외곽선"이 된다.
   * openBelowY: 이 줄 아래와 닿는 깊이 maxOpenDepth 이하 칸은 외곽선을 두르지 않는다 (카운터에 가려지는 몸통 아랫단)
   */
  outline(ink: string, outer = 0.62, inner = 0.42, openBelowY = H, maxOpenDepth = -1): void {
    const k = rgb(ink)
    const next = new Int32Array(this.col)
    const nb = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x
        if (this.alpha[i] !== 255) continue
        const d = this.dep[i]
        let edge = 0
        for (const [dx, dy] of nb) {
          const nx = x + dx
          const ny = y + dy
          if (ny >= openBelowY && d <= maxOpenDepth) continue
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
          const j = ny * W + nx
          if (this.alpha[j] !== 255) {
            edge = 2
            break
          }
          if (this.dep[j] < d) edge = 1
        }
        if (edge) next[i] = mixNum(this.col[i], k, edge === 2 ? outer : inner)
      }
    }
    this.col.set(next)
  }

  /** RGBA 바이트 배열 (ImageData용) */
  toRGBA(): Uint8ClampedArray<ArrayBuffer> {
    const out = new Uint8ClampedArray(W * H * 4)
    for (let i = 0; i < W * H; i++) {
      const c = this.col[i]
      out[i * 4] = (c >> 16) & 255
      out[i * 4 + 1] = (c >> 8) & 255
      out[i * 4 + 2] = c & 255
      out[i * 4 + 3] = this.alpha[i]
    }
    return out
  }
}
