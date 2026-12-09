import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { useApp } from '../../context/AppContext'
import { GLOSSARY_SORTED } from '../../data/glossary'

/** 쉬운 말 모드에서 어려운 낱말에 점선 밑줄 + 눌러서 보는 풀이를 붙인다 */
export function RichText({ text }: { text: string }) {
  const { a11y } = useApp()
  if (!a11y.easyMode) return <>{text}</>
  return <>{splitTerms(text)}</>
}

function splitTerms(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let rest = text
  let key = 0
  while (rest.length) {
    let best: { idx: number; term: string; easy: string } | null = null
    for (const g of GLOSSARY_SORTED) {
      const idx = rest.indexOf(g.term)
      if (idx !== -1 && (!best || idx < best.idx || (idx === best.idx && g.term.length > best.term.length))) {
        best = { idx, term: g.term, easy: g.easy }
      }
    }
    if (!best) {
      out.push(rest)
      break
    }
    if (best.idx > 0) out.push(rest.slice(0, best.idx))
    out.push(<Term key={key++} term={best.term} easy={best.easy} />)
    rest = rest.slice(best.idx + best.term.length)
  }
  return out
}

function Term({ term, easy }: { term: string; easy: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <span className="relative inline">
      <button
        type="button"
        className="term inline text-inherit"
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((o) => !o)
        }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
      >
        {term}
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className="anim-pop font-readable absolute bottom-full left-1/2 z-30 mb-2 w-max max-w-64 -translate-x-1/2 rounded-md border-3 border-cafe-ink bg-cafe-lamp px-3 py-2 text-base leading-snug text-cafe-ink shadow-[0_4px_0_#2a1a22]"
        >
          <b>{term}</b>: {easy}
        </span>
      )}
    </span>
  )
}
