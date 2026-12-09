import { useEffect, useMemo, useState } from 'react'
import type { PlayRecord, Question, SceneKind, SessionState } from './types'
import { AppProvider, useApp } from './context/AppContext'
import { BUILTIN_QUESTIONS } from './data/questions'
import { listBank } from './lib/questionBank'
import { pickQuestions } from './lib/shuffle'
import { KEYS, loadSession, saveValue } from './lib/storage'
import { setMusicAllowed } from './lib/sound'
import { Toasts } from './components/ui/Toasts'
import { TitleScreen } from './screens/TitleScreen'
import { GameScreen } from './screens/GameScreen'
import { ResultScreen } from './screens/ResultScreen'
import { TeacherDashboard } from './screens/teacher/TeacherDashboard'

type Screen =
  | { name: 'title' }
  | { name: 'game'; session: SessionState }
  | { name: 'result'; record: PlayRecord }
  | { name: 'teacher' }

const SCENES: SceneKind[] = ['day', 'sunset', 'rain', 'night']

function Main() {
  const { bank, settings, overrides, notify } = useApp()
  const [screen, setScreen] = useState<Screen>({ name: 'title' })
  const [saved, setSaved] = useState(loadSession)

  // 교사용 화면에서는 배경 음악을 끈다
  useEffect(() => setMusicAllowed(screen.name !== 'teacher'), [screen.name])

  // 숨긴 문항도 이어하기 중에는 찾을 수 있게 전체 목록으로 찾는다
  const questionsById = useMemo(() => {
    const map = new Map<string, Question>()
    for (const e of listBank(BUILTIN_QUESTIONS, overrides)) map.set(e.question.id, e.question)
    return map
  }, [overrides])

  const start = (name: string) => {
    const picked = pickQuestions(bank, settings.questionCount, settings.categories)
    if (!picked.length) {
      notify('출제할 상담이 없어요. 선생님께 문제은행 설정을 여쭤보세요.', 'error')
      return
    }
    const session: SessionState = {
      studentName: name,
      difficulty: settings.difficulty,
      questionIds: picked.map((q) => q.id),
      index: 0,
      answers: [],
      hintCount: 0,
      startedAt: new Date().toISOString(),
      scenes: picked.map(() => SCENES[Math.floor(Math.random() * SCENES.length)]),
      format: 'consult',
    }
    saveValue(KEYS.session, session)
    setSaved(session)
    setScreen({ name: 'game', session })
  }

  const resume = () => {
    const s = loadSession()
    if (!s || s.index >= s.questionIds.length) {
      notify('이어할 게임을 찾지 못했어요.', 'error')
      setSaved(null)
      return
    }
    setScreen({ name: 'game', session: s })
  }

  const goHome = () => {
    setSaved(loadSession())
    setScreen({ name: 'title' })
  }

  return (
    <>
      {screen.name === 'title' && (
        <TitleScreen
          hasSave={!!saved}
          saveName={saved?.studentName}
          onStart={start}
          onContinue={resume}
          onTeacher={() => setScreen({ name: 'teacher' })}
        />
      )}
      {screen.name === 'game' && (
        <GameScreen
          session={screen.session}
          questionsById={questionsById}
          onExit={goHome}
          onFinish={(record) => {
            setSaved(null)
            setScreen({ name: 'result', record })
          }}
        />
      )}
      {screen.name === 'result' && <ResultScreen record={screen.record} onHome={goHome} />}
      {screen.name === 'teacher' && <TeacherDashboard onExit={goHome} />}
      <Toasts />
    </>
  )
}

export default function App() {
  return (
    <AppProvider>
      <Main />
    </AppProvider>
  )
}
