// Web Audio API 사운드: 외부 음원 파일 없이 신디사이저 코드로 만든다.
// - 배경 음악: 잔잔한 로파이 (패드 화음 + 베이스 + 부드러운 드럼 + LP 잡음 + 가끔 나오는 멜로디)
// - 효과음: 타이핑, 재료 담기, 붓기, 토핑, 완성, 정답 차임, 문 종, 도장
// 브라우저 자동 재생 정책 때문에 첫 클릭/키 입력 뒤에 소리를 켠다 (installAudioUnlock).
// 큰 실패음은 만들지 않는다 (CLAUDE.md 0장: 불안 유발 요소 금지).

export type SfxName =
  | 'type'
  | 'select'
  | 'pour'
  | 'plop'
  | 'clink'
  | 'whoosh'
  | 'brewDone'
  | 'chime'
  | 'soft'
  | 'door'
  | 'stamp'
  | 'page'

interface Engine {
  ctx: AudioContext
  master: GainNode
  bgmBus: GainNode
  sfxBus: GainNode
  noise: AudioBuffer
}

let engine: Engine | null = null
let prefs = { bgm: true, sfx: true }
let musicAllowed = true
let unlocked = false

// ---------- 엔진 ----------

function getAudioContextClass(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

export function isAudioSupported(): boolean {
  return getAudioContextClass() !== null
}

function ensureEngine(): Engine | null {
  if (engine) return engine
  const AC = getAudioContextClass()
  if (!AC) return null
  try {
    const ctx = new AC()
    const master = ctx.createGain()
    master.gain.value = 0.9
    master.connect(ctx.destination)
    // 로파이 느낌: 배경 음악 버스 전체를 부드럽게 깎는다
    const warm = ctx.createBiquadFilter()
    warm.type = 'lowpass'
    warm.frequency.value = 2400
    warm.Q.value = 0.4
    warm.connect(master)
    const bgmBus = ctx.createGain()
    bgmBus.gain.value = 0
    bgmBus.connect(warm)
    const sfxBus = ctx.createGain()
    sfxBus.gain.value = 0.8
    sfxBus.connect(master)
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    engine = { ctx, master, bgmBus, sfxBus, noise }
    return engine
  } catch {
    return null
  }
}

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

function isSpeaking(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking
}

/** 짧은 음 하나: 감쇠 포락선을 가진 오실레이터 */
function tone(
  e: Engine,
  dest: AudioNode,
  opts: {
    type?: OscillatorType
    freq: number
    to?: number
    at: number
    dur: number
    gain: number
    attack?: number
    detune?: number
  },
) {
  const { ctx } = e
  const osc = ctx.createOscillator()
  osc.type = opts.type ?? 'sine'
  osc.frequency.setValueAtTime(opts.freq, opts.at)
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, opts.at + opts.dur)
  if (opts.detune) osc.detune.value = opts.detune
  const g = ctx.createGain()
  const attack = opts.attack ?? 0.005
  g.gain.setValueAtTime(0.0001, opts.at)
  g.gain.exponentialRampToValueAtTime(opts.gain, opts.at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, opts.at + opts.dur)
  osc.connect(g).connect(dest)
  osc.start(opts.at)
  osc.stop(opts.at + opts.dur + 0.05)
}

/** 잡음 한 토막: 필터를 거쳐 짧게 */
function noiseHit(
  e: Engine,
  dest: AudioNode,
  opts: { at: number; dur: number; gain: number; type: BiquadFilterType; freq: number; to?: number; q?: number },
) {
  const { ctx } = e
  const src = ctx.createBufferSource()
  src.buffer = e.noise
  const f = ctx.createBiquadFilter()
  f.type = opts.type
  f.frequency.setValueAtTime(opts.freq, opts.at)
  if (opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, opts.at + opts.dur)
  f.Q.value = opts.q ?? 0.8
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, opts.at)
  g.gain.exponentialRampToValueAtTime(opts.gain, opts.at + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, opts.at + opts.dur)
  src.connect(f).connect(g).connect(dest)
  src.start(opts.at, Math.random() * 0.5)
  src.stop(opts.at + opts.dur + 0.05)
}

/** 종소리: 기음 + 비정수배 배음 */
function bell(e: Engine, dest: AudioNode, freq: number, at: number, gain: number, dur = 1.2) {
  tone(e, dest, { freq, at, dur, gain })
  tone(e, dest, { freq: freq * 2.76, at, dur: dur * 0.5, gain: gain * 0.35 })
  tone(e, dest, { freq: freq * 5.4, at, dur: dur * 0.25, gain: gain * 0.12 })
}

// ---------- 효과음 ----------

let lastType = 0

export function playSfx(name: SfxName): void {
  if (!prefs.sfx || !unlocked) return
  const e = ensureEngine()
  if (!e || e.ctx.state !== 'running') return
  const t = e.ctx.currentTime + 0.01
  const out = e.sfxBus
  switch (name) {
    case 'type': {
      // 읽어주기 목소리와 겹치지 않게, 너무 자주 울리지 않게
      if (isSpeaking()) return
      const now = performance.now()
      if (now - lastType < 55) return
      lastType = now
      tone(e, out, { type: 'triangle', freq: 560 + Math.random() * 140, at: t, dur: 0.045, gain: 0.05 })
      break
    }
    case 'select':
      tone(e, out, { type: 'triangle', freq: 660, to: 990, at: t, dur: 0.1, gain: 0.09 })
      break
    case 'page':
      noiseHit(e, out, { at: t, dur: 0.12, gain: 0.05, type: 'bandpass', freq: 2500, to: 1200 })
      break
    case 'pour':
      // 졸졸: 대역 잡음이 위로 올라가며 컵이 차는 느낌 + 작은 거품
      noiseHit(e, out, { at: t, dur: 0.75, gain: 0.12, type: 'bandpass', freq: 420, to: 1500, q: 2.5 })
      for (let i = 0; i < 4; i++) {
        tone(e, out, { freq: 340 + Math.random() * 260, to: 600 + Math.random() * 300, at: t + 0.12 + i * 0.13, dur: 0.06, gain: 0.05 })
      }
      break
    case 'plop':
      tone(e, out, { freq: 720, to: 230, at: t, dur: 0.14, gain: 0.16 })
      break
    case 'clink':
      bell(e, out, 2350, t, 0.05, 0.35)
      bell(e, out, 3120, t + 0.07, 0.04, 0.3)
      break
    case 'whoosh':
      noiseHit(e, out, { at: t, dur: 0.45, gain: 0.08, type: 'highpass', freq: 1800, to: 5200 })
      break
    case 'brewDone':
      ;[72, 76, 79, 84].forEach((m, i) => tone(e, out, { freq: midiHz(m), at: t + i * 0.07, dur: 0.5, gain: 0.07 }))
      break
    case 'chime':
      // 정답: 밝은 장3화음 종소리
      ;[79, 84, 88].forEach((m, i) => bell(e, out, midiHz(m), t + i * 0.12, 0.09, 1.4))
      break
    case 'soft':
      // 오답: 아주 부드러운 "음~" (경고음이 아님)
      tone(e, out, { type: 'triangle', freq: 392, to: 349, at: t, dur: 0.32, gain: 0.04, attack: 0.03 })
      break
    case 'door':
      // 카페 문 종: 작은 방울 여러 개
      for (let i = 0; i < 5; i++) bell(e, out, 1900 + Math.random() * 900, t + i * 0.06, 0.03, 0.5)
      break
    case 'stamp':
      tone(e, out, { freq: 160, to: 55, at: t, dur: 0.18, gain: 0.25 })
      noiseHit(e, out, { at: t, dur: 0.06, gain: 0.08, type: 'lowpass', freq: 1200 })
      break
  }
}

// ---------- 배경 음악 (로파이) ----------

const BPM = 72
const STEP = 60 / BPM / 4 // 16분음표 길이(초)
// Fmaj7 → Em7 → Dm7 → Cmaj9 (한 마디씩)
const CHORDS = [
  [53, 57, 60, 64],
  [52, 55, 59, 62],
  [50, 53, 57, 60],
  [48, 52, 55, 59, 62],
]
const MELODY_NOTES = [72, 74, 76, 79, 81, 84] // C 장조 5음 음계

let timer: number | null = null
let step = 0
let nextTime = 0
let crackle: AudioBufferSourceNode | null = null

function scheduleStep(e: Engine, s: number, at: number) {
  const bus = e.bgmBus
  const bar = Math.floor(s / 16) % CHORDS.length
  const pos = s % 16
  const chord = CHORDS[bar]
  // 스윙: 짝수 16분음표가 아닌 칸을 살짝 늦게
  const swing = pos % 2 === 1 ? STEP * 0.18 : 0
  const t = at + swing

  if (pos === 0) {
    // 패드 화음: 두 개의 살짝 어긋난 삼각파
    for (const m of chord) {
      tone(e, bus, { type: 'triangle', freq: midiHz(m), at: t, dur: STEP * 16, gain: 0.022, attack: 0.35, detune: -6 })
      tone(e, bus, { type: 'sine', freq: midiHz(m), at: t, dur: STEP * 16, gain: 0.02, attack: 0.4, detune: 7 })
    }
  }
  // 베이스
  if (pos === 0 || pos === 10) {
    tone(e, bus, { type: 'sine', freq: midiHz(chord[0] - 12), at: t, dur: STEP * 5, gain: 0.13, attack: 0.02 })
  }
  // 킥 (둥글게)
  if (pos === 0 || pos === 7 || pos === 10) {
    tone(e, bus, { freq: 110, to: 42, at: t, dur: 0.22, gain: 0.2 })
  }
  // 스네어 (작게)
  if (pos === 4 || pos === 12) {
    noiseHit(e, bus, { at: t, dur: 0.16, gain: 0.045, type: 'bandpass', freq: 1700, q: 0.7 })
  }
  // 하이햇
  if (pos % 2 === 0) {
    noiseHit(e, bus, { at: t, dur: 0.04, gain: pos % 4 === 0 ? 0.018 : 0.011, type: 'highpass', freq: 7000 })
  }
  // 가끔 나오는 멜로디
  if ((pos === 2 || pos === 6 || pos === 11) && Math.random() < 0.35) {
    const m = MELODY_NOTES[Math.floor(Math.random() * MELODY_NOTES.length)]
    tone(e, bus, { type: 'sine', freq: midiHz(m), at: t, dur: STEP * 6, gain: 0.03, attack: 0.03 })
    tone(e, bus, { type: 'sine', freq: midiHz(m + 12), at: t, dur: STEP * 2, gain: 0.006 })
  }
}

function startCrackle(e: Engine) {
  if (crackle) return
  // LP판 잡음: 아주 작은 쉬익 소리 + 드문 탁탁 소리
  const len = e.ctx.sampleRate * 2
  const buf = e.ctx.createBuffer(1, len, e.ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.12 + (Math.random() < 0.0004 ? (Math.random() - 0.5) * 3 : 0)
  const src = e.ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  const f = e.ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = 3000
  f.Q.value = 0.5
  const g = e.ctx.createGain()
  g.gain.value = 0.05
  src.connect(f).connect(g).connect(e.bgmBus)
  src.start()
  crackle = src
}

function tick() {
  const e = engine
  if (!e) return
  // 읽어주기 중에는 음악을 작게 (목소리가 잘 들리게)
  const target = isSpeaking() ? 0.12 : 0.42
  e.bgmBus.gain.setTargetAtTime(target, e.ctx.currentTime, 0.25)
  while (nextTime < e.ctx.currentTime + 0.25) {
    scheduleStep(e, step, nextTime)
    nextTime += STEP
    step++
  }
}

function startBgm() {
  const e = ensureEngine()
  if (!e || timer !== null) return
  step = 0
  nextTime = e.ctx.currentTime + 0.1
  e.bgmBus.gain.cancelScheduledValues(e.ctx.currentTime)
  e.bgmBus.gain.setValueAtTime(0.0001, e.ctx.currentTime)
  startCrackle(e)
  timer = window.setInterval(tick, 60)
  tick()
}

function stopBgm() {
  if (timer !== null) {
    window.clearInterval(timer)
    timer = null
  }
  const e = engine
  if (!e) return
  e.bgmBus.gain.cancelScheduledValues(e.ctx.currentTime)
  e.bgmBus.gain.setTargetAtTime(0, e.ctx.currentTime, 0.2)
  if (crackle) {
    const c = crackle
    crackle = null
    window.setTimeout(() => {
      try {
        c.stop()
      } catch {
        /* 이미 멈춤 */
      }
    }, 800)
  }
}

function refreshBgm() {
  const want = prefs.bgm && musicAllowed && unlocked && !document.hidden
  if (want) startBgm()
  else stopBgm()
}

// ---------- 공개 함수 ----------

export function isBgmPlaying(): boolean {
  return timer !== null
}

/** 설정(배경 음악, 효과음)을 반영한다 */
export function setSoundPrefs(next: { bgm: boolean; sfx: boolean }): void {
  prefs = { ...next }
  if (typeof document !== 'undefined') refreshBgm()
}

/** 교사용 화면처럼 음악이 필요 없는 곳에서 끈다 */
export function setMusicAllowed(allowed: boolean): void {
  musicAllowed = allowed
  if (typeof document !== 'undefined') refreshBgm()
}

/** 첫 사용자 입력에서 오디오를 깨운다 (브라우저 자동 재생 정책) */
export function installAudioUnlock(): void {
  if (typeof window === 'undefined' || !isAudioSupported()) return
  const unlock = () => {
    const e = ensureEngine()
    if (!e) return
    e.ctx.resume().then(() => {
      unlocked = true
      refreshBgm()
    })
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
  // 다른 탭으로 가면 음악을 멈추고, 돌아오면 다시 튼다
  document.addEventListener('visibilitychange', refreshBgm)
}
