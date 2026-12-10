import { useEffect, useRef, useState } from 'react'
import type { Drink, IngredientId } from '../../types'
import { INGREDIENTS, INGREDIENT_MAP, isIced } from '../../data/drinks'
import { BREW_STEPS, INGREDIENT_FORM, MAX_TOPPINGS, brewMistakeLine, firstWrongStep, toggleIngredient } from '../../lib/brewing'
import { playSfx } from '../../lib/sound'
import { useApp } from '../../context/AppContext'
import { useAutoRead } from '../../hooks/useSpeech'
import { AnimatedCup } from '../graphics/AnimatedCup'
import { PixelSprite } from '../graphics/PixelSprite'
import { ingredientIcon } from '../graphics/drinkSprites'
import { SpeakButton } from '../ui/SpeakButton'

export interface BrewOutcome {
  /** [완성하기]를 누른 횟수 */
  attempts: number
  skipped: boolean
}

interface Props {
  drink: Drink
  /** 레시피와 다르게 만들었을 때 손님이 할 말 */
  onMistake: (line: string) => void
  /** 다시 고치기 시작하면 손님 말풍선을 닫는다 */
  onRetry: () => void
  /** 완성한 음료를 손님에게 건넨다 */
  onServe: (outcome: BrewOutcome) => void
}

const SOUND_FOR: Record<IngredientId, Parameters<typeof playSfx>[0]> = {
  milk: 'pour',
  water: 'pour',
  soda: 'pour',
  choco: 'pour',
  strawberry: 'pour',
  matcha: 'pour',
  caramel: 'pour',
  whip: 'whoosh',
  ice: 'clink',
  marshmallow: 'plop',
}

/**
 * 음료 제조 트레이: 손님이 주문하면 카운터 위로 올라온다.
 * ① 베이스 고르기 → ② 시럽·파우더 넣기 → ③ 토핑 올리기 → 완성 → 손님에게 건네기
 * 손님 얼굴이 가려지지 않도록 화면 아래쪽에 붙는 대화 상자(비모달)로 연다.
 */
export function DrinkMakerModal({ drink, onMistake, onRetry, onServe }: Props) {
  const { a11y } = useApp()
  const [cup, setCup] = useState<IngredientId[]>([])
  const [step, setStep] = useState(0)
  const [attempts, setAttempts] = useState(0)
  const [fails, setFails] = useState(0)
  const [done, setDone] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const [pour, setPour] = useState<{ id: IngredientId; n: number } | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const animate = !a11y.reduceMotion

  const current = BREW_STEPS[step]
  const recipeNames = drink.ingredients.map((i) => INGREDIENT_MAP[i].name)
  const instruction = done ? `${drink.name} 완성! 손님에게 건네 주세요.` : `${step + 1}단계, ${current.label}. ${current.guide}`
  useAutoRead(instruction)

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [])

  const guide = fails >= 2
  const pick = (id: IngredientId) => {
    const next = toggleIngredient(cup, id)
    if (next === cup) return
    setCup(next)
    onRetry()
    if (next.includes(id)) {
      playSfx(SOUND_FOR[id])
      if (INGREDIENT_MAP[id].kind !== 'topping') setPour({ id, n: (pour?.n ?? 0) + 1 })
    } else {
      playSfx('select')
    }
  }

  const finish = () => {
    const n = attempts + 1
    setAttempts(n)
    const line = brewMistakeLine(cup, drink)
    if (!line) {
      setDone(true)
      playSfx('brewDone')
      return
    }
    setFails((f) => f + 1)
    playSfx('soft')
    onMistake(line)
    const wrong = firstWrongStep(cup, drink)
    if (wrong >= 0) setStep(wrong)
  }

  const skip = () => {
    setCup([...drink.ingredients])
    setSkipped(true)
    setDone(true)
    onRetry()
    playSfx('brewDone')
  }

  const stepItems = INGREDIENTS.filter((i) => i.kind === current.kind)
  const chosenInStep = cup.filter((i) => INGREDIENT_MAP[i].kind === current.kind)
  const canNext = current.kind !== 'base' || chosenInStep.length > 0
  const isLastStep = step === BREW_STEPS.length - 1

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby="brew-title"
      className="pixel-panel anim-tray relative overflow-hidden p-3"
      style={{ background: 'linear-gradient(#fff6e3, #f3e2c2)' }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="brew-title" ref={headingRef} tabIndex={-1} className="text-lg outline-none">
          ☕ 음료 만들기
        </h2>
        <p
          className="flex flex-wrap items-center gap-1 rounded-md border-2 border-cafe-ink/30 bg-[#fffbe8] px-2 py-0.5 text-sm"
          aria-label={`주문: ${drink.name}, 재료 ${recipeNames.join(', ')}`}
        >
          <span aria-hidden>📝</span>
          <b>{drink.name}</b>
          <span aria-hidden className="opacity-60">
            =
          </span>
          {drink.ingredients.map((i, k) => (
            <span key={i} className="inline-flex items-center gap-0.5" aria-hidden>
              {k > 0 && <span className="opacity-60">+</span>}
              <PixelSprite grid={ingredientIcon(i)} className="h-5 w-5" />
              {INGREDIENT_MAP[i].name}
            </span>
          ))}
        </p>
        {!done && (
          <button type="button" className="pixel-btn pixel-btn-cream ml-auto !min-h-10 !py-0 text-sm" onClick={skip}>
            ⏭ 이번엔 건너뛰기
          </button>
        )}
      </div>

      <div className="mt-2 grid items-center gap-3 sm:grid-cols-[minmax(130px,180px)_1fr]">
        {/* 나무 트레이 위의 컵 */}
        <div
          className="relative mx-auto w-full max-w-[180px] rounded-md border-3 border-cafe-ink px-2 pb-3 pt-4 shadow-[inset_0_-8px_0_#a8693f]"
          style={{ background: 'radial-gradient(circle at 50% 35%, #fff3d6 0%, #f1d6a8 55%, #d9a36e 100%)' }}
        >
          <AnimatedCup items={cup} pour={pour} steam={done && !isIced(cup)} done={done} animate={animate} className="mx-auto block w-[88%]" />
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          {/* 단계 표시 */}
          <ol className="flex flex-wrap gap-1.5" aria-label="만드는 순서">
            {BREW_STEPS.map((s, i) => {
              const hasItem = cup.some((c) => INGREDIENT_MAP[c].kind === s.kind)
              const state = done ? 'done' : i === step ? 'now' : i < step ? 'past' : 'next'
              return (
                <li key={s.kind}>
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => setStep(i)}
                    aria-current={state === 'now' ? 'step' : undefined}
                    className={`flex items-center gap-1 rounded-md border-2 px-2 py-1 text-sm ${
                      state === 'now'
                        ? 'border-cafe-ink bg-cafe-amber font-bold'
                        : state === 'next'
                          ? 'border-cafe-ink/30 bg-white/50 opacity-70'
                          : 'border-cafe-ink/50 bg-cafe-mint/60'
                    }`}
                  >
                    <span className="rounded-sm bg-cafe-ink px-1.5 text-cafe-paper">{i + 1}</span>
                    {s.label}
                    {(state === 'past' || state === 'done') && hasItem && <span aria-label="담음">✔</span>}
                  </button>
                </li>
              )
            })}
          </ol>

          {!done ? (
            <>
              <p className="flex items-center gap-2 text-[1.05rem]">
                <span className="flex-1">
                  <b>
                    {step + 1}. {current.label}
                  </b>{' '}
                  <span className="opacity-80">{current.guide}</span>
                  {current.kind === 'topping' && <span className="opacity-60"> (최대 {MAX_TOPPINGS}개)</span>}
                </span>
                <SpeakButton text={`${current.label}. ${current.guide}`} size="sm" />
              </p>
              {guide && <p className="font-readable text-sm text-[#a33a4a]">✨ 반짝이는 재료가 주문서에 있는 재료예요!</p>}
              {/* 재료 버튼과 [처음부터]·[다음 단계]를 한 줄에 두어 트레이 높이를 줄인다 (장면 크기가 고정이라 아래 공간이 좁다) */}
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-wrap gap-2" role="group" aria-label={current.label}>
                  {stepItems.map((ing) => {
                    const on = cup.includes(ing.id)
                    const needed = guide && drink.ingredients.includes(ing.id) && !on
                    const form = INGREDIENT_FORM[ing.id]
                    return (
                      <button
                        key={ing.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => pick(ing.id)}
                        className={`pixel-btn !min-h-16 !min-w-28 flex-col !gap-0 !px-3 !py-1 ${on ? 'pixel-btn-teal' : 'pixel-btn-cream'} ${needed ? 'anim-sparkle' : ''}`}
                      >
                        <span className="flex items-center gap-1.5">
                          <PixelSprite grid={ingredientIcon(ing.id)} className="h-10 w-10" />
                          <span className="text-left leading-tight">
                            {ing.name}
                            {form && <span className="block text-xs opacity-70">{form}</span>}
                          </span>
                          {on && <span aria-hidden>✔</span>}
                        </span>
                      </button>
                    )
                  })}
                </div>
                <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                  {step > 0 && (
                    <button type="button" className="pixel-btn pixel-btn-cream" onClick={() => setStep(step - 1)}>
                      ◀ 이전
                    </button>
                  )}
                  <button
                    type="button"
                    className="pixel-btn pixel-btn-cream"
                    onClick={() => {
                      setCup([])
                      setStep(0)
                      onRetry()
                      playSfx('select')
                    }}
                    disabled={!cup.length}
                  >
                    ↺ 처음부터
                  </button>
                  {isLastStep ? (
                    <button type="button" className="pixel-btn" onClick={finish} disabled={!cup.length}>
                      ☕ 완성하기
                    </button>
                  ) : (
                    <button type="button" className="pixel-btn" onClick={() => setStep(step + 1)} disabled={!canNext}>
                      {current.kind === 'flavor' && !chosenInStep.length ? '안 넣고 다음 ▶' : '다음 단계 ▶'}
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="anim-pop flex flex-col items-start gap-2">
              <p className="text-[1.15rem]">
                ✨ <b>{drink.name}</b> 완성!{skipped ? ' (이번에는 자동으로 만들었어요)' : ' 정말 맛있어 보여요.'}
              </p>
              <button
                type="button"
                className="pixel-btn self-end text-[1.15rem]"
                autoFocus
                onClick={() => {
                  playSfx('plop')
                  onServe({ attempts: skipped ? 0 : attempts, skipped })
                }}
              >
                🤝 손님에게 건네기
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
