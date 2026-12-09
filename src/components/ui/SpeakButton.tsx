import { useSpeech } from '../../hooks/useSpeech'

interface Props {
  text: string
  label?: string
  className?: string
  size?: 'sm' | 'md'
}

/** 스피커 버튼: 누르면 text를 또박또박 읽어 준다. 다시 누르면 멈춤 */
export function SpeakButton({ text, label = '읽어주기', className, size = 'md' }: Props) {
  const { supported, say, stop, speakingText } = useSpeech()
  if (!supported) return null
  const active = speakingText === text
  const dim = size === 'sm' ? 'h-10 w-10 min-h-10 min-w-10' : 'h-12 w-12'
  return (
    <button
      type="button"
      className={`pixel-btn pixel-btn-teal shrink-0 !p-0 ${dim} ${active ? 'anim-sparkle' : ''} ${className ?? ''}`}
      aria-label={active ? '읽기 멈추기' : label}
      title={active ? '읽기 멈추기' : label}
      onClick={(e) => {
        e.stopPropagation()
        if (active) stop()
        else say(text)
      }}
    >
      <SpeakerIcon active={active} />
    </button>
  )
}

function SpeakerIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 12 12" className="pixelated h-6 w-6" shapeRendering="crispEdges" aria-hidden>
      <rect x="1" y="4" width="2" height="4" fill="#2a1a22" />
      <rect x="3" y="3" width="1" height="6" fill="#2a1a22" />
      <rect x="4" y="2" width="1" height="8" fill="#2a1a22" />
      <rect x="5" y="1" width="1" height="10" fill="#2a1a22" />
      <rect x="7" y="4" width="1" height="4" fill="#2a1a22" />
      <rect x="8" y="3" width="1" height="1" fill="#2a1a22" />
      <rect x="8" y="8" width="1" height="1" fill="#2a1a22" />
      {active && (
        <>
          <rect x="9" y="2" width="1" height="1" fill="#2a1a22" />
          <rect x="10" y="3" width="1" height="6" fill="#2a1a22" />
          <rect x="9" y="9" width="1" height="1" fill="#2a1a22" />
        </>
      )}
      {!active && <rect x="9" y="4" width="1" height="4" fill="#2a1a22" />}
    </svg>
  )
}
