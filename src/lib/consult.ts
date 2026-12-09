// 5단계 상담 진행에 쓰는 작은 규칙
import type { Choice, Difficulty, Question } from '../types'

/** 1~4단계 선택지: 하 난이도는 정답과 분명한 오답, 중·상 난이도는 헷갈리는 오답까지 세 개 */
export function stepChoices(question: Question, step: number, difficulty: Difficulty): Choice[] {
  const [ok, trap, bad] = question.steps[step].choices
  return difficulty === 'low' ? [ok, bad] : [ok, trap, bad]
}
