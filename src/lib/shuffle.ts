import type { CategoryId, Question } from '../types'

export type Rng = () => number

/** Fisher–Yates 셔플 (원본을 바꾸지 않음) */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/** 활성 카테고리에서 count개를 중복 없이 뽑고, 같은 손님이 연달아 나오지 않게 순서를 조정한다. */
export function pickQuestions(
  bank: readonly Question[],
  count: number,
  categories: readonly CategoryId[],
  rng: Rng = Math.random,
): Question[] {
  const pool = bank.filter((q) => categories.includes(q.category))
  const picked = shuffle(pool, rng).slice(0, Math.max(0, Math.min(count, pool.length)))
  return spreadCustomers(picked)
}

/** 같은 손님이 연달아 오지 않게 순서를 바꾼다. 남은 문항이 모두 같은 손님이면 앞쪽 빈자리에 끼워 넣는다. */
function spreadCustomers(items: Question[]): Question[] {
  const rest = [...items]
  const out: Question[] = []
  while (rest.length) {
    const prev = out[out.length - 1]
    const idx = rest.findIndex((q) => !prev || q.customerId !== prev.customerId)
    if (idx !== -1) {
      out.push(rest.splice(idx, 1)[0])
      continue
    }
    const q = rest.shift()!
    const slot = out.findIndex(
      (_, i) => (i === 0 || out[i - 1].customerId !== q.customerId) && out[i].customerId !== q.customerId,
    )
    if (slot === -1) out.push(q)
    else out.splice(slot, 0, q)
  }
  return out
}

/** 문자열 시드로 항상 같은 순서를 내는 간단한 난수 (선택지 순서 고정용) */
export function seededRng(seed: string): Rng {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return () => {
    h += 0x6d2b79f5
    let t = h
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
