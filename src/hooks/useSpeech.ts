import { useCallback, useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { isSpeaking, isTTSSupported, speak, stopSpeaking } from '../lib/tts'

/** 읽어주기: 지원 여부, 읽기 함수, 읽는 중 상태 */
export function useSpeech() {
  const { a11y } = useApp()
  const [speakingText, setSpeakingText] = useState<string | null>(null)
  const supported = isTTSSupported()

  const say = useCallback(
    (text: string) => {
      if (!supported) return
      setSpeakingText(text)
      speak(text, a11y.speechRate, () => setSpeakingText((cur) => (cur === text ? null : cur)))
    },
    [supported, a11y.speechRate],
  )

  const stop = useCallback(() => {
    stopSpeaking()
    setSpeakingText(null)
  }, [])

  return { supported, say, stop, speakingText }
}

/** 자동 읽기가 켜져 있으면 text가 바뀔 때마다 읽는다 */
export function useAutoRead(text: string | null | undefined, enabled = true) {
  const { a11y } = useApp()
  useEffect(() => {
    if (!enabled || !a11y.autoRead || !text || !isTTSSupported()) return
    speak(text, a11y.speechRate)
  }, [text, enabled, a11y.autoRead, a11y.speechRate])
  useEffect(() => () => stopSpeaking(), [])
}

/** 읽어주기가 말하는 중인지 (0.2초마다 확인). 손님 입 모양을 움직일 때 쓴다 */
export function useTtsSpeaking(): boolean {
  const [speaking, setSpeaking] = useState(false)
  useEffect(() => {
    if (!isTTSSupported()) return
    const t = window.setInterval(() => setSpeaking(isSpeaking()), 200)
    return () => window.clearInterval(t)
  }, [])
  return speaking
}
