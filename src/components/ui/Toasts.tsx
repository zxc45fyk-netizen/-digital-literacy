import { useApp } from '../../context/AppContext'

export function Toasts() {
  const { toasts } = useApp()
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2" aria-live="assertive">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`anim-pop font-readable rounded-md border-3 border-cafe-ink px-4 py-2 text-cafe-ink shadow-[0_4px_0_#2a1a22] ${
            t.tone === 'error' ? 'bg-[#f0a3a9]' : 'bg-cafe-lamp'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  )
}
