import { useEffect, useState } from 'react'
import type { AnswerLog, Difficulty, Expression, IngredientId, Question, SceneKind } from '../../types'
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
import { poseFor } from './pose'
import type { SolveResult } from './QuestionPanel'

export type RoundPhase = 'order' | 'brew' | 'served' | 'story' | 'question' | 'right' | 'leaving'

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
  onPhaseChange: (phase: RoundPhase) => void
  onComplete: (log: AnswerLog) => void
}

/** 장면 아래 패널이 차지할 높이(px): 장면이 화면을 넘지 않게 한다 (상단 바 포함) */
function reserveFor(phase: RoundPhase, difficulty: Difficulty): number {
  if (phase === 'brew') return 500
  if (phase === 'question') return difficulty === 'high' ? 560 : difficulty === 'mid' ? 440 : 420
  return 370
}

/** 손님 한 명: 주문 → 음료 제조 → 고민 → 상담 → 감사 인사 → 퇴장 */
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
}: Props) {
  const { a11y } = useApp()
  const customer = getCustomer(question.customerId)
  const drink = getDrink(question.drinkId)
  const [phase, setPhase] = useState<RoundPhase>('order')
  const [brew, setBrew] = useState<BrewOutcome>({ attempts: 0, skipped: false })
  const [brewMsg, setBrewMsg] = useState<string | null>(null)
  const [surprisedAt, setSurprisedAt] = useState(0)
  const [result, setResult] = useState<SolveResult | null>(null)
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
    onPhaseChange(phase)
  }, [phase, onPhaseChange])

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
    }
    window.setTimeout(() => onComplete(log), a11y.reduceMotion ? 50 : 750)
  }

  const story = a11y.easyMode ? question.easyStory : question.story
  const showOrder = phase === 'order' || phase === 'brew'
  const showCup = phase === 'served' || phase === 'story' || phase === 'question' || phase === 'right'
  const steaming = !isIced(drink.ingredients)
  // 말하는 중: 대사 타이핑, 읽어주기, 제조 실수 안내 (손님이 말하는 단계에서만)
  const customerSpeaks = phase !== 'question' || surprisedAt > 0
  const talking = typing || brewTalkUntil > 0 || (ttsSpeaking && customerSpeaks)

  let bubble: string | null = null
  if (phase === 'brew' && brewMsg) bubble = brewMsg
  if (phase === 'question' && hintShown) bubble = `💡 힌트: ${question.hint}`

  return (
    <div className="flex flex-col gap-3">
      <CafeScene
        scene={scene}
        customer={customer}
        expression={expression}
        customerState={phase === 'leaving' ? 'leave' : phase === 'order' ? 'enter' : 'stay'}
        talking={talking}
        pose={poseFor(phase, greeting)}
        animate={!a11y.reduceMotion}
        reserve={reserveFor(phase, difficulty)}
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
            className="anim-pop absolute left-[3%] top-[5%] z-10 flex max-w-[40%] items-start gap-2 rounded-md border-3 border-cafe-ink bg-cafe-paper p-2 text-cafe-ink shadow-[0_4px_0_#2a1a22] sm:p-3"
            role="status"
          >
            <p className="flex-1 text-[0.95rem] leading-snug sm:text-base">
              <RichText text={bubble} />
            </p>
            <SpeakButton text={bubble} size="sm" />
          </div>
        )}
      </CafeScene>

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
          nextLabel="💬 상담해 주기"
          onTypingChange={setTyping}
        />
      )}

      {phase === 'question' && (
        <QuestionPanel
          question={question}
          difficulty={difficulty}
          seed={seed}
          hintShown={hintShown}
          onHint={onHint}
          onWrong={() => setSurprisedAt(Date.now())}
          onSolved={(r) => {
            setResult(r)
            setPhase('right')
          }}
        />
      )}

      {phase === 'right' && result && (
        <div className="flex flex-col gap-3">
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
            actions={<TipCard tip={question.tip} />}
            onTypingChange={setTyping}
          />
        </div>
      )}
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

function TipCard({ tip }: { tip: string }) {
  return (
    <div className="anim-pop mr-auto flex items-center gap-2 rounded-md border-3 border-cafe-ink bg-cafe-mint px-3 py-2 text-cafe-ink">
      <span aria-hidden>🔐</span>
      <span>
        <b>오늘의 보안 레시피</b>
        <br />
        <RichText text={tip} />
      </span>
      <SpeakButton text={`오늘의 보안 레시피. ${tip}`} size="sm" />
    </div>
  )
}
