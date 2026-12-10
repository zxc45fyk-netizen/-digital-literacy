import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AnswerLog, Difficulty, Expression, IngredientId, Question, SceneKind } from '../../types'
import { STEP_LABELS } from '../../data/questions/builder'
import { useApp } from '../../context/AppContext'
import { getCustomer } from '../../data/customers'
import { INGREDIENT_MAP, getDrink, isIced } from '../../data/drinks'
import { fillName } from '../../lib/korean'
import { playSfx } from '../../lib/sound'
import { useTtsSpeaking } from '../../hooks/useSpeech'
import { CafeScene } from '../graphics/CafeScene'
import { PixelSprite } from '../graphics/PixelSprite'
import { buildCup, ingredientIcon } from '../graphics/drinkSprites'
import { DrinkMakerModal } from '../minigame/DrinkMakerModal'
import type { BrewOutcome } from '../minigame/DrinkMakerModal'
import { DialogueBox } from '../ui/DialogueBox'
import { RichText } from '../ui/RichText'
import { SpeakButton } from '../ui/SpeakButton'
import { QuestionPanel } from './QuestionPanel'
import { StepProgress } from './StepProgress'
import { poseFor } from './pose'
import type { SolveResult } from './QuestionPanel'

/** reply: 상담 1~4단계 정답 뒤 손님이 대답하는 장면 */
export type RoundPhase = 'order' | 'brew' | 'served' | 'story' | 'question' | 'reply' | 'right' | 'leaving'

interface Props {
  question: Question
  difficulty: Difficulty
  scene: SceneKind
  playerName: string
  seed: string
  isLast: boolean
  /** 교사 설정: 음료 제조 미니게임 건너뛰기 */
  skipBrewing: boolean
  /** 힌트 상태는 상단 바와 함께 쓰므로 GameScreen이 들고 있다 */
  hintShown: boolean
  onHint: () => void
  /** 장면과 상담 단계(0~4)가 바뀔 때 (힌트는 단계마다 따로) */
  onPhaseChange: (phase: RoundPhase, step: number) => void
  /** 도움 버튼: 넓은 화면에서는 장면 왼쪽에 세로로, 좁은 화면에서는 장면 위에 */
  side?: ReactNode
  onComplete: (log: AnswerLog) => void
}

/**
 * 장면 밖 UI(상단 바·도움 버튼·진행 표시줄·아래 패널)에 남겨 둘 높이. `src/index.css`의 `.game-layout`에서 정한다.
 * 단계마다 다르게 하면 아래 패널이 바뀔 때마다 장면 크기가 커졌다 작아졌다 해서 눈이 피로하므로
 * 게임 내내 한 값으로 고정한다. 이보다 긴 패널은 패널 안에서 스크롤한다.
 */
const GAME_RESERVE = 'var(--game-reserve)'

/** 손님 한 명: 주문 → 음료 제조 → 고민 → 5단계 상담(질문 → 대답 반복, 마지막은 해결 방법) → 감사 인사 → 퇴장 */
export function CustomerRound({
  question,
  difficulty,
  scene,
  playerName,
  seed,
  isLast,
  skipBrewing,
  hintShown,
  onHint,
  onPhaseChange,
  onComplete,
  side,
}: Props) {
  const { a11y } = useApp()
  const customer = getCustomer(question.customerId)
  const drink = getDrink(question.drinkId)
  const [phase, setPhase] = useState<RoundPhase>('order')
  const [brew, setBrew] = useState<BrewOutcome>({ attempts: 0, skipped: false })
  const [brewMsg, setBrewMsg] = useState<string | null>(null)
  const [surprisedAt, setSurprisedAt] = useState(0)
  /** 지금 상담 단계 (0~3: 선택지 단계, 4: 최종 조언) */
  const [step, setStep] = useState(0)
  /** 단계마다 푼 결과 (인덱스 = 단계) */
  const [results, setResults] = useState<SolveResult[]>([])
  const result = results[question.steps.length] ?? null
  const [typing, setTyping] = useState(false)
  const [greeting, setGreeting] = useState(true)
  const [brewTalkUntil, setBrewTalkUntil] = useState(0)
  const ttsSpeaking = useTtsSpeaking()

  // 손님이 들어올 때 문 종소리 + 잠깐 손 흔들며 인사
  useEffect(() => {
    playSfx('door')
    const t = window.setTimeout(() => setGreeting(false), 1800)
    return () => window.clearTimeout(t)
  }, [])

  // 제조 실수 안내 말풍선이 뜨면 잠깐 말하는 모습
  useEffect(() => {
    if (!brewTalkUntil) return
    const t = window.setTimeout(() => setBrewTalkUntil(0), Math.max(0, brewTalkUntil - Date.now()))
    return () => window.clearTimeout(t)
  }, [brewTalkUntil])

  useEffect(() => {
    onPhaseChange(phase, step)
  }, [phase, step, onPhaseChange])

  // 오답 뒤 놀란 표정은 잠깐만, 다시 걱정 표정으로
  useEffect(() => {
    if (!surprisedAt) return
    const t = window.setTimeout(() => setSurprisedAt(0), 1800)
    return () => window.clearTimeout(t)
  }, [surprisedAt])

  const expression: Expression =
    phase === 'order'
      ? 'neutral'
      : phase === 'brew'
        ? brewMsg
          ? 'surprised'
          : 'neutral'
        : phase === 'served' || phase === 'right' || phase === 'leaving'
          ? 'happy'
          : surprisedAt
            ? 'surprised'
            : 'worried'

  const serve = (outcome: BrewOutcome) => {
    setBrew(outcome)
    setBrewMsg(null)
    setPhase('served')
  }

  const finish = () => {
    setPhase('leaving')
    const log: AnswerLog = {
      questionId: question.id,
      questionTitle: question.title,
      category: question.category,
      firstTryCorrect: result?.firstTryCorrect ?? false,
      attempts: result?.attempts ?? [],
      hintUsed: hintShown,
      brewAttempts: brew.attempts,
      brewSkipped: brew.skipped || undefined,
      revealed: result?.revealed,
      tip: question.tip,
      steps: results.map((r) => ({ firstTryCorrect: r.firstTryCorrect, attempts: r.attempts })),
    }
    window.setTimeout(() => onComplete(log), a11y.reduceMotion ? 50 : 750)
  }

  const story = a11y.easyMode ? question.easyStory : question.story
  const showOrder = phase === 'order' || phase === 'brew'
  const showCup = phase === 'served' || phase === 'story' || phase === 'question' || phase === 'reply' || phase === 'right'
  const finalStep = step >= question.steps.length
  const stepHint = finalStep ? question.hint : question.steps[step].hint
  const reply = !finalStep ? question.steps[step].reply : ''
  const steaming = !isIced(drink.ingredients)
  // 말하는 중: 대사 타이핑, 읽어주기, 제조 실수 안내 (손님이 말하는 단계에서만)
  const customerSpeaks = phase !== 'question' || surprisedAt > 0
  const talking = typing || brewTalkUntil > 0 || (ttsSpeaking && customerSpeaks)

  // 단계가 바뀌면 아래 패널을 맨 위부터 보여 준다
  const panelRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState(false)
  // 패널 아래에 가려진 내용이 있는지 (스크롤하거나 내용 크기가 바뀔 때마다 확인)
  const checkMore = () => {
    const el = panelRef.current
    setMore(!!el && el.scrollHeight - el.scrollTop - el.clientHeight > 8)
  }
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 })
  }, [phase, step])
  useEffect(() => {
    const el = panelRef.current
    const inner = innerRef.current
    if (!el || !inner || typeof ResizeObserver === 'undefined') return
    const check = () => setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 8)
    const ro = new ResizeObserver(check)
    ro.observe(el)
    ro.observe(inner)
    return () => ro.disconnect()
  }, [])

  let bubble: string | null = null
  if (phase === 'brew' && brewMsg) bubble = brewMsg
  if (phase === 'question' && hintShown) bubble = `💡 힌트: ${stepHint}`

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      {/* 넓은 화면: [도움 버튼 | 장면 | 빈칸] 세 칸으로 장면을 가운데 두고, 좁은 화면: 도움 버튼 아래 장면 */}
      <div className="flex shrink-0 flex-col gap-2 lg:grid lg:grid-cols-[minmax(12rem,1fr)_minmax(0,auto)_minmax(12rem,1fr)] lg:items-start lg:gap-3">
        {side && <div className="lg:w-48 lg:justify-self-end">{side}</div>}
        <div className="game-scene-w min-w-0">
          <CafeScene
            scene={scene}
            customer={customer}
            expression={expression}
            customerState={phase === 'leaving' ? 'leave' : phase === 'order' ? 'enter' : 'stay'}
            talking={talking}
            pose={poseFor(phase, greeting)}
            animate={!a11y.reduceMotion}
            reserve={GAME_RESERVE}
          >
            {showOrder && <OrderNote drinkName={drink.name} items={drink.ingredients} />}
            {showCup && (
              <div className="absolute" style={{ left: '61%', bottom: '13.5%', width: '8.125%' }}>
                {steaming && (
                  <div className="pointer-events-none absolute -top-[14%] left-[22%] flex gap-[12%]" aria-hidden>
                    {[0, 1, 2].map((i) => (
                      <span key={i} className="anim-steam block h-4 w-1 rounded-full bg-white/70" style={{ animationDelay: `${i * 0.5}s` }} />
                    ))}
                  </div>
                )}
                <PixelSprite grid={buildCup(drink.ingredients)} className={`w-full ${phase === 'served' ? 'anim-pop' : ''}`} title={drink.name} />
              </div>
            )}
            {bubble && (
              <div
                key={bubble}
                className="anim-pop absolute left-[3%] top-[5%] z-10 flex max-h-[90%] w-max max-w-[max(40%,min(18rem,94%))] items-start overflow-y-auto gap-2 rounded-md border-3 border-cafe-ink bg-cafe-paper p-2 text-cafe-ink shadow-[0_4px_0_#2a1a22] sm:p-3"
                role="status"
              >
                <p className="flex-1 text-[0.95rem] leading-snug sm:text-base">
                  <RichText text={bubble} />
                </p>
                <SpeakButton text={bubble} size="sm" />
              </div>
            )}
          </CafeScene>
        </div>
      </div>
      {/* 장면 아래 패널: 장면 크기는 그대로 두고, 긴 내용은 이 안에서만 스크롤한다.
          위 여백(pt-5)은 대화창 위로 튀어나온 이름표가 스크롤 영역에 잘리지 않게 하는 자리 */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div ref={panelRef} onScroll={checkMore} onAnimationEnd={checkMore} onTransitionEnd={checkMore} className="panel-scroll -mx-1 min-h-0 flex-1 overflow-y-auto px-1 pt-5 pb-2">
          <div ref={innerRef} className="flex flex-col gap-3">

            {phase === 'order' && (
              <DialogueBox
                speaker={customer.name}
                text={question.orderLine}
                onNext={() => {
                  if (skipBrewing) serve({ attempts: 0, skipped: true })
                  else setPhase('brew')
                }}
                nextLabel={skipBrewing ? '☕ 음료 내어 주기' : '☕ 음료 만들러 가기'}
                onTypingChange={setTyping}
              />
            )}

            {phase === 'brew' && (
              <DrinkMakerModal
                drink={drink}
                onMistake={(line) => {
                  setBrewMsg(line)
                  setBrewTalkUntil(Date.now() + 1600)
                }}
                onRetry={() => setBrewMsg(null)}
                onServe={serve}
              />
            )}

            {phase === 'served' && (
              <DialogueBox
                speaker={customer.name}
                text={`와, ${drink.name} 정말 맛있어요! 고마워요, 사장님. ...사실 고민이 하나 있는데 들어 주실래요?`}
                onNext={() => setPhase('story')}
                nextLabel="🙂 이야기 들어 주기"
                onTypingChange={setTyping}
              />
            )}

            {phase === 'story' && (
              <DialogueBox
                speaker={customer.name}
                text={story}
                onNext={() => setPhase('question')}
                nextLabel="💬 상담 시작하기"
                onTypingChange={setTyping}
              />
            )}

            {(phase === 'question' || phase === 'reply') && <StepProgress current={phase === 'reply' ? step + 1 : step} />}

            {phase === 'question' && (
              <QuestionPanel
                key={step}
                question={question}
                step={step}
                difficulty={difficulty}
                seed={seed}
                hintShown={hintShown}
                onHint={onHint}
                onWrong={() => setSurprisedAt(Date.now())}
                onSolved={(r) => {
                  setResults((rs) => {
                    const next = [...rs]
                    next[step] = r
                    return next
                  })
                  setSurprisedAt(0)
                  setPhase(finalStep ? 'right' : 'reply')
                }}
              />
            )}

            {phase === 'reply' && (
              <DialogueBox
                key={step}
                speaker={customer.name}
                text={fillName(reply, playerName)}
                onNext={() => {
                  setStep(step + 1)
                  setPhase('question')
                }}
                nextLabel={step + 1 < question.steps.length ? '💬 다음 질문하기' : '💡 해결 방법 알려 주기'}
                actions={<NoteChip step={step} point={question.steps[step].point} />}
                onTypingChange={setTyping}
              />
            )}

            {phase === 'right' && result && (
              <div className="flex flex-col gap-3">
                <ConsultNote question={question} />
                {(result.revealed || result.typoNote) && (
                  <div className="pixel-panel-dark anim-pop p-3">
                    {result.revealed ? (
                      <p>
                        📖 정답은 <b className="text-cafe-lamp">"{question.high.modelAnswer}"</b> 예요. 다음에는 꼭 맞힐 수 있어요!
                      </p>
                    ) : (
                      <p>
                        ⭕ 정답이에요! 바른 낱말은 <b className="text-cafe-lamp">"{result.typoNote}"</b> 예요.
                      </p>
                    )}
                  </div>
                )}
                <DialogueBox
                  speaker={customer.name}
                  text={fillName(question.correctFeedback, playerName)}
                  onNext={finish}
                  nextLabel={isLast ? '🌙 오늘 영업 마치기' : '🔔 다음 손님 맞이하기'}
                  onTypingChange={setTyping}
                />
              </div>
            )}
          </div>
        </div>
        {/* 아래에 가려진 내용이 있으면 알려 주고, 누르면 내려 준다 */}
        {more && (
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
            <button
              type="button"
              className="pixel-btn pixel-btn-cream anim-pop pointer-events-auto !min-h-11 !py-1 shadow-lg"
              onClick={() => panelRef.current?.scrollBy({ top: panelRef.current.clientHeight * 0.8, behavior: a11y.reduceMotion ? 'auto' : 'smooth' })}
            >
              ▼ 아래로 더 보기
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function OrderNote({ drinkName, items }: { drinkName: string; items: IngredientId[] }) {
  return (
    <div
      className="absolute right-[2.5%] top-[6%] w-[24%] -rotate-2 rounded-sm border-3 border-cafe-ink bg-[#fffbe8] p-[1%] text-cafe-ink shadow-[0_4px_0_#2a1a22]"
      aria-label={`주문서: ${drinkName}, 재료 ${items.map((i) => INGREDIENT_MAP[i].name).join(', ')}`}
    >
      <p className="border-b-2 border-dashed border-cafe-ink/40 text-center text-[clamp(0.7rem,1.6vw,1.05rem)]">📝 {drinkName}</p>
      <ul className="mt-1 flex flex-col gap-0.5">
        {items.map((i) => (
          <li key={i} className="flex items-center gap-1 text-[clamp(0.65rem,1.4vw,0.95rem)]">
            <PixelSprite grid={ingredientIcon(i)} className="h-[1.6em] w-[1.6em]" />
            {INGREDIENT_MAP[i].name}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** 단계 정답 뒤 대화창에 붙는 "상담 노트" 한 줄 */
function NoteChip({ step, point }: { step: number; point: string }) {
  return (
    <div className="anim-pop mr-auto flex items-center gap-2 rounded-md border-3 border-cafe-ink bg-[#fff1b8] px-3 py-2 text-cafe-ink">
      <span aria-hidden>📝</span>
      <span>
        <b>
          상담 노트 {step + 1} · {STEP_LABELS[step]}
        </b>
        <br />
        <RichText text={point} />
      </span>
      <SpeakButton text={`상담 노트. ${point}`} size="sm" />
    </div>
  )
}

/** 상담을 마치면 단계마다 배운 점을 한눈에 보여 준다 */
function ConsultNote({ question }: { question: Question }) {
  const lines = [...question.steps.map((s) => s.point), question.tip]
  return (
    <section className="pixel-panel anim-pop p-3" aria-label="오늘의 상담 노트">
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-lg font-bold">📒 오늘의 상담 노트 · {question.title}</h3>
        <span className="sr-only">마지막 줄은 오늘의 보안 레시피예요.</span>
        <SpeakButton text={`오늘의 상담 노트. ${lines.map((l, i) => `${i + 1}단계, ${STEP_LABELS[i]}. ${l}`).join(' ')}`} size="sm" />
      </div>
      <ol className="mt-2 grid gap-1 text-[1rem] leading-snug md:grid-cols-2">
        {lines.map((l, i) => (
          <li key={i} className={`flex gap-2 rounded-md border-2 border-cafe-ink/30 px-2 py-1 ${i === lines.length - 1 ? 'bg-cafe-mint/40 md:col-span-2' : 'bg-white/60'}`}>
            <b className="shrink-0">
              {i === lines.length - 1 ? '🔐' : '✔'} {i + 1}. {STEP_LABELS[i]}
            </b>
            <span>
              <RichText text={l} />
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
