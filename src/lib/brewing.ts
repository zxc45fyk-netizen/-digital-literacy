// 음료 제조 미니게임 규칙 (화면과 분리한 순수 함수: 테스트 가능)
import type { Drink, IngredientId, IngredientKind } from '../types'
import { INGREDIENT_MAP, checkRecipe } from '../data/drinks'
import { josa, joinWords } from './korean'

export const BREW_STEPS: { kind: IngredientKind; label: string; guide: string }[] = [
  { kind: 'base', label: '베이스 고르기', guide: '컵에 부을 베이스를 하나 골라요.' },
  { kind: 'flavor', label: '시럽·파우더 넣기', guide: '맛을 내는 시럽이나 파우더를 넣어요. 필요 없으면 넘어가요.' },
  { kind: 'topping', label: '토핑 올리기', guide: '위에 올릴 토핑을 골라요. 필요 없으면 바로 완성해요.' },
]

/** 재료 종류별 보조 이름 (시럽 / 파우더) */
export const INGREDIENT_FORM: Partial<Record<IngredientId, string>> = {
  choco: '파우더',
  matcha: '파우더',
  strawberry: '시럽',
  caramel: '시럽',
}

export const MAX_TOPPINGS = 2

const kindOf = (id: IngredientId) => INGREDIENT_MAP[id].kind

/**
 * 재료 하나를 누르면 컵이 어떻게 바뀌는지.
 * - 베이스, 시럽·파우더: 하나만 (다른 것을 누르면 바꿔 담기, 같은 것을 누르면 빼기)
 * - 토핑: 여러 개 가능(최대 2개), 다시 누르면 빼기
 */
export function toggleIngredient(cup: IngredientId[], id: IngredientId): IngredientId[] {
  if (cup.includes(id)) return cup.filter((x) => x !== id)
  const kind = kindOf(id)
  if (kind === 'topping') {
    const toppings = cup.filter((x) => kindOf(x) === 'topping')
    if (toppings.length >= MAX_TOPPINGS) return cup
    return [...cup, id]
  }
  return [...cup.filter((x) => kindOf(x) !== kind), id]
}

/** 고친 곳으로 바로 돌아갈 수 있도록, 레시피와 다른 첫 단계 번호 (모두 맞으면 -1) */
export function firstWrongStep(cup: IngredientId[], drink: Drink): number {
  const r = checkRecipe(cup, drink)
  if (r.ok) return -1
  const wrong = new Set([...r.missing, ...r.extra].map(kindOf))
  return BREW_STEPS.findIndex((s) => wrong.has(s.kind))
}

/** 레시피와 다를 때 손님이 하는 말: 무엇이 빠졌고 무엇이 더 들어갔는지 구체적으로, 다정하게 */
export function brewMistakeLine(cup: IngredientId[], drink: Drink): string | null {
  const r = checkRecipe(cup, drink)
  if (r.ok) return null
  const parts: string[] = []
  if (r.missing.length) parts.push(`${josa(joinWords(r.missing.map((i) => INGREDIENT_MAP[i].name)), '이', '가')} 빠졌어요`)
  if (r.extra.length) parts.push(`${josa(joinWords(r.extra.map((i) => INGREDIENT_MAP[i].name)), '은', '는')} 안 넣어도 돼요`)
  return `앗, 사장님! ${parts.join('. 그리고 ')}. 괜찮아요, 천천히 다시 만들어 주세요!`
}

/** 컵 그림용: 액체 높이(0~1)와 색 */
export function liquidOf(cup: IngredientId[]): { level: number; color: string | null; syrup: string | null } {
  const base = cup.find((i) => kindOf(i) === 'base')
  const flavor = cup.find((i) => kindOf(i) === 'flavor')
  if (base && flavor) {
    return {
      level: 0.78,
      color: mixHex(INGREDIENT_MAP[base].color, INGREDIENT_MAP[flavor].color, base === 'milk' ? 0.55 : 0.7),
      syrup: INGREDIENT_MAP[flavor].color,
    }
  }
  if (base) return { level: 0.62, color: INGREDIENT_MAP[base].color, syrup: null }
  if (flavor) return { level: 0.16, color: INGREDIENT_MAP[flavor].color, syrup: null }
  return { level: 0, color: null, syrup: null }
}

function mixHex(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16))
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16))
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
