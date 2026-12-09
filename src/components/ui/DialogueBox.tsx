import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { useApp } from '../../context/AppContext'
import { useAutoRead } from '../../hooks/useSpeech'
import { useTypewriter } from '../../hooks/useTypewriter'
import { playSfx } from '../../lib/sound'
import { RichText } from './RichText'
import { SpeakButton } from './SpeakButton'

interface Props {
  speaker: string
  text: string
  /** 다 나온 뒤 보여 줄 버튼들 */
  actions?: ReactNode
  /** 다 나온 뒤 클릭/Enter로 넘어갈 때 */
  onNext?: () => void
  nextLabel?: string
  tone?: 'customer' | 'narrator'
  /** 글자가 타이핑되는 동안 true (손님 입 모양 움직이기용) */
  onTypingChange?: (typing: boolean) => void
}

/** 하단 대화창: 이름표 + 타이핑 효과 + 스피커 + 건너뛰기 */
export function DialogueBox({ speaker, text, actions, onNext, nextLabel = '다음 ▶', tone = 'customer', onTypingChange }: Props) {
  const { a11y } = useApp()
  const { shown, done, skip } = useTypewriter(text, a11y.textSpeed, a11y.reduceMotion)
  useAutoRead(text)

  // 타이핑 효과음: 글자가 하나 나올 때마다 (띄어쓰기 제외, 읽어주기 중이면 소리 생략)
  const last = shown.slice(-1)
  useEffect(() => {
    if (!done && last.trim()) playSfx('type')
  }, [shown.length, last, done])

  useEffect(() => {
    onTypingChange?.(!done)
  }, [done, onTypingChange])
  useEffect(() => () => onTypingChange?.(false), [onTypingChange])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.closest('input, textarea, select, [role="dialog"]')) return
      if (e.key !== 'Enter' && e.key !== ' ') return
      if (target.tagName === 'BUTTON') return
      e.preventDefault()
      if (!done) skip()
      else onNext?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done, skip, onNext])

  return (
    <section
      className={`${tone === 'narrator' ? 'pixel-panel-dark' : 'pixel-panel'} relative p-4 pt-6`}
      aria-live="polite"
      onClick={() => (!done ? skip() : undefined)}
    >
      <span className="name-tag absolute -top-5 left-4 text-lg">{speaker}</span>
      <div className="flex items-start gap-3">
        <p className="min-h-[3.2em] flex-1 text-[1.15rem] leading-relaxed">
          {done ? <RichText text={text} /> : shown}
          {!done && <span className="anim-bob ml-1 inline-block">▌</span>}
        </p>
        <SpeakButton text={text} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {!done ? (
          <button type="button" className="pixel-btn pixel-btn-cream" onClick={skip}>
            건너뛰기 ⏭
          </button>
        ) : (
          <>
            {actions}
            {onNext && (
              <button type="button" className="pixel-btn anim-pop" onClick={onNext}>
                {nextLabel}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  )
}
