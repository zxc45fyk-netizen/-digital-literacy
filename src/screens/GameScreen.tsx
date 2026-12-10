import { useCallback, useState } from 'react'
import type { AnswerLog, PlayRecord, Question, SessionState } from '../types'
import { useApp } from '../context/AppContext'
import { KEYS, newId, removeValue, saveValue } from '../lib/storage'
import { stopSpeaking } from '../lib/tts'
import { A11yPanel } from '../components/ui/A11yPanel'
import { Modal } from '../components/ui/Modal'
import { CustomerRound } from '../components/game/CustomerRound'
import type { RoundPhase } from '../components/game/CustomerRound'
import { GameHelpButtons, GameTopBar } from '../components/game/GameTopBar'

interface Props {
  session: SessionState
  questionsById: Map<string, Question>
  onExit: () => void
  onFinish: (record: PlayRecord) => void
}

/** 영업 화면: 세션의 손님을 한 명씩 맞이하고, 끝나면 기록을 저장한다 */
export function GameScreen({ session: initial, questionsById, onExit, onFinish }: Props) {
  const { records, setRecords, notify, settings } = useApp()
  const [session, setSession] = useState(initial)
  const [showSettings, setShowSettings] = useState(false)
  const [confirmExit, setConfirmExit] = useState(false)
  const [phase, setPhase] = useState<RoundPhase>('order')
  const [step, setStep] = useState(0)
  /** 힌트를 본 상담 단계들 ("손님 순서:단계") */
  const [hinted, setHinted] = useState<string[]>([])
  const hintKey = `${session.index}:${step}`
  const hintShown = hinted.includes(hintKey)

  const total = session.questionIds.length
  const question = questionsById.get(session.questionIds[session.index])

  const complete = (raw: AnswerLog) => {
    // 단계별 힌트 사용 여부를 기록에 붙인다
    const steps = raw.steps?.map((st, i) => ({ ...st, hintUsed: hinted.includes(`${session.index}:${i}`) || undefined }))
    const log: AnswerLog = { ...raw, steps, hintUsed: hinted.some((k) => k.startsWith(`${session.index}:`)) }
    const answers = [...session.answers, log]
    const next: SessionState = { ...session, answers, index: session.index + 1 }
    if (next.index >= total) {
      const record: PlayRecord = {
        id: newId('play'),
        studentName: session.studentName,
        startedAt: session.startedAt,
        finishedAt: new Date().toISOString(),
        difficulty: session.difficulty,
        questionCount: total,
        score: answers.filter((a) => a.firstTryCorrect).length,
        stepScore: answers.reduce((n, a) => n + (a.steps ?? []).filter((st) => st.firstTryCorrect).length, 0),
        stepTotal: answers.reduce((n, a) => n + (a.steps?.length ?? 0), 0),
        hintCount: session.hintCount,
        answers,
      }
      setRecords([record, ...records])
      removeValue(KEYS.session)
      stopSpeaking()
      onFinish(record)
      return
    }
    setSession(next)
    if (!saveValue(KEYS.session, next)) notify('진행 상황을 저장하지 못했어요.', 'error')
  }

  const showHint = () => {
    if (hintShown) return
    setHinted((h) => [...h, hintKey])
    setSession((s) => {
      const next = { ...s, hintCount: s.hintCount + 1 }
      saveValue(KEYS.session, next)
      return next
    })
  }

  const onPhaseChange = useCallback((p: RoundPhase, st: number) => {
    setPhase(p)
    setStep(st)
  }, [])

  return (
    <div className="game-layout mx-auto flex h-full w-full max-w-7xl flex-col gap-3 p-3">
      <GameTopBar
        studentName={session.studentName}
        index={session.index}
        total={total}
        onSettings={() => setShowSettings(true)}
        onExit={() => setConfirmExit(true)}
      />

      {question ? (
        <CustomerRound
          key={`${question.id}-${session.index}`}
          question={question}
          difficulty={session.difficulty}
          scene={session.scenes[session.index] ?? 'sunset'}
          playerName={session.studentName}
          seed={session.startedAt}
          isLast={session.index === total - 1}
          skipBrewing={settings.skipBrewing}
          hintShown={hintShown}
          onHint={showHint}
          onPhaseChange={onPhaseChange}
          onComplete={complete}
          side={<GameHelpButtons hintAvailable={phase === 'question'} hintShown={hintShown} onHint={showHint} />}
        />
      ) : (
        <div className="pixel-panel p-6 text-center">
          <p>이 손님의 이야기를 찾을 수 없어요. 다음 손님으로 넘어갈게요.</p>
          <button
            type="button"
            className="pixel-btn mt-3"
            onClick={() =>
              complete({
                questionId: session.questionIds[session.index],
                questionTitle: '(삭제된 상담)',
                category: 'sns',
                firstTryCorrect: false,
                attempts: [],
                hintUsed: false,
                brewAttempts: 0,
                tip: '',
              })
            }
          >
            다음으로
          </button>
        </div>
      )}

      {showSettings && <A11yPanel onClose={() => setShowSettings(false)} />}
      {confirmExit && (
        <Modal title="잠깐 쉬러 갈까요?" onClose={() => setConfirmExit(false)}>
          <p className="mb-4">지금까지 한 것은 저장돼요. 처음 화면의 [이어하기]로 다시 시작할 수 있어요.</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="pixel-btn pixel-btn-cream" onClick={() => setConfirmExit(false)}>
              계속하기
            </button>
            <button
              type="button"
              className="pixel-btn"
              onClick={() => {
                saveValue(KEYS.session, session)
                stopSpeaking()
                onExit()
              }}
            >
              쉬러 가기
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
