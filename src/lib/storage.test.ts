import { describe, expect, it } from 'vitest'
import type { PlayRecord, QuestionOverrides } from '../types'
import { BUILTIN_QUESTIONS } from '../data/questions'
import {
  DEFAULT_SETTINGS,
  EMPTY_OVERRIDES,
  defaultA11y,
  makeBackup,
  mergeOverrides,
  mergeRecords,
  parseBackup,
  sanitizeSettings,
} from './storage'

function rec(id: string, startedAt: string): PlayRecord {
  return {
    id,
    studentName: '하늘',
    startedAt,
    finishedAt: startedAt,
    difficulty: 'low',
    questionCount: 3,
    score: 2,
    hintCount: 0,
    answers: [],
  }
}

describe('sanitizeSettings', () => {
  it('문항 수를 3~20으로 맞춘다', () => {
    expect(sanitizeSettings({ questionCount: 1 }).questionCount).toBe(3)
    expect(sanitizeSettings({ questionCount: 99 }).questionCount).toBe(20)
  })

  it('미니게임 건너뛰기는 true일 때만 켜진다', () => {
    expect(sanitizeSettings({}).skipBrewing).toBe(false)
    expect(sanitizeSettings({ skipBrewing: 'yes' as never }).skipBrewing).toBe(false)
    expect(sanitizeSettings({ skipBrewing: true }).skipBrewing).toBe(true)
  })

  it('잘못된 난이도·빈 카테고리는 기본값으로', () => {
    const s = sanitizeSettings({ difficulty: 'hard' as never, categories: [] })
    expect(s.difficulty).toBe('low')
    expect(s.categories).toHaveLength(5)
  })
})

describe('백업', () => {
  it('만든 백업을 그대로 읽을 수 있다', () => {
    const b = makeBackup(DEFAULT_SETTINGS, defaultA11y(), [rec('r1', '2026-01-01')], EMPTY_OVERRIDES)
    const parsed = parseBackup(JSON.stringify(b))
    expect(parsed?.records).toHaveLength(1)
  })

  it('형식이 틀린 파일은 거절한다', () => {
    expect(parseBackup('이건 JSON이 아니에요')).toBeNull()
    expect(parseBackup(JSON.stringify({ app: 'other' }))).toBeNull()
    const b = makeBackup(DEFAULT_SETTINGS, defaultA11y(), [], EMPTY_OVERRIDES)
    expect(parseBackup(JSON.stringify({ ...b, schemaVersion: 99 }))).toBeNull()
    expect(parseBackup(JSON.stringify({ ...b, records: 'x' }))).toBeNull()
  })

  it('기록 합치기: 같은 ID는 하나로, 최근 순 정렬', () => {
    const merged = mergeRecords([rec('a', '2026-01-01'), rec('b', '2026-01-03')], [rec('a', '2026-01-01'), rec('c', '2026-01-02')])
    expect(merged.map((r) => r.id)).toEqual(['b', 'c', 'a'])
  })

  it('문제은행 변경분 합치기', () => {
    const q = BUILTIN_QUESTIONS[0]
    const a: QuestionOverrides = { edited: { [q.id]: q }, hidden: ['SNS-002'], custom: [{ ...q, id: 'CUS-001' }] }
    const b: QuestionOverrides = { edited: {}, hidden: ['SNS-002', 'SNS-003'], custom: [{ ...q, id: 'CUS-001', title: '새 제목' }] }
    const m = mergeOverrides(a, b)
    expect(Object.keys(m.edited)).toEqual([q.id])
    expect(m.hidden).toEqual(['SNS-002', 'SNS-003'])
    expect(m.custom).toHaveLength(1)
    expect(m.custom[0].title).toBe('새 제목')
  })
})
