// 결과 화면의 "오늘 지킨 개인정보 스탬프"와 격려 메시지 (순수 함수: 테스트 가능)
import type { CategoryId, PlayRecord } from '../types'

export interface Stamp {
  questionId: string
  title: string
  category: CategoryId
  icon: string
  label: string
  /** 첫 시도에 맞혔으면 금색 도장 */
  gold: boolean
}

export const STAMP_STYLE: Record<CategoryId, { icon: string; label: string; ink: string }> = {
  sns: { icon: '📷', label: '내 신상 지킴', ink: '#c0392b' },
  account: { icon: '🔑', label: '계정 지킴', ink: '#2f5d9c' },
  phishing: { icon: '🔗', label: '수상한 링크 막음', ink: '#7a3fa0' },
  fraud: { icon: '🛡', label: '사기 막음', ink: '#2e7d4f' },
  etiquette: { icon: '🤝', label: '친구 정보 지킴', ink: '#b5651d' },
}

export function stampsFor(record: PlayRecord): Stamp[] {
  return record.answers.map((a) => ({
    questionId: a.questionId,
    title: a.questionTitle,
    category: a.category,
    icon: STAMP_STYLE[a.category]?.icon ?? '⭐',
    label: STAMP_STYLE[a.category]?.label ?? '개인정보 지킴',
    gold: a.firstTryCorrect,
  }))
}

/** 오늘 결과에 맞춘 따뜻한 한마디. 어떤 경우에도 비난하지 않고 다음을 기대하게 한다 */
export function encouragement(record: PlayRecord): string {
  const total = record.answers.length
  const first = record.answers.filter((a) => a.firstTryCorrect).length
  const name = record.studentName
  if (total === 0) return `${name} 사장님, 오늘도 카페 문을 열어 줘서 고마워요!`
  if (first === total) {
    return `${name} 사장님, 오늘 찾아온 친구들의 고민을 모두 한 번에 해결했어요! 사장님은 우리 학교 최고의 보안 바리스타예요.`
  }
  if (first * 2 >= total) {
    return `${name} 사장님 덕분에 친구들이 안심하고 돌아갔어요. 헷갈리는 고민도 끝까지 생각해서 해결했어요. 정말 멋져요!`
  }
  return `${name} 사장님, 어려운 고민도 포기하지 않고 끝까지 들어 줬어요. 천천히 생각하는 사장님이 있어서 친구들이 든든했어요. 내일도 함께해요!`
}
