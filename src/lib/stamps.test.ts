import { describe, expect, it } from 'vitest'
import type { AnswerLog, CategoryId, PlayRecord } from '../types'
import { encouragement, stampsFor } from './stamps'

function rec(results: [CategoryId, boolean][]): PlayRecord {
  const answers: AnswerLog[] = results.map(([category, ok], i) => ({
    questionId: `Q-${i}`,
    questionTitle: `문항 ${i}`,
    category,
    firstTryCorrect: ok,
    attempts: [],
    hintUsed: false,
    brewAttempts: 1,
    tip: '',
  }))
  return {
    id: 'r',
    studentName: '하늘',
    startedAt: '',
    finishedAt: '',
    difficulty: 'low',
    questionCount: answers.length,
    score: answers.filter((a) => a.firstTryCorrect).length,
    hintCount: 0,
    answers,
  }
}

describe('스탬프', () => {
  it('도와준 손님마다 도장 하나, 첫 시도 정답은 금색', () => {
    const s = stampsFor(rec([['sns', true], ['phishing', false]]))
    expect(s).toHaveLength(2)
    expect(s[0].gold).toBe(true)
    expect(s[1].gold).toBe(false)
    expect(s[1].label).toBe('수상한 링크 막음')
  })
})

describe('격려 메시지', () => {
  it('결과와 상관없이 비난하지 않고 이름을 불러 준다', () => {
    for (const r of [rec([['sns', true]]), rec([['sns', true], ['fraud', false]]), rec([['sns', false], ['fraud', false], ['etiquette', false]])]) {
      const m = encouragement(r)
      expect(m).toContain('하늘 사장님')
      expect(m).not.toMatch(/틀렸|실패|못했|아쉽/)
    }
  })
})
