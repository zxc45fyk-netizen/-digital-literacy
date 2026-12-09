import { describe, expect, it } from 'vitest'
import { DRINKS, getDrink } from '../data/drinks'
import { brewMistakeLine, firstWrongStep, liquidOf, MAX_TOPPINGS, toggleIngredient } from './brewing'

describe('toggleIngredient', () => {
  it('베이스는 하나만: 다른 베이스를 누르면 바꿔 담는다', () => {
    expect(toggleIngredient(['milk'], 'soda')).toEqual(['soda'])
  })

  it('시럽·파우더도 하나만', () => {
    expect(toggleIngredient(['milk', 'choco'], 'matcha')).toEqual(['milk', 'matcha'])
  })

  it('같은 재료를 다시 누르면 뺀다', () => {
    expect(toggleIngredient(['milk', 'choco'], 'choco')).toEqual(['milk'])
  })

  it(`토핑은 여러 개, 최대 ${MAX_TOPPINGS}개`, () => {
    const a = toggleIngredient(['milk'], 'whip')
    const b = toggleIngredient(a, 'ice')
    expect(b).toEqual(['milk', 'whip', 'ice'])
    const c = toggleIngredient(b, 'marshmallow')
    expect(c).toBe(b)
  })
})

describe('레시피 확인', () => {
  const drink = getDrink('strawberry-latte') // 우유 + 딸기 + 휘핑크림

  it('맞게 만들면 손님 말 없음, 고칠 단계 없음', () => {
    expect(brewMistakeLine(['whip', 'strawberry', 'milk'], drink)).toBeNull()
    expect(firstWrongStep(['milk', 'strawberry', 'whip'], drink)).toBe(-1)
  })

  it('빠진 것과 더 들어간 것을 조사까지 맞춰 알려준다', () => {
    const line = brewMistakeLine(['soda', 'strawberry'], drink)!
    expect(line).toContain('우유, 휘핑크림이 빠졌어요')
    expect(line).toContain('탄산수는 안 넣어도 돼요')
    expect(line).toContain('괜찮아요')
  })

  it('틀린 첫 단계로 돌아간다', () => {
    expect(firstWrongStep(['milk', 'choco', 'whip'], drink)).toBe(1)
    expect(firstWrongStep(['milk', 'strawberry'], drink)).toBe(2)
    expect(firstWrongStep(['water', 'strawberry', 'whip'], drink)).toBe(0)
  })

  it('모든 메뉴는 이 미니게임 규칙으로 만들 수 있다 (베이스 1개, 시럽 0~1개, 토핑 최대 2개)', () => {
    for (const d of DRINKS) {
      let cup: typeof d.ingredients = []
      for (const i of d.ingredients) cup = toggleIngredient(cup, i)
      expect(brewMistakeLine(cup, d), d.name).toBeNull()
    }
  })
})

describe('liquidOf', () => {
  it('베이스 + 시럽이면 섞인 색으로 더 높이 차오른다', () => {
    const base = liquidOf(['milk'])
    const mixed = liquidOf(['milk', 'choco'])
    expect(mixed.level).toBeGreaterThan(base.level)
    expect(mixed.color).not.toBe(base.color)
    expect(mixed.syrup).toBeTruthy()
  })

  it('빈 컵', () => {
    expect(liquidOf([]).level).toBe(0)
  })
})
