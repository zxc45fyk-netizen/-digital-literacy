import { STEP_LABELS } from '../../data/questions/builder'

interface Props {
  /** 지금 단계 (0~4). 5 이상이면 모두 끝남 */
  current: number
}

/** 상담 5단계 진행 표시: 지난 단계 ✔, 지금 단계 강조 */
export function StepProgress({ current }: Props) {
  return (
    <ol
      className="flex flex-wrap items-stretch gap-1.5"
      aria-label={`상담 ${Math.min(current + 1, STEP_LABELS.length)}단계 / ${STEP_LABELS.length}단계`}
    >
      {STEP_LABELS.map((label, i) => {
        const done = i < current
        const now = i === current
        return (
          <li
            key={label}
            aria-current={now ? 'step' : undefined}
            className={`flex min-h-9 flex-1 items-center justify-center gap-1 rounded-md border-2 px-2 py-1 text-center text-[0.9rem] leading-tight ${
              now
                ? 'border-cafe-ink bg-cafe-amber font-bold text-cafe-ink shadow-[0_3px_0_#2a1a22]'
                : done
                  ? 'border-cafe-ink/60 bg-cafe-mint text-cafe-ink'
                  : 'border-cafe-cream/30 bg-black/20 text-cafe-cream/80'
            }`}
          >
            <span aria-hidden>{done ? '✔' : `${i + 1}`}</span>
            <span>{label}</span>
            {done && <span className="sr-only"> (끝남)</span>}
          </li>
        )
      })}
    </ol>
  )
}
