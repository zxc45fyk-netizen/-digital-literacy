import { useCallback, useState } from 'react'
import type { AnswerLog, PlayRecord, Question, SessionState } from '../types'
import { useApp } from '../context/AppContext'
import { KEYS, newId, removeValue, saveValue } from '../lib/storage'
import { stopSpeaking } from '../lib/tts'
import { A11yPanel } from '../components/ui/A11yPanel'
import { Modal } from '../components/ui/Modal'
import { CustomerRound } from '../components/game/CustomerRound'
import type { RoundPhase } from '../components/game/CustomerRound'
import { GameTopBar } from '../components/game/GameTopBar'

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
  /** 지금 손님에게 힌트를 보여 줬는지 (손님이 바뀌면 초기화) */
  const [hintFor, setHintFor] = useState<number | null>(null)
  const hintShown = hintFor === session.index

  const total = session.questionIds.length
  const question = questionsById.get(session.questionIds[session.index])

  const complete = (log: AnswerLog) => {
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
    setHintFor(session.index)
    setSession((s) => {
      const next = { ...s, hintCount: s.hintCount + 1 }
      saveValue(KEYS.session, next)
      return next
    })
  }

  const onPhaseChange = useCallback((p: RoundPhase) => setPhase(p), [])

  return (
    <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col gap-3 p-3">
      <GameTopBar
        studentName={session.studentName}
        index={session.index}
        total={total}
        hintAvailable={!!question && phase === 'question'}
        hintShown={hintShown}
        onHint={showHint}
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
                questionTitle: '(삭제된 문항)',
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
