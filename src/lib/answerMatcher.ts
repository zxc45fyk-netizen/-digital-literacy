// 주관식(상 난이도) 정답 판정: 정규화 → 거부 키워드 → 핵심어 포함 → 레벤슈타인 오타 허용

export type MatchReason = 'empty' | 'exact' | 'contains' | 'typo' | 'rejected' | 'nomatch'

export interface MatchResult {
  correct: boolean
  reason: MatchReason
  matchedKeyword?: string
  rejectedKeyword?: string
}

/** 공백·특수문자를 모두 지우고 소문자로 바꾼다. 한글 음절, 영문, 숫자만 남긴다. */
export function normalize(input: string): string {
  return input
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^0-9a-z가-힣]/g, '')
}

/** 음절(코드 포인트) 단위 레벤슈타인 거리 */
export function levenshtein(a: string, b: string): number {
  const s = Array.from(a)
  const t = Array.from(b)
  if (s.length === 0) return t.length
  if (t.length === 0) return s.length
  let prev = Array.from({ length: t.length + 1 }, (_, i) => i)
  for (let i = 1; i <= s.length; i++) {
    const cur = [i]
    for (let j = 1; j <= t.length; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
    }
    prev = cur
  }
  return prev[t.length]
}

/** 한글 음절을 자모(초성·중성·종성)로 풀어 쓴다. '호' → 'ㅎㅗ', '효' → 'ㅎㅛ' */
export function toJamo(text: string): string {
  let out = ''
  for (const ch of text) {
    const code = ch.codePointAt(0)!
    if (code >= 0xac00 && code <= 0xd7a3) {
      const idx = code - 0xac00
      out += String.fromCharCode(0x1100 + Math.floor(idx / 588), 0x1161 + Math.floor((idx % 588) / 28))
      const t = idx % 28
      if (t) out += String.fromCharCode(0x11a7 + t)
    } else {
      out += ch
    }
  }
  return out
}

// 부정 표현이 든 키워드는 한 끗 차이로 뜻이 뒤집힌다 ('안보내' ↔ '만보내')
const NEGATION_SYLLABLES = /[안않못말마]/

/**
 * 오타 허용 기준: 4글자 이상 키워드에서 "자모 1개" 차이까지만 인정한다.
 * - '비밀번효' → '비밀번호' (ㅛ↔ㅗ, 자모 1개) 인정
 * - '페스워드' → '패스워드' (ㅔ↔ㅐ) 인정
 * - '위치를공' ↔ '위치를끄'처럼 음절이 통째로 바뀌면 불인정
 * - 3글자 이하 키워드('신고', '위치빼')와 부정어가 든 키워드('안보내')는 정확히 일치해야 함
 */
export function typoTolerance(keyword: string): number {
  if (NEGATION_SYLLABLES.test(keyword)) return 0
  return Array.from(keyword).length >= 4 ? 1 : 0
}

/** 입력 안에 키워드가 (오타 허용 범위 내로) 들어 있는지 */
export function fuzzyIncludes(text: string, keyword: string): 'exact' | 'typo' | null {
  if (!keyword) return null
  if (text.includes(keyword)) return 'exact'
  const tol = typoTolerance(keyword)
  if (tol === 0) return null
  const chars = Array.from(text)
  const k = Array.from(keyword).length
  if (chars.length < k) return null
  const kwJamo = toJamo(keyword)
  // 같은 음절 수의 구간만 비교한다. (자모 1개 차이로는 음절이 늘거나 줄 수 없음)
  for (let i = 0; i + k <= chars.length; i++) {
    const sub = chars.slice(i, i + k).join('')
    if (levenshtein(toJamo(sub), kwJamo) <= tol) return 'typo'
  }
  return null
}

// 위험 행동 낱말 바로 뒤에 오면 "하지 않는다"는 뜻이 되는 말
const NEGATION_AFTER = ['안', '않', '지않', '지마', '지말', '면안', '지도않', '면절대', '금지', '하지않', '하지마', '하지말', '기전']
const NEGATION_WINDOW = ['지않', '지마', '지말', '면안', '지도않', '금지']
// 위험 행동 낱말 바로 앞에 오면 부정이 되는 말
const NEGATION_BEFORE = ['안', '못', '절대안']
// 믿을 수 있는 어른·기관"에게" 알린다/보낸다는 올바른 행동이므로 거부하지 않는다.
// '엄마 카드 번호를 넣어요'처럼 조사 없이 쓰이면 예외가 아니다.
export const TRUSTED_WORDS = ['어른', '선생님', '쌤', '부모님', '부모', '엄마', '아빠', '보호자', '담임', '경찰', '112', '118', '상담', '가족', '할머니', '할아버지', '고객센터', '은행']
const TRUSTED_PARTICLES = ['께', '에게', '한테', '에', '과', '와', '랑', '이랑', '하고', '님께', '님에게', '님한테']
const TRUSTED_PHRASES = TRUSTED_WORDS.flatMap((w) => TRUSTED_PARTICLES.map((p) => w + p))

function isNegatedOrTrusted(text: string, index: number, keyword: string): boolean {
  const end = index + keyword.length
  const after = text.slice(end, end + 5)
  if (NEGATION_AFTER.some((n) => after.startsWith(n))) return true
  if (NEGATION_WINDOW.some((n) => after.includes(n))) return true
  const before = text.slice(Math.max(0, index - 3), index)
  if (NEGATION_BEFORE.some((n) => before.endsWith(n))) return true
  const wider = text.slice(Math.max(0, index - 8), index)
  if (TRUSTED_PHRASES.some((w) => wider.includes(w))) return true
  return false
}

/** 위험 행동 낱말이 부정 없이 쓰였는지 찾는다 (오타 허용 없이 정확 일치만) */
export function findRejected(text: string, rejectKeywords: string[] = []): string | undefined {
  for (const raw of rejectKeywords) {
    const kw = normalize(raw)
    if (!kw) continue
    let from = 0
    while (true) {
      const idx = text.indexOf(kw, from)
      if (idx === -1) break
      if (!isNegatedOrTrusted(text, idx, kw)) return raw
      from = idx + 1
    }
  }
  return undefined
}

export function matchAnswer(
  input: string,
  acceptedKeywords: string[],
  rejectKeywords: string[] = [],
): MatchResult {
  const text = normalize(input)
  if (!text) return { correct: false, reason: 'empty' }

  const rejected = findRejected(text, rejectKeywords)
  if (rejected) return { correct: false, reason: 'rejected', rejectedKeyword: rejected }

  const keys = acceptedKeywords.map((k) => ({ raw: k, norm: normalize(k) })).filter((k) => k.norm)

  const exact = keys.find((k) => k.norm === text)
  if (exact) return { correct: true, reason: 'exact', matchedKeyword: exact.raw }

  const contains = keys.find((k) => text.includes(k.norm))
  if (contains) return { correct: true, reason: 'contains', matchedKeyword: contains.raw }

  // 긴 키워드부터 오타 검사 (짧은 키워드의 우연한 일치 방지)
  const byLength = [...keys].sort((a, b) => b.norm.length - a.norm.length)
  for (const k of byLength) {
    if (fuzzyIncludes(text, k.norm) === 'typo') {
      return { correct: true, reason: 'typo', matchedKeyword: k.raw }
    }
  }
  return { correct: false, reason: 'nomatch' }
}

export const MATCH_REASON_LABELS: Record<MatchReason, string> = {
  empty: '입력 없음',
  exact: '정확히 일치',
  contains: '핵심어 포함',
  typo: '오타 허용(1글자)',
  rejected: '위험 행동 낱말 포함',
  nomatch: '일치하는 핵심어 없음',
}
