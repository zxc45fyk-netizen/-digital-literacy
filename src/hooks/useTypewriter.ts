import { useCallback, useEffect, useMemo, useState } from 'react'
import type { TextSpeed } from '../types'

const SPEED_MS: Record<TextSpeed, number> = { slow: 65, normal: 35, fast: 14 }

/** 한 글자씩 출력하는 타이핑 효과. skip()으로 즉시 완성 */
export function useTypewriter(text: string, speed: TextSpeed, instant: boolean) {
  const [count, setCount] = useState(instant ? text.length : 0)
  const [prevText, setPrevText] = useState(text)
  const chars = useMemo(() => Array.from(text), [text])

  if (prevText !== text) {
    setPrevText(text)
    setCount(instant ? chars.length : 0)
  }

  useEffect(() => {
    if (instant || count >= chars.length) return
    const ch = chars[count]
    const pause = /[.!?…]/.test(ch) ? 6 : /[,~]/.test(ch) ? 3 : 1
    const t = window.setTimeout(() => setCount((c) => c + 1), SPEED_MS[speed] * pause)
    return () => window.clearTimeout(t)
  }, [count, chars, instant, speed])

  const skip = useCallback(() => setCount(chars.length), [chars])
  if (instant) return { shown: text, done: true, skip }
  const done = count >= chars.length
  return { shown: chars.slice(0, count).join(''), done, skip }
}
