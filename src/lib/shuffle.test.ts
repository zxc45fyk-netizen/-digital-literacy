import { describe, expect, it } from 'vitest'
import { BUILTIN_QUESTIONS } from '../data/questions'
import { pickQuestions, seededRng, shuffle } from './shuffle'

describe('shuffle', () => {
  it('원본을 바꾸지 않고 같은 원소를 모두 담는다', () => {
    const src = [1, 2, 3, 4, 5, 6, 7, 8]
    const out = shuffle(src, seededRng('a'))
    expect(src).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect([...out].sort((a, b) => a - b)).toEqual(src)
  })

  it('같은 시드면 같은 순서', () => {
    expect(shuffle([1, 2, 3, 4, 5], seededRng('x'))).toEqual(shuffle([1, 2, 3, 4, 5], seededRng('x')))
  })
})

describe('pickQuestions', () => {
  it('요청한 수만큼 중복 없이 뽑는다', () => {
    for (let s = 0; s < 30; s++) {
      const picked = pickQuestions(BUILTIN_QUESTIONS, 20, ['sns', 'account', 'phishing', 'fraud', 'etiquette'], seededRng(`s${s}`))
      expect(picked).toHaveLength(20)
      expect(new Set(picked.map((q) => q.id)).size).toBe(20)
    }
  })

  it('켜진 카테고리에서만 뽑는다', () => {
    const picked = pickQuestions(BUILTIN_QUESTIONS, 10, ['fraud'], seededRng('f'))
    expect(picked.every((q) => q.category === 'fraud')).toBe(true)
  })

  it('남은 문항보다 많이 요청하면 있는 만큼만', () => {
    const picked = pickQuestions(BUILTIN_QUESTIONS.slice(0, 4), 10, ['sns'], seededRng('few'))
    expect(picked).toHaveLength(4)
  })

  it('같은 손님이 연달아 나오지 않는다', () => {
    for (let s = 0; s < 500; s++) {
      const picked = pickQuestions(BUILTIN_QUESTIONS, 10, ['sns', 'account', 'phishing', 'fraud', 'etiquette'], seededRng(`c${s}`))
      for (let i = 1; i < picked.length; i++) {
        expect(picked[i].customerId).not.toBe(picked[i - 1].customerId)
      }
    }
  })
})
