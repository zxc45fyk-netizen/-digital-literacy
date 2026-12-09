import type { Pose } from '../graphics/character/portrait'
import type { RoundPhase } from './CustomerRound'

/**
 * 장면에 맞는 손님 팔 자세
 * - 들어와서 인사할 때·나갈 때: 손 흔들기
 * - 고민 이야기·상담 중 대답: 턱 아래에서 두 손을 맞잡고 걱정하기
 * - 사장님이 질문을 고르는 동안: 턱 괴고 기다리기
 * - 그 밖(주문 뒤, 음료 받기, 감사 인사): 상판에 팔 올리기
 */
export function poseFor(phase: RoundPhase, greeting: boolean): Pose {
  if (phase === 'leaving') return 'wave'
  if (phase === 'order') return greeting ? 'wave' : 'rest'
  if (phase === 'story' || phase === 'reply') return 'clasp'
  if (phase === 'question') return 'chin'
  return 'rest'
}
