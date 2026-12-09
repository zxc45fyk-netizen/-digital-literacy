import { describe, expect, it } from 'vitest'
import { CATEGORY_IDS } from '../../types'
import { matchAnswer } from '../../lib/answerMatcher'
import { validateQuestion } from '../../lib/questionBank'
import { BUILTIN_QUESTIONS } from './index'

describe('기본 문제은행 무결성', () => {
  it('총 100문항, 카테고리당 20문항', () => {
    expect(BUILTIN_QUESTIONS).toHaveLength(100)
    for (const c of CATEGORY_IDS) {
      expect(BUILTIN_QUESTIONS.filter((q) => q.category === c)).toHaveLength(20)
    }
  })

  it('ID가 중복되지 않는다', () => {
    const ids = BUILTIN_QUESTIONS.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('제목과 고민 이야기가 서로 겹치지 않는다', () => {
    expect(new Set(BUILTIN_QUESTIONS.map((q) => q.title)).size).toBe(100)
    expect(new Set(BUILTIN_QUESTIONS.map((q) => q.story)).size).toBe(100)
  })

  it.each(BUILTIN_QUESTIONS.map((q) => [q.id, q] as const))('%s 검증 통과', (_id, q) => {
    const errors = validateQuestion(q).filter((i) => i.level === 'error')
    expect(errors).toEqual([])
    expect(q.high.acceptedKeywords.length).toBeGreaterThanOrEqual(5)
    expect(q.low.choices).toHaveLength(2)
    expect(q.mid.choices).toHaveLength(3)
    expect(q.high.guideText?.trim()).toBeTruthy()
    // 입력 안내는 쓰는 방법만 알려 주고 모범 답안을 그대로 드러내지 않는다
    expect(q.high.guideText).not.toContain(q.high.modelAnswer)
  })
})

describe('주관식 키워드 품질 (모범답안·정답 선택지는 정답, 오답 선택지는 오답)', () => {
  it.each(BUILTIN_QUESTIONS.map((q) => [q.id, q] as const))('%s', (_id, q) => {
    const { acceptedKeywords, rejectKeywords } = q.high
    const check = (text: string) => matchAnswer(text, acceptedKeywords, rejectKeywords)

    expect(check(q.high.modelAnswer), `모범답안: ${q.high.modelAnswer}`).toMatchObject({ correct: true })
    const right = q.mid.choices.find((c) => c.correct)!
    expect(check(right.text), `정답 선택지: ${right.text}`).toMatchObject({ correct: true })
    for (const wrong of q.mid.choices.filter((c) => !c.correct)) {
      expect(check(wrong.text), `오답 선택지: ${wrong.text}`).toMatchObject({ correct: false })
    }
  })
})
