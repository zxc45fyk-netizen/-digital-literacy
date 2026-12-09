import { useEffect, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import type { Choice } from '../../types'
import { useApp } from '../../context/AppContext'
import { SpeakButton } from '../ui/SpeakButton'

interface Props {
  choices: Choice[]
  /** 이미 골랐던 오답 번호 (흐리게 + 비활성) */
  wrongIdx: number[]
  onPick: (choice: Choice, idx: number) => void
}

const NEXT_KEYS = ['ArrowRight', 'ArrowDown']
const PREV_KEYS = ['ArrowLeft', 'ArrowUp']

/**
 * 하(2지선다)·중(3지선다) 선택지 카드.
 * 터치/클릭, 방향키로 카드 사이 이동, 숫자키(1·2·3)로 바로 고르기.
 */
export function ChoiceCards({ choices, wrongIdx, onPick }: Props) {
  const { a11y } = useApp()
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  // 문제가 나오면 첫 카드에 초점 (키보드 사용자를 위해)
  useEffect(() => {
    refs.current[0]?.focus({ preventScroll: true })
  }, [choices])

  // 숫자키로 바로 고르기 (입력창에 쓰는 중이 아닐 때)
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.closest('input, textarea, select, [role="dialog"]')) return
      const n = Number(e.key)
      if (!Number.isInteger(n) || n < 1 || n > choices.length) return
      if (wrongIdx.includes(n - 1)) return
      e.preventDefault()
      refs.current[n - 1]?.focus()
      onPick(choices[n - 1], n - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choices, wrongIdx, onPick])

  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir = NEXT_KEYS.includes(e.key) ? 1 : PREV_KEYS.includes(e.key) ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const enabled = choices.map((_, i) => i).filter((i) => !wrongIdx.includes(i))
    if (!enabled.length) return
    const cur = refs.current.findIndex((el) => el === document.activeElement)
    const pos = enabled.indexOf(cur)
    const next = enabled[(pos + dir + enabled.length) % enabled.length]
    refs.current[next]?.focus()
  }

  return (
    <div
      role="group"
      aria-label="답 고르기 (방향키로 움직이고 Enter로 골라요)"
      onKeyDown={move}
      className={`grid gap-3 ${choices.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}
    >
      {choices.map((c, i) => {
        const text = a11y.easyMode && c.easyText ? c.easyText : c.text
        const wrong = wrongIdx.includes(i)
        return (
          <div key={i} className="relative flex">
            <button
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              disabled={wrong}
              onClick={() => onPick(c, i)}
              className={`pixel-btn pixel-btn-cream min-h-24 flex-1 !items-start !justify-start !gap-3 !py-3 !pr-14 text-left text-[1.15rem] leading-snug ${
                wrong ? 'line-through' : 'hover:ring-4 hover:ring-cafe-lamp/70'
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border-2 border-cafe-ink text-lg ${
                  wrong ? 'bg-white text-cafe-ink' : 'bg-cafe-ink text-cafe-paper'
                }`}
                aria-hidden
              >
                {wrong ? '△' : i + 1}
              </span>
              <span className="flex-1 pt-0.5">
                <span className="sr-only">{i + 1}번. </span>
                {text}
                {wrong && <span className="sr-only"> (이미 골랐어요)</span>}
              </span>
            </button>
            <SpeakButton text={text} label={`${i + 1}번 읽어주기`} size="sm" className="absolute right-2 top-2" />
          </div>
        )
      })}
    </div>
  )
}
