// Web Speech API 래퍼 (ko-KR)

export function isTTSSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
}

let cachedVoice: SpeechSynthesisVoice | null = null

function pickVoice(): SpeechSynthesisVoice | null {
  if (!isTTSSupported()) return null
  if (cachedVoice) return cachedVoice
  const voices = window.speechSynthesis.getVoices()
  cachedVoice =
    voices.find((v) => v.lang === 'ko-KR' && /google|yuna|sora|heami/i.test(v.name)) ??
    voices.find((v) => v.lang === 'ko-KR') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('ko')) ??
    null
  return cachedVoice
}

if (isTTSSupported()) {
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    cachedVoice = null
    pickVoice()
  })
}

/** 읽기 전에 이모지·특수기호를 정리한다 */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/\{name\}/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\u{FE0F}/gu, '')
    .replace(/[~*_#<>[\]{}|^]/g, ' ')
    .replace(/\.{2,}/g, '. ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function speak(text: string, rate = 0.9, onEnd?: () => void): void {
  if (!isTTSSupported()) return
  const synth = window.speechSynthesis
  synth.cancel()
  const clean = cleanForSpeech(text)
  if (!clean) return
  const u = new SpeechSynthesisUtterance(clean)
  u.lang = 'ko-KR'
  u.rate = rate
  u.pitch = 1
  const voice = pickVoice()
  if (voice) u.voice = voice
  if (onEnd) {
    u.onend = onEnd
    u.onerror = onEnd
  }
  synth.speak(u)
}

export function stopSpeaking(): void {
  if (isTTSSupported()) window.speechSynthesis.cancel()
}

/** 지금 읽어주기가 소리를 내고 있는지 */
export function isSpeaking(): boolean {
  return isTTSSupported() && window.speechSynthesis.speaking
}
