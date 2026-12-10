import type { ReactNode } from 'react'
import { useApp } from '../../context/AppContext'
import { isTTSSupported, stopSpeaking } from '../../lib/tts'
import { isAudioSupported } from '../../lib/sound'

interface Props {
  studentName: string
  index: number
  total: number
  /** 상담 문제가 나와 있어서 힌트를 볼 수 있는지 */
  hintAvailable: boolean
  hintShown: boolean
  onHint: () => void
  onSettings: () => void
  onExit: () => void
}

/** 영업 화면 상단 바: 손님 진행 · 도움 설정 · 쉬러 가기 (한 줄) */
export function GameTopBar({ studentName, index, total, onSettings, onExit }: Pick<Props, 'studentName' | 'index' | 'total' | 'onSettings' | 'onExit'>) {
  return (
    <header className="flex flex-wrap items-center gap-2">
      <span className="name-tag">☕ {studentName} 사장님의 카페</span>
      <span className="pixel-panel-dark px-3 py-1" aria-label={`손님 ${total}명 중 ${index + 1}번째`}>
        손님 {index + 1} / {total}
      </span>
      <div className="flex min-w-24 flex-1 gap-1" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`h-2.5 flex-1 rounded-sm border border-cafe-ink ${i < index ? 'bg-cafe-mint' : i === index ? 'bg-cafe-lamp' : 'bg-white/20'}`}
          />
        ))}
      </div>
      <button type="button" className="pixel-btn pixel-btn-cream !min-h-11 !py-1" onClick={onSettings}>
        ⚙ 도움 설정
      </button>
      <button type="button" className="pixel-btn pixel-btn-dark !min-h-11 !py-1" onClick={onExit}>
        🚪 쉬러 가기
      </button>
    </header>
  )
}

/**
 * 언제든 누를 수 있는 큰 도움 버튼 (읽어주기 · 쉬운 말 · 힌트 · 음악).
 * 넓은 화면(1024px 이상)에서는 장면 왼쪽에 세로로 놓아 장면을 크게 보여 주고, 좁은 화면에서는 장면 위에 가로로 놓는다.
 */
export function GameHelpButtons({ hintAvailable, hintShown, onHint }: Pick<Props, 'hintAvailable' | 'hintShown' | 'onHint'>) {
  const { a11y, setA11y, notify } = useApp()
  const tts = isTTSSupported()
  return (
    <nav className="flex flex-wrap justify-center gap-2 lg:flex-col lg:flex-nowrap lg:items-stretch" aria-label="도움 버튼">
      {tts && (
        <ToolButton
          icon="🔊"
          label="읽어주기"
          on={a11y.autoRead}
          onClick={() => {
            // 켜면 지금 화면의 대사·문제를 바로 읽기 시작한다 (useAutoRead)
            const next = !a11y.autoRead
            setA11y({ autoRead: next })
            if (!next) stopSpeaking()
          }}
        />
      )}
      <ToolButton icon="💡" label="쉬운 말" on={a11y.easyMode} onClick={() => setA11y({ easyMode: !a11y.easyMode })} />
      <ToolButton
        icon="🔍"
        label={hintShown ? '힌트 다시 보기' : '힌트 보기'}
        dim={!hintAvailable}
        tone="rose"
        onClick={() => {
          if (hintAvailable) onHint()
          else notify('힌트는 사장님이 질문을 고를 때 볼 수 있어요.')
        }}
      />
      {isAudioSupported() && <ToolButton icon="🎵" label="음악" on={a11y.bgm} onClick={() => setA11y({ bgm: !a11y.bgm })} />}
    </nav>
  )
}

function ToolButton({
  icon,
  label,
  on,
  dim,
  tone,
  onClick,
}: {
  icon: ReactNode
  label: string
  /** 켜고 끄는 버튼이면 현재 상태 */
  on?: boolean
  dim?: boolean
  tone?: 'rose'
  onClick: () => void
}) {
  const toggle = on !== undefined
  const cls = toggle ? (on ? 'pixel-btn-teal' : 'pixel-btn-cream') : tone === 'rose' ? 'pixel-btn-rose' : ''
  return (
    <button
      type="button"
      aria-pressed={toggle ? on : undefined}
      aria-disabled={dim || undefined}
      onClick={onClick}
      className={`pixel-btn ${cls} !min-h-14 !px-4 text-[1.1rem] lg:justify-start lg:!px-3 ${dim ? 'opacity-55' : ''}`}
    >
      <span className="text-2xl leading-none" aria-hidden>
        {icon}
      </span>
      <span>{label}</span>
      {toggle && (
        <span className={`rounded-sm px-1.5 text-sm lg:ml-auto ${on ? 'bg-cafe-ink text-cafe-paper' : 'bg-cafe-ink/15'}`}>{on ? '켬' : '끔'}</span>
      )}
    </button>
  )
}
