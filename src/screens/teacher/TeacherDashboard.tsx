import { useState } from 'react'
import type { ReactNode } from 'react'
import { SettingsTab } from './SettingsTab'
import { ReportsTab } from './ReportsTab'
import { BankTab } from './BankTab'
import { BackupTab } from './BackupTab'

const TABS = [
  { id: 'settings', label: '⚙ 난이도·게임 설정' },
  { id: 'reports', label: '📊 학생 리포트' },
  { id: 'bank', label: '📚 문제은행 관리' },
  { id: 'backup', label: '💾 백업·복원' },
] as const
type TabId = (typeof TABS)[number]['id']

/** 교사용 대시보드 (가독성 글꼴 고정) */
export function TeacherDashboard({ onExit }: { onExit: () => void }) {
  const [tab, setTab] = useState<TabId>('settings')
  return (
    <div className="font-readable min-h-full bg-[#f3ebe0] text-cafe-ink">
      <header className="sticky top-0 z-20 border-b-4 border-cafe-ink bg-cafe-wood-dark text-cafe-cream">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <h1 className="text-xl font-bold">🔒 교사용 탭 · 시크릿 브루</h1>
          <button type="button" className="pixel-btn pixel-btn-cream ml-auto" onClick={onExit}>
            ← 게임 화면으로
          </button>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4" role="tablist" aria-label="교사용 메뉴">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-t-md border-3 border-b-0 border-cafe-ink px-4 py-2 font-semibold ${
                tab === t.id ? 'bg-[#f3ebe0] text-cafe-ink' : 'bg-[#5a3a32] text-cafe-cream hover:bg-[#6b473d]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl p-4" role="tabpanel">
        {tab === 'settings' && <SettingsTab />}
        {tab === 'reports' && <ReportsTab />}
        {tab === 'bank' && <BankTab />}
        {tab === 'backup' && <BackupTab />}
      </main>
    </div>
  )
}

export function Card({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="mb-4 rounded-lg border-3 border-cafe-ink bg-white p-4 shadow-[0_4px_0_#2a1a22]">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        <div className="ml-auto flex flex-wrap gap-2">{actions}</div>
      </div>
      {children}
    </section>
  )
}
