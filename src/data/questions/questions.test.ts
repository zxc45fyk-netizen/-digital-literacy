import { describe, expect, it } from 'vitest'
import { CATEGORY_IDS } from '../../types'
import { matchAnswer } from '../../lib/answerMatcher'
import { stepChoices } from '../../lib/consult'
import { validateQuestion } from '../../lib/questionBank'
import { STEP_COUNT, defaultSteps } from './builder'
import { BUILTIN_QUESTIONS } from './index'

describe('기본 문제은행 무결성', () => {
  it('상담 50개, 카테고리당 10개 (상담마다 5단계 = 250문항)', () => {
    expect(BUILTIN_QUESTIONS).toHaveLength(50)
    for (const c of CATEGORY_IDS) {
      expect(BUILTIN_QUESTIONS.filter((q) => q.category === c)).toHaveLength(10)
    }
    const total = BUILTIN_QUESTIONS.reduce((n, q) => n + q.steps.length + 1, 0)
    expect(total).toBe(250)
  })

  it('손님 10명이 고르게 (한 명당 5번) 나온다', () => {
    const count = new Map<string, number>()
    for (const q of BUILTIN_QUESTIONS) count.set(q.customerId, (count.get(q.customerId) ?? 0) + 1)
    expect([...count.values()]).toEqual(Array(10).fill(5))
  })

  it('ID가 중복되지 않는다', () => {
    const ids = BUILTIN_QUESTIONS.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('제목과 고민 이야기가 서로 겹치지 않는다', () => {
    expect(new Set(BUILTIN_QUESTIONS.map((q) => q.title)).size).toBe(50)
    expect(new Set(BUILTIN_QUESTIONS.map((q) => q.story)).size).toBe(50)
  })

  it('손님 대답과 상담 노트가 상담끼리 겹치지 않는다', () => {
    const replies = BUILTIN_QUESTIONS.flatMap((q) => q.steps.map((st) => st.reply))
    expect(new Set(replies).size).toBe(replies.length)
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

describe('5단계 상담 (1~4단계 질문 → 5단계 해결 방법)', () => {
  it.each(BUILTIN_QUESTIONS.map((q) => [q.id, q] as const))('%s', (_id, q) => {
    expect(q.steps).toHaveLength(STEP_COUNT - 1)
    q.steps.forEach((st, i) => {
      const where = `${q.id} ${i + 1}단계`
      // 선택지 순서: [정답, 헷갈리는 오답, 분명한 오답]
      expect(st.choices.map((c) => c.correct), where).toEqual([true, false, false])
      for (const c of st.choices) {
        expect(c.text.trim(), where).toBeTruthy()
        expect(c.explanation.trim(), where).toBeTruthy()
      }
      expect(new Set(st.choices.map((c) => c.text)).size, where).toBe(3)
      for (const v of [st.prompt, st.reply, st.point, st.hint]) expect(v.trim(), where).toBeTruthy()
      // 손님 대답은 고민 이야기를 그대로 되풀이하지 않는다 (새 정보를 알려 준다)
      expect(st.reply, where).not.toBe(q.story)
    })
    // 4단계 대답은 마지막 해결 방법 질문으로 이어진다 (손님이 무엇을 할지 묻는다)
    expect(q.steps[3].reply, q.id).toMatch(/\?$/)
  })

  it('하 난이도는 정답과 분명한 오답 2개, 중·상은 3개를 보여 준다', () => {
    const q = BUILTIN_QUESTIONS[0]
    for (let i = 0; i < 4; i++) {
      const low = stepChoices(q, i, 'low')
      expect(low).toHaveLength(2)
      expect(low.filter((c) => c.correct)).toHaveLength(1)
      expect(low[1]).toBe(q.steps[i].choices[2])
      expect(stepChoices(q, i, 'mid')).toHaveLength(3)
      expect(stepChoices(q, i, 'high')).toHaveLength(3)
    }
  })

  it('새 상담 기본 단계도 검증을 통과한다', () => {
    const q = { ...BUILTIN_QUESTIONS[0], id: 'CUS-001', steps: defaultSteps() }
    expect(validateQuestion(q).filter((i) => i.level === 'error')).toEqual([])
  })

  it('단계가 모자라거나 정답 자리가 틀리면 저장할 수 없다', () => {
    const base = BUILTIN_QUESTIONS[0]
    const short = { ...base, steps: base.steps.slice(0, 3) }
    expect(validateQuestion(short).some((i) => i.level === 'error')).toBe(true)
    const [first, ...rest] = base.steps
    const swapped = { ...base, steps: [{ ...first, choices: [first.choices[1], first.choices[0], first.choices[2]] as typeof first.choices }, ...rest] }
    expect(validateQuestion(swapped).some((i) => i.message.includes('첫 번째 선택지만 정답'))).toBe(true)
    const noReply = { ...base, steps: [{ ...first, reply: ' ' }, ...rest] }
    expect(validateQuestion(noReply).some((i) => i.message.includes('손님 대답'))).toBe(true)
  })
})
