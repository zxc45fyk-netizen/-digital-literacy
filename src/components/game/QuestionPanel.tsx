import { useEffect, useMemo, useRef, useState } from 'react'
import type { Choice, Difficulty, Question } from '../../types'
import { useApp } from '../../context/AppContext'
import { useAutoRead } from '../../hooks/useSpeech'
import { matchAnswer } from '../../lib/answerMatcher'
import { seededRng, shuffle } from '../../lib/shuffle'
import { playSfx } from '../../lib/sound'
import { DEFAULT_GUIDE_TEXT, STEP_LABELS } from '../../data/questions/builder'
import { RichText } from '../ui/RichText'
import { SpeakButton } from '../ui/SpeakButton'
import { stepChoices } from '../../lib/consult'
import { ChoiceCards } from './ChoiceCards'
import { ShortAnswer } from './ShortAnswer'

export interface SolveResult {
  attempts: string[]
  firstTryCorrect: boolean
  revealed: boolean
  typoNote?: string
}

interface Props {
  question: Question
  /** 상담 단계 0~4 (0~3: 선택지 단계, 4: 최종 조언) */
  step: number
  difficulty: Difficulty
  seed: string
  hintShown: boolean
  onHint: () => void
  onWrong: () => void
  onSolved: (r: SolveResult) => void
}

export const AUTO_HINT_AFTER = 3
export const REVEAL_AFTER = 5

/**
 * 상담 단계 하나.
 * - 1~4단계: 사장님이 할 질문이나 판단을 선택지 카드로 고른다.
 * - 5단계(최종 조언): 하(2지) / 중(3지) 선택지 카드, 상(주관식) 입력.
 * 힌트는 상단 바의 [🔍 힌트 보기]
 */
export function QuestionPanel({ question, step, difficulty, seed, hintShown, onHint, onWrong, onSolved }: Props) {
  const { a11y } = useApp()
  const [attempts, setAttempts] = useState<string[]>([])
  const [wrongIdx, setWrongIdx] = useState<number[]>([])
  const [feedback, setFeedback] = useState<string | null>(null)
  // 오답 안내가 뜨면 안내를 패널 맨 위로 올려, 장면 크기를 바꾸지 않고도 안내와 선택지가 함께 보이게 한다
  const feedbackRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (feedback) feedbackRef.current?.scrollIntoView({ block: 'start', behavior: a11y.reduceMotion ? 'auto' : 'smooth' })
  }, [feedback, attempts.length, a11y.reduceMotion])

  const final = step >= question.steps.length
  const freeText = final && difficulty === 'high'
  const qText = final ? (a11y.easyMode ? question.easyQuestion : question.question) : question.steps[step].prompt
  const guideText = question.high.guideText?.trim() || DEFAULT_GUIDE_TEXT
  const choices = useMemo<Choice[]>(() => {
    const list = final ? (difficulty === 'low' ? question.low.choices : question.mid.choices) : stepChoices(question, step, difficulty)
    return shuffle(list, seededRng(`${seed}${question.id}#${step}`))
  }, [difficulty, question, seed, step, final])
  useAutoRead(
    freeText
      ? `${qText} ${question.high.prompt}`
      : `${qText} ${choices.map((c, i) => `${i + 1}번, ${c.easyText && a11y.easyMode ? c.easyText : c.text}`).join('. ')}`,
  )

  const registerWrong = (answer: string, message: string) => {
    const next = [...attempts, answer]
    setAttempts(next)
    setFeedback(message)
    playSfx('soft')
    onWrong()
    if (freeText && next.length >= AUTO_HINT_AFTER && !hintShown) onHint()
  }

  const solved = (r: SolveResult) => {
    playSfx('chime')
    onSolved(r)
  }

  const pickChoice = (c: Choice, idx: number) => {
    if (c.correct) {
      const all = [...attempts, c.text]
      solved({ attempts: all, firstTryCorrect: all.length === 1, revealed: false })
    } else {
      setWrongIdx((w) => (w.includes(idx) ? w : [...w, idx]))
      registerWrong(c.text, c.explanation)
    }
  }

  const submit = (raw: string) => {
    const value = raw.trim()
    if (!value) {
      setFeedback('생각한 낱말을 한 개만 써도 괜찮아요. [🔍 힌트 보기]도 눌러 보세요!')
      return
    }
    const r = matchAnswer(value, question.high.acceptedKeywords, question.high.rejectKeywords)
    if (r.correct) {
      const all = [...attempts, value]
      solved({
        attempts: all,
        firstTryCorrect: all.length === 1,
        revealed: false,
        typoNote: r.reason === 'typo' ? r.matchedKeyword : undefined,
      })
      return
    }
    const wrongChoice = question.low.choices.find((c) => !c.correct)
    registerWrong(
      value,
      r.reason === 'rejected'
        ? `그 방법은 위험할 수 있어요. ${wrongChoice?.explanation ?? ''}`
        : '음... 조금 다르게 생각해 볼까요? 손님이 안전해지려면 무엇을 "하면" 또는 "하지 않으면" 좋을지 떠올려 보세요.',
    )
  }

  return (
    <section className="pixel-panel p-4" aria-label={`상담 ${step + 1}단계: ${STEP_LABELS[step]}`}>
      <div className="flex items-start gap-3">
        <p className="flex-1 text-[1.2rem] leading-relaxed">
          <span className="name-tag mr-2 !px-2 text-sm">
            {step + 1}단계 · {STEP_LABELS[step]}
          </span>
          <RichText text={qText} />
        </p>
        <SpeakButton text={qText} label="질문 읽어주기" />
      </div>

      {feedback && (
        <div ref={feedbackRef} className="anim-pop mt-3 flex scroll-mt-1 items-start gap-3 rounded-md border-3 border-cafe-ink bg-[#ffe6c9] p-3" role="status">
          <span className="text-2xl" aria-hidden>
            🤔
          </span>
          <p className="flex-1">
            <b>괜찮아요, 다시 생각해 봐요!</b>
            <br />
            <RichText text={feedback} />
          </p>
          <SpeakButton text={`괜찮아요, 다시 생각해 봐요. ${feedback}`} size="sm" />
        </div>
      )}

      <div className="mt-4">
        {!freeText ? (
          <ChoiceCards choices={choices} wrongIdx={wrongIdx} onPick={pickChoice} />
        ) : (
          <ShortAnswer
            prompt={question.high.prompt}
            guideText={guideText}
            attempts={attempts.length}
            canReveal={attempts.length >= REVEAL_AFTER}
            onSubmit={submit}
            onReveal={() => onSolved({ attempts, firstTryCorrect: false, revealed: true })}
          />
        )}
      </div>
    </section>
  )
}
