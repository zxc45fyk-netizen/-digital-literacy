// LocalStorage 저장소. 모든 값은 { schemaVersion, data } 형태로 저장한다.
import type {
  A11ySettings,
  BackupFile,
  PlayRecord,
  QuestionOverrides,
  SessionState,
  Settings,
} from '../types'
import type { Question } from '../types'
import { CATEGORY_IDS } from '../types'
import { defaultSteps } from '../data/questions/builder'

/** 상담 1~4단계 수 (5단계 최종 조언은 따로) */
const CONSULT_STEPS = 4

export const SCHEMA_VERSION = 1 as const

export const KEYS = {
  settings: 'sb:settings',
  a11y: 'sb:a11y',
  session: 'sb:session',
  records: 'sb:records',
  overrides: 'sb:questionOverrides',
} as const

/** 한 번에 맞이할 손님 수 범위 (손님 한 명 = 5단계 상담) */
export const MIN_GUESTS = 1
export const MAX_GUESTS = 10

export const DEFAULT_SETTINGS: Settings = {
  difficulty: 'low',
  questionCount: 3,
  categories: [...CATEGORY_IDS],
  skipBrewing: false,
}

export function defaultA11y(): A11ySettings {
  const reduce =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return {
    autoRead: false,
    easyMode: false,
    readableFont: false,
    fontSize: 'normal',
    speechRate: 0.9,
    textSpeed: 'normal',
    reduceMotion: reduce,
    bgm: true,
    sfx: true,
  }
}

export const EMPTY_OVERRIDES: QuestionOverrides = { edited: {}, hidden: [], custom: [] }

interface Envelope<T> {
  schemaVersion: number
  data: T
}

function getStore(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

export function loadValue<T>(key: string, fallback: T): T {
  const store = getStore()
  if (!store) return fallback
  try {
    const raw = store.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Envelope<T>
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) return fallback
    return parsed.data ?? fallback
  } catch {
    return fallback
  }
}

/** 저장에 실패하면 false (용량 초과, 사생활 보호 모드 등) */
export function saveValue<T>(key: string, data: T): boolean {
  const store = getStore()
  if (!store) return false
  try {
    store.setItem(key, JSON.stringify({ schemaVersion: SCHEMA_VERSION, data } satisfies Envelope<T>))
    return true
  } catch {
    return false
  }
}

export function removeValue(key: string): void {
  try {
    getStore()?.removeItem(key)
  } catch {
    /* 무시 */
  }
}

export function loadSettings(): Settings {
  const s = loadValue<Partial<Settings>>(KEYS.settings, {})
  return sanitizeSettings(s)
}

export function sanitizeSettings(s: Partial<Settings>): Settings {
  const difficulty = s.difficulty === 'mid' || s.difficulty === 'high' ? s.difficulty : 'low'
  const count = Number.isFinite(s.questionCount) ? Math.round(s.questionCount as number) : DEFAULT_SETTINGS.questionCount
  const categories = Array.isArray(s.categories)
    ? CATEGORY_IDS.filter((c) => s.categories!.includes(c))
    : [...CATEGORY_IDS]
  return {
    difficulty,
    questionCount: Math.min(MAX_GUESTS, Math.max(MIN_GUESTS, count)),
    categories: categories.length ? categories : [...CATEGORY_IDS],
    skipBrewing: s.skipBrewing === true,
  }
}

export function loadA11y(): A11ySettings {
  return { ...defaultA11y(), ...loadValue<Partial<A11ySettings>>(KEYS.a11y, {}) }
}

export function loadRecords(): PlayRecord[] {
  const r = loadValue<PlayRecord[]>(KEYS.records, [])
  return Array.isArray(r) ? r : []
}

export function loadOverrides(): QuestionOverrides {
  return sanitizeOverrides(loadValue<Partial<QuestionOverrides>>(KEYS.overrides, {}))
}

/**
 * 문제은행 변경분 정리. 5단계 상담 이전에 저장한 변경분을 안전하게 바꾼다.
 * - 단계(steps)가 없는 기본 문항 수정본은 내용이 바뀐 옛 문항이므로 버린다.
 * - 단계가 없는 교사 추가 문항은 기본 1~4단계를 채워 계속 쓸 수 있게 한다.
 */
export function sanitizeOverrides(o: Partial<QuestionOverrides>): QuestionOverrides {
  const edited: QuestionOverrides['edited'] = {}
  if (o.edited && typeof o.edited === 'object') {
    for (const [id, q] of Object.entries(o.edited)) if (hasSteps(q)) edited[id] = q
  }
  return {
    edited,
    hidden: Array.isArray(o.hidden) ? o.hidden : [],
    custom: Array.isArray(o.custom)
      ? o.custom.filter((q) => q && typeof q === 'object').map((q) => (hasSteps(q) ? q : { ...(q as Question), steps: defaultSteps() }))
      : [],
  }
}

function hasSteps(q: Question | undefined): q is Question {
  return !!q && Array.isArray(q.steps) && q.steps.length === CONSULT_STEPS
}

export function loadSession(): SessionState | null {
  const s = loadValue<SessionState | null>(KEYS.session, null)
  if (!s || !Array.isArray(s.questionIds) || typeof s.index !== 'number') return null
  // 문항 번호 체계가 바뀌기 전(한 문제 한 답 형식)의 세션은 이어하지 않는다
  if (s.format !== 'consult') return null
  return s
}

// ---------- JSON 백업 ----------

export function makeBackup(
  settings: Settings,
  a11y: A11ySettings,
  records: PlayRecord[],
  questionOverrides: QuestionOverrides,
): BackupFile {
  return {
    app: 'secret-brew',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    a11y,
    records,
    questionOverrides,
  }
}

export function parseBackup(text: string): BackupFile | null {
  try {
    const b = JSON.parse(text) as Partial<BackupFile>
    if (!b || b.app !== 'secret-brew' || b.schemaVersion !== SCHEMA_VERSION) return null
    if (!Array.isArray(b.records) || !b.questionOverrides || !b.settings) return null
    const o = b.questionOverrides
    if (typeof o.edited !== 'object' || !Array.isArray(o.hidden) || !Array.isArray(o.custom)) return null
    return { ...(b as BackupFile), questionOverrides: sanitizeOverrides(o) }
  } catch {
    return null
  }
}

/** 기록 합치기: 같은 id는 하나만 남긴다 */
export function mergeRecords(a: PlayRecord[], b: PlayRecord[]): PlayRecord[] {
  const map = new Map<string, PlayRecord>()
  for (const r of [...a, ...b]) map.set(r.id, r)
  return [...map.values()].sort((x, y) => y.startedAt.localeCompare(x.startedAt))
}

export function mergeOverrides(a: QuestionOverrides, b: QuestionOverrides): QuestionOverrides {
  const custom = new Map(a.custom.map((q) => [q.id, q]))
  for (const q of b.custom) custom.set(q.id, q)
  return {
    edited: { ...a.edited, ...b.edited },
    hidden: [...new Set([...a.hidden, ...b.hidden])],
    custom: [...custom.values()],
  }
}

export function downloadText(filename: string, text: string, mime = 'application/json'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function todayStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`
}

export function newId(prefix = 'r'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}
