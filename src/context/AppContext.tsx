import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { A11ySettings, PlayRecord, Question, QuestionOverrides, Settings } from '../types'
import { BUILTIN_QUESTIONS } from '../data/questions'
import { activeBank } from '../lib/questionBank'
import {
  KEYS,
  loadA11y,
  loadOverrides,
  loadRecords,
  loadSettings,
  saveValue,
} from '../lib/storage'
import { setSoundPrefs } from '../lib/sound'

interface Toast {
  id: number
  message: string
  tone: 'info' | 'error'
}

interface AppState {
  settings: Settings
  setSettings: (s: Settings) => void
  a11y: A11ySettings
  setA11y: (patch: Partial<A11ySettings>) => void
  records: PlayRecord[]
  setRecords: (r: PlayRecord[]) => void
  overrides: QuestionOverrides
  setOverrides: (o: QuestionOverrides) => void
  bank: Question[]
  notify: (message: string, tone?: Toast['tone']) => void
  toasts: Toast[]
}

const Ctx = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettingsState] = useState(loadSettings)
  const [a11y, setA11yState] = useState(loadA11y)
  const [records, setRecordsState] = useState(loadRecords)
  const [overrides, setOverridesState] = useState(loadOverrides)
  const [toasts, setToasts] = useState<Toast[]>([])

  const notify = useCallback((message: string, tone: Toast['tone'] = 'info') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, message, tone }])
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500)
  }, [])

  const persist = useCallback(
    <T,>(key: string, value: T) => {
      if (!saveValue(key, value)) notify('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.', 'error')
    },
    [notify],
  )

  const setSettings = useCallback((s: Settings) => {
    setSettingsState(s)
    persist(KEYS.settings, s)
  }, [persist])

  const setA11y = useCallback((patch: Partial<A11ySettings>) => {
    setA11yState((prev) => {
      const next = { ...prev, ...patch }
      persist(KEYS.a11y, next)
      return next
    })
  }, [persist])

  const setRecords = useCallback((r: PlayRecord[]) => {
    setRecordsState(r)
    persist(KEYS.records, r)
  }, [persist])

  const setOverrides = useCallback((o: QuestionOverrides) => {
    setOverridesState(o)
    persist(KEYS.overrides, o)
  }, [persist])

  // 접근성 설정을 문서 전체에 반영
  useEffect(() => {
    const el = document.documentElement
    el.dataset.font = a11y.readableFont ? 'readable' : 'pixel'
    el.dataset.size = a11y.fontSize
    el.dataset.motion = a11y.reduceMotion ? 'reduce' : 'full'
  }, [a11y.readableFont, a11y.fontSize, a11y.reduceMotion])

  // 소리 설정 반영
  useEffect(() => setSoundPrefs({ bgm: a11y.bgm, sfx: a11y.sfx }), [a11y.bgm, a11y.sfx])

  const bank = useMemo(() => activeBank(BUILTIN_QUESTIONS, overrides), [overrides])

  const value = useMemo<AppState>(
    () => ({ settings, setSettings, a11y, setA11y, records, setRecords, overrides, setOverrides, bank, notify, toasts }),
    [settings, setSettings, a11y, setA11y, records, setRecords, overrides, setOverrides, bank, notify, toasts],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppState {
  const v = useContext(Ctx)
  if (!v) throw new Error('AppProvider 안에서만 쓸 수 있어요.')
  return v
}
