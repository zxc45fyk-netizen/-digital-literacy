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
  sanitizeOverrides,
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
  it('손님 수를 1~10으로 맞추고 기본값은 3명', () => {
    expect(sanitizeSettings({}).questionCount).toBe(3)
    expect(sanitizeSettings({ questionCount: 0 }).questionCount).toBe(1)
    expect(sanitizeSettings({ questionCount: 99 }).questionCount).toBe(10)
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

describe('sanitizeOverrides (5단계 상담으로 바뀌기 전 변경분 정리)', () => {
  it('단계가 없는 예전 수정본은 버리고, 추가 상담에는 기본 단계를 채운다', () => {
    const q = BUILTIN_QUESTIONS[0]
    const { steps: _drop, ...old } = q
    void _drop
    const o = sanitizeOverrides({
      edited: { [q.id]: old as never, 'SNS-002': BUILTIN_QUESTIONS[1] },
      hidden: ['SNS-003'],
      custom: [{ ...old, id: 'CUS-001' } as never, 'x' as never],
    })
    expect(Object.keys(o.edited)).toEqual(['SNS-002'])
    expect(o.hidden).toEqual(['SNS-003'])
    expect(o.custom).toHaveLength(1)
    expect(o.custom[0].steps).toHaveLength(4)
  })

  it('백업을 불러올 때도 정리한다', () => {
    const q = BUILTIN_QUESTIONS[0]
    const { steps: _drop, ...old } = q
    void _drop
    const b = makeBackup(DEFAULT_SETTINGS, defaultA11y(), [], { edited: { [q.id]: old as never }, hidden: [], custom: [] })
    expect(Object.keys(parseBackup(JSON.stringify(b))!.questionOverrides.edited)).toEqual([])
  })
})
