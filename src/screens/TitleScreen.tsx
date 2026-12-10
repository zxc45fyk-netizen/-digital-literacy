import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { CUSTOMERS } from '../data/customers'
import { CafeScene } from '../components/graphics/CafeScene'
import { A11yPanel } from '../components/ui/A11yPanel'
import { Modal } from '../components/ui/Modal'
import { SpeakButton } from '../components/ui/SpeakButton'
import { TeacherGate } from './TeacherGate'

interface Props {
  hasSave: boolean
  saveName?: string
  onStart: (name: string) => void
  onContinue: () => void
  onTeacher: () => void
}

const INTRO = '어서 와요, 사장님! 우리 학교 안의 작은 카페에 손님들이 찾아와요. 맛있는 음료를 만들어 주고, 친구들의 개인정보 고민을 들어 주세요.'

export function TitleScreen({ hasSave, saveName, onStart, onContinue, onTeacher }: Props) {
  const { a11y } = useApp()
  const [askName, setAskName] = useState(false)
  const [name, setName] = useState('')
  const [gate, setGate] = useState(false)
  const [settings, setSettings] = useState(false)
  const [mascot] = useState(() => CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)])

  return (
    <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col gap-4 p-3">
      <div className="flex justify-end">
        <button type="button" className="pixel-btn pixel-btn-dark" onClick={() => setGate(true)}>
          🔒 교사용
        </button>
      </div>

      <CafeScene scene="sunset" customer={mascot} expression="happy" pose="wave" animate={!a11y.reduceMotion} reserve={300}>
        {/* 간판은 창문 위에 걸어 손님 얼굴을 가리지 않는다 */}
        <div className="absolute left-[4%] top-[9%] flex w-[34%] justify-center">
          <h1 className="font-pixel anim-pop rounded-md border-4 border-cafe-ink bg-cafe-wood-dark px-[3%] py-[1%] text-center text-cafe-lamp shadow-[0_6px_0_#120c10,0_0_40px_#ffd47a66]">
            <span className="block text-[clamp(1.3rem,4vw,2.8rem)] leading-tight tracking-wider">시크릿 브루</span>
            <span className="block text-[clamp(0.7rem,1.7vw,1.1rem)] text-cafe-cream">우리 학교 보안 카페</span>
          </h1>
        </div>
      </CafeScene>

      <section className="pixel-panel flex items-start gap-3 p-4">
        <p className="flex-1 text-[1.1rem]">{INTRO}</p>
        <SpeakButton text={INTRO} />
      </section>

      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" className="pixel-btn text-xl" onClick={() => setAskName(true)}>
          ☕ 게임 시작
        </button>
        <button type="button" className="pixel-btn pixel-btn-teal text-xl" disabled={!hasSave} onClick={onContinue}>
          ▶ 이어하기{hasSave && saveName ? ` (${saveName})` : ''}
        </button>
        <button type="button" className="pixel-btn pixel-btn-cream text-xl" onClick={() => setSettings(true)}>
          ⚙ 도움 설정
        </button>
      </div>
      {!hasSave && <p className="text-center text-sm opacity-70">저장된 게임이 없어요.</p>}

      {askName && (
        <Modal title="사장님의 이름은 무엇인가요?" onClose={() => setAskName(false)}>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (name.trim()) onStart(name.trim())
            }}
          >
            <p className="font-readable text-sm">선생님이 기록을 볼 때 쓰는 이름이에요. 이름만 적어 주세요.</p>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={12}
              className="font-readable min-h-12 rounded-md border-3 border-cafe-ink bg-white px-3 text-xl"
              aria-label="이름"
              placeholder="예: 하늘"
              autoComplete="off"
            />
            {!name.trim() && <p className="text-sm opacity-70">이름을 쓰면 시작할 수 있어요.</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="pixel-btn pixel-btn-cream" onClick={() => setAskName(false)}>
                취소
              </button>
              <button type="submit" className="pixel-btn" disabled={!name.trim()}>
                카페 문 열기 🔔
              </button>
            </div>
          </form>
        </Modal>
      )}
      {gate && (
        <TeacherGate
          onClose={() => setGate(false)}
          onPass={() => {
            setGate(false)
            onTeacher()
          }}
        />
      )}
      {settings && <A11yPanel onClose={() => setSettings(false)} />}
    </div>
  )
}
