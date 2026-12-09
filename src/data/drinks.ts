import type { Drink, Ingredient, IngredientId } from '../types'

export const INGREDIENTS: Ingredient[] = [
  { id: 'milk', kind: 'base', name: '우유', color: '#f4efe4' },
  { id: 'water', kind: 'base', name: '물', color: '#a9dcf2' },
  { id: 'soda', kind: 'base', name: '탄산수', color: '#d6f3ef' },
  { id: 'choco', kind: 'flavor', name: '초코', color: '#6b3a22' },
  { id: 'strawberry', kind: 'flavor', name: '딸기', color: '#e25b72' },
  { id: 'matcha', kind: 'flavor', name: '녹차', color: '#7fa64a' },
  { id: 'caramel', kind: 'flavor', name: '카라멜', color: '#d98b2b' },
  { id: 'whip', kind: 'topping', name: '휘핑크림', color: '#fffaf0' },
  { id: 'ice', kind: 'topping', name: '얼음', color: '#cdefff' },
  { id: 'marshmallow', kind: 'topping', name: '마시멜로', color: '#ffc7d6' },
]

export const INGREDIENT_MAP: Record<IngredientId, Ingredient> = Object.fromEntries(
  INGREDIENTS.map((i) => [i.id, i]),
) as Record<IngredientId, Ingredient>

export const KIND_LABELS = { base: '베이스', flavor: '재료', topping: '토핑' } as const

export const DRINKS: Drink[] = [
  { id: 'hot-choco-latte', name: '따뜻한 초코라떼', ingredients: ['milk', 'choco', 'marshmallow'] },
  { id: 'strawberry-latte', name: '딸기라떼', ingredients: ['milk', 'strawberry', 'whip'] },
  { id: 'matcha-latte', name: '녹차라떼', ingredients: ['milk', 'matcha'] },
  { id: 'caramel-latte', name: '카라멜라떼', ingredients: ['milk', 'caramel', 'whip'] },
  { id: 'strawberry-ade', name: '딸기에이드', ingredients: ['soda', 'strawberry', 'ice'] },
  { id: 'hot-green-tea', name: '따뜻한 녹차', ingredients: ['water', 'matcha'] },
  { id: 'iced-choco', name: '아이스 초코', ingredients: ['milk', 'choco', 'ice'] },
  { id: 'caramel-soda', name: '카라멜 소다', ingredients: ['soda', 'caramel', 'ice'] },
  { id: 'strawberry-tea', name: '따뜻한 딸기차', ingredients: ['water', 'strawberry'] },
  { id: 'matcha-cream', name: '녹차 크림라떼', ingredients: ['milk', 'matcha', 'whip'] },
  { id: 'hot-cocoa', name: '마시멜로 핫초코', ingredients: ['water', 'choco', 'marshmallow'] },
  { id: 'marshmallow-milk', name: '마시멜로 우유', ingredients: ['milk', 'marshmallow'] },
]

export const DRINK_MAP: Record<string, Drink> = Object.fromEntries(DRINKS.map((d) => [d.id, d]))

export function getDrink(id: string): Drink {
  return DRINK_MAP[id] ?? DRINKS[0]
}

/** 선택한 재료가 레시피와 같은지 비교하고, 빠진 것과 더 들어간 것을 알려준다 */
export function checkRecipe(selected: IngredientId[], drink: Drink) {
  const want = new Set(drink.ingredients)
  const have = new Set(selected)
  const missing = drink.ingredients.filter((i) => !have.has(i))
  const extra = selected.filter((i) => !want.has(i))
  return { ok: missing.length === 0 && extra.length === 0, missing, extra }
}

export function isIced(ingredients: IngredientId[]): boolean {
  return ingredients.includes('ice')
}
