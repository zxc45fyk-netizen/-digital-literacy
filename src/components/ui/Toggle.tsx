interface Props {
  label: string
  description?: string
  checked: boolean
  onChange: (v: boolean) => void
}

/** 크고 분명한 켜기/끄기 스위치 (글자로도 상태 표시) */
export function Toggle({ label, description, checked, onChange }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-md border-3 border-cafe-ink bg-white/70 px-3 py-2 text-left"
    >
      <span>
        <span className="block">{label}</span>
        {description && <span className="font-readable block text-sm opacity-75">{description}</span>}
      </span>
      <span
        className={`relative inline-flex h-9 w-20 shrink-0 items-center rounded-md border-3 border-cafe-ink px-1 text-sm ${
          checked ? 'justify-end bg-cafe-mint' : 'justify-start bg-[#d8ccc0]'
        }`}
      >
        <span className="absolute inset-0 flex items-center justify-center">{checked ? '켬' : '끔'}</span>
        <span className="relative h-6 w-6 rounded-sm border-2 border-cafe-ink bg-cafe-paper" />
      </span>
    </button>
  )
}
