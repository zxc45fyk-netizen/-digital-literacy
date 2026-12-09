// 기본 문제은행 + 교사 변경분(overrides)을 합쳐 실제 사용할 문제 목록을 만든다.
import type { CategoryId, Question, QuestionOverrides } from '../types'
import { CATEGORY_IDS } from '../types'
import { CUSTOMER_MAP } from '../data/customers'
import { DRINK_MAP } from '../data/drinks'
import { STEP_COUNT, STEP_LABELS } from '../data/questions/builder'

export interface BankEntry {
  question: Question
  status: 'builtin' | 'edited' | 'custom'
  hidden: boolean
}

export function listBank(builtin: Question[], o: QuestionOverrides): BankEntry[] {
  const hidden = new Set(o.hidden)
  const entries: BankEntry[] = builtin.map((q) => {
    const edited = o.edited[q.id]
    return {
      question: edited ?? q,
      status: edited ? 'edited' : 'builtin',
      hidden: hidden.has(q.id),
    }
  })
  for (const q of o.custom)
    entries.push({
      question: { ...q, source: 'custom' },
      status: 'custom',
      hidden: false,
    })
  return entries
}

export function activeBank(builtin: Question[], o: QuestionOverrides): Question[] {
  return listBank(builtin, o)
    .filter((e) => !e.hidden)
    .map((e) => e.question)
}

export function nextCustomId(o: QuestionOverrides): string {
  const nums = o.custom.map((q) => Number(q.id.replace(/^CUS-/, ''))).filter((n) => Number.isFinite(n))
  const next = (nums.length ? Math.max(...nums) : 0) + 1
  return `CUS-${String(next).padStart(3, '0')}`
}

export interface ValidationIssue {
  level: 'error' | 'warning'
  message: string
}

/** 문항 검증: error가 하나라도 있으면 저장 불가 */
export function validateQuestion(q: Question): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const err = (message: string) => issues.push({ level: 'error', message })
  const warn = (message: string) => issues.push({ level: 'warning', message })

  if (!CATEGORY_IDS.includes(q.category as CategoryId)) err('카테고리가 올바르지 않아요.')
  const required: [string, string][] = [
    [q.title, '제목'],
    [q.orderLine, '주문 대사'],
    [q.story, '고민 이야기'],
    [q.easyStory, '쉬운 말 고민 이야기'],
    [q.question, '상담 질문'],
    [q.easyQuestion, '쉬운 말 질문'],
    [q.hint, '힌트'],
    [q.correctFeedback, '정답 피드백'],
    [q.tip, '핵심 한 줄'],
    [q.high?.prompt, '주관식 질문'],
    [q.high?.modelAnswer, '모범 답안'],
  ]
  for (const [v, label] of required) if (!v || !v.trim()) err(`${label}을(를) 입력해 주세요.`)

  if (!CUSTOMER_MAP[q.customerId]) err('손님 캐릭터를 골라 주세요.')
  if (!DRINK_MAP[q.drinkId]) err('음료를 골라 주세요.')

  const checkChoices = (choices: { text: string; correct: boolean; explanation: string }[], n: number, label: string) => {
    if (!Array.isArray(choices) || choices.length !== n) {
      err(`${label} 선택지는 ${n}개여야 해요.`)
      return
    }
    if (choices.filter((c) => c.correct).length !== 1) err(`${label} 선택지 중 정답은 정확히 1개여야 해요.`)
    choices.forEach((c, i) => {
      if (!c.text?.trim()) err(`${label} ${i + 1}번 선택지 문장을 입력해 주세요.`)
      if (!c.explanation?.trim()) err(`${label} ${i + 1}번 선택지 설명을 입력해 주세요.`)
    })
  }
  checkChoices(q.low?.choices, 2, '하 난이도')
  checkChoices(q.mid?.choices, 3, '중 난이도')

  // 상담 1~4단계: 선택지 3개는 [정답, 헷갈리는 오답, 분명한 오답] 순서로 고정
  if (!Array.isArray(q.steps) || q.steps.length !== STEP_COUNT - 1) {
    err(`상담 단계는 ${STEP_COUNT - 1}개(1~4단계)여야 해요.`)
  } else {
    q.steps.forEach((s, i) => {
      const label = `${i + 1}단계(${STEP_LABELS[i]})`
      if (!s.prompt?.trim()) err(`${label} 사장님 생각을 묻는 문장을 입력해 주세요.`)
      if (!s.reply?.trim()) err(`${label} 손님 대답을 입력해 주세요.`)
      if (!s.point?.trim()) err(`${label} 상담 노트를 입력해 주세요.`)
      if (!s.hint?.trim()) err(`${label} 힌트를 입력해 주세요.`)
      checkChoices(s.choices, 3, label)
      if (Array.isArray(s.choices) && s.choices.length === 3 && !(s.choices[0].correct && !s.choices[1].correct && !s.choices[2].correct)) {
        err(`${label} 첫 번째 선택지만 정답이어야 해요.`)
      }
    })
  }

  const keys = (q.high?.acceptedKeywords ?? []).filter((k) => k.trim())
  if (keys.length === 0) err('주관식 인정 키워드를 1개 이상 입력해 주세요.')
  else if (keys.length < 5) warn('주관식 인정 키워드는 5개 이상을 권장해요. (동의어, 줄임말, 활용형)')

  return issues
}

export function hasErrors(issues: ValidationIssue[]): boolean {
  return issues.some((i) => i.level === 'error')
}
