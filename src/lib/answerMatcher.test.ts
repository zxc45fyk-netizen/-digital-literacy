import { describe, expect, it } from 'vitest'
import { findRejected, levenshtein, matchAnswer, normalize } from './answerMatcher'

const PW = ['비밀번호', '비번', '패스워드', '암호', 'password', 'pw']

describe('normalize', () => {
  it('공백과 특수문자를 모두 지운다', () => {
    expect(normalize(' 비밀 번호!! ')).toBe('비밀번호')
    expect(normalize('Pass-Word')).toBe('password')
    expect(normalize('🔒 2단계 인증?')).toBe('2단계인증')
  })
})

describe('levenshtein', () => {
  it('음절 단위로 거리를 계산한다', () => {
    expect(levenshtein('비밀번호', '비밀번호')).toBe(0)
    expect(levenshtein('비밀번효', '비밀번호')).toBe(1)
    expect(levenshtein('', 'abc')).toBe(3)
    expect(levenshtein('kitten', 'sitting')).toBe(3)
  })
})

describe('matchAnswer', () => {
  it('빈 입력은 오답', () => {
    expect(matchAnswer('   ', PW).reason).toBe('empty')
  })
  it('공백·특수문자를 무시하고 정확히 일치', () => {
    const r = matchAnswer('비밀 번호', PW)
    expect(r.correct).toBe(true)
    expect(r.reason).toBe('exact')
  })
  it('동의어도 인정', () => {
    expect(matchAnswer('비번', PW).correct).toBe(true)
    expect(matchAnswer('PASSWORD', PW).correct).toBe(true)
    expect(matchAnswer('암호', PW).correct).toBe(true)
  })
  it('핵심어가 들어 있으면 인정', () => {
    const r = matchAnswer('비밀번호를 바꿔요', PW)
    expect(r.correct).toBe(true)
    expect(r.reason).toBe('contains')
  })
  it('4글자 이상 키워드는 자모 1개 오타 허용', () => {
    expect(matchAnswer('페스워드', PW).reason).toBe('typo')
    const r = matchAnswer('비밀번효', PW)
    expect(r.correct).toBe(true)
    expect(r.reason).toBe('typo')
    expect(r.matchedKeyword).toBe('비밀번호')
  })
  it('음절이 통째로 바뀌는 차이는 오타로 보지 않는다', () => {
    expect(matchAnswer('위치를 공유해요', ['위치안', '위치를끄', '차단']).correct).toBe(false)
    expect(matchAnswer('잘 누르기', ['안누르']).correct).toBe(false)
  })
  it('부정어가 든 키워드는 오타를 허용하지 않는다', () => {
    expect(matchAnswer('사진만 보내요', ['안보내']).correct).toBe(false)
    expect(matchAnswer('알려주지않기', ['알려주지않']).correct).toBe(true)
  })
  it('2글자 키워드는 오타 불허', () => {
    expect(matchAnswer('신거', ['신고', '차단']).correct).toBe(false)
    expect(matchAnswer('신고', ['신고', '차단']).correct).toBe(true)
  })
  it('글자가 빠진 짧은 창으로 뜻이 뒤집히지 않는다', () => {
    expect(matchAnswer('누르기', ['안누르', '누르지않', '무시']).correct).toBe(false)
  })
  it('관계없는 답은 오답', () => {
    expect(matchAnswer('밥 먹기', PW).reason).toBe('nomatch')
  })
})

describe('거부 키워드', () => {
  const accept = ['비밀번호', '비번', '어른', '선생님', '안알려', '알려주지않']
  const reject = ['알려주', '알려준', '알려줄', '알려줘', '공유해']

  it('위험 행동이 들어 있으면 핵심어가 있어도 오답', () => {
    const r = matchAnswer('비밀번호를 알려준다', accept, reject)
    expect(r.correct).toBe(false)
    expect(r.reason).toBe('rejected')
  })
  it('부정형이면 거부하지 않는다', () => {
    expect(matchAnswer('비밀번호 알려주지 않기', accept, reject).correct).toBe(true)
    expect(matchAnswer('비번은 안 알려줘요', accept, reject).correct).toBe(true)
    expect(matchAnswer('알려주면 안 돼요 비밀번호', accept, reject).correct).toBe(true)
  })
  it('믿을 수 있는 어른에게 알리는 것은 거부하지 않는다', () => {
    expect(matchAnswer('선생님께 알려줘요', accept, reject).correct).toBe(true)
    expect(findRejected(normalize('엄마한테 알려준다'), reject)).toBeUndefined()
  })
  it('어른 낱말이 조사 없이 쓰이면 예외가 아니다', () => {
    expect(findRejected(normalize('엄마 카드 번호를 넣어요'), ['넣어'])).toBe('넣어')
  })
  it('"~하기 전에"는 부정으로 본다', () => {
    expect(findRejected(normalize('돈을 보내기 전에 전화로 확인'), ['돈을보내'])).toBeUndefined()
  })
  it('친구에게 알려주는 것은 거부', () => {
    expect(findRejected(normalize('친구에게 알려준다'), reject)).toBe('알려준')
  })
})
