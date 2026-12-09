import { useMemo, useState } from 'react'
import type { CategoryId, Question } from '../../types'
import { CATEGORY_IDS, CATEGORY_LABELS } from '../../types'
import { useApp } from '../../context/AppContext'
import { BUILTIN_QUESTIONS } from '../../data/questions'
import { CUSTOMERS } from '../../data/customers'
import { DRINKS } from '../../data/drinks'
import { CATEGORY_GUIDE, DEFAULT_HIGH_PROMPT, defaultSteps, makeOrderLine } from '../../data/questions/builder'
import { EMPTY_OVERRIDES } from '../../lib/storage'
import { listBank, nextCustomId } from '../../lib/questionBank'
import type { BankEntry } from '../../lib/questionBank'
import { Modal } from '../../components/ui/Modal'
import { Card } from './TeacherDashboard'
import { QuestionEditor } from './QuestionEditor'

type Filter = CategoryId | 'all'

function blankQuestion(id: string, category: CategoryId): Question {
  const customerId = CUSTOMERS[0].id
  const drinkId = DRINKS[0].id
  const choice = (correct: boolean) => ({ text: '', correct, explanation: '' })
  return {
    id,
    category,
    title: '',
    customerId,
    drinkId,
    orderLine: makeOrderLine(customerId, drinkId, ''),
    story: '',
    easyStory: '',
    steps: defaultSteps(),
    question: '',
    easyQuestion: '',
    low: { choices: [choice(true), choice(false)] },
    mid: { choices: [choice(true), choice(false), choice(false)] },
    high: { prompt: DEFAULT_HIGH_PROMPT, acceptedKeywords: [], rejectKeywords: [], modelAnswer: '', guideText: CATEGORY_GUIDE[category] },
    hint: '',
    correctFeedback: '',
    tip: '',
    source: 'custom',
  }
}

export function BankTab() {
  const { overrides, setOverrides, notify } = useApp()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [showHidden, setShowHidden] = useState(true)
  const [editing, setEditing] = useState<{ q: Question; isNew: boolean; status: BankEntry['status'] } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Question | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [newCategory, setNewCategory] = useState<CategoryId>('sns')

  const entries = useMemo(() => listBank(BUILTIN_QUESTIONS, overrides), [overrides])
  const filtered = useMemo(() => {
    const q = query.trim().replace(/\s+/g, '')
    return entries.filter((e) => {
      if (filter !== 'all' && e.question.category !== filter) return false
      if (!showHidden && e.hidden) return false
      if (!q) return true
      const qq = e.question
      const hay = [qq.id, qq.title, qq.story, ...(qq.steps ?? []).map((s) => s.reply), qq.question, qq.tip, ...qq.high.acceptedKeywords].join(' ').replace(/\s+/g, '')
      return hay.includes(q)
    })
  }, [entries, filter, query, showHidden])

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: 0 }
    for (const e of entries) {
      if (e.hidden) continue
      c.all++
      c[e.question.category] = (c[e.question.category] ?? 0) + 1
    }
    return c
  }, [entries])

  const save = (q: Question, status: BankEntry['status']) => {
    if (status === 'custom') {
      const exists = overrides.custom.some((c) => c.id === q.id)
      const custom = exists ? overrides.custom.map((c) => (c.id === q.id ? q : c)) : [...overrides.custom, q]
      setOverrides({ ...overrides, custom })
    } else {
      setOverrides({ ...overrides, edited: { ...overrides.edited, [q.id]: { ...q, source: 'builtin' } } })
    }
    setEditing(null)
    notify(`"${q.title}" 상담을 저장했어요.`)
  }

  const toggleHidden = (id: string, hide: boolean) => {
    const hidden = hide ? [...new Set([...overrides.hidden, id])] : overrides.hidden.filter((x) => x !== id)
    setOverrides({ ...overrides, hidden })
    notify(hide ? '상담을 숨겼어요. 게임에 나오지 않아요.' : '상담을 다시 보이게 했어요.')
  }

  const restoreOriginal = (id: string) => {
    const edited = { ...overrides.edited }
    delete edited[id]
    setOverrides({ ...overrides, edited })
    notify('처음 상담 내용으로 되돌렸어요.')
  }

  return (
    <>
      <Card
        title={`문제은행 (출제 가능 상담 ${counts.all}개)`}
        actions={
          <>
            <select value={newCategory} onChange={(e) => setNewCategory(e.target.value as CategoryId)} className="h-11 rounded-md border-3 border-cafe-ink px-2" aria-label="새 상담 카테고리">
              {CATEGORY_IDS.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="pixel-btn"
              onClick={() => setEditing({ q: blankQuestion(nextCustomId(overrides), newCategory), isNew: true, status: 'custom' })}
            >
              ＋ 새 상담 추가
            </button>
            <button type="button" className="pixel-btn pixel-btn-cream" onClick={() => setConfirmReset(true)}>
              ↺ 기본 문제은행으로
            </button>
          </>
        }
      >
        <div className="mb-3 flex flex-wrap gap-1" role="tablist" aria-label="카테고리">
          {(['all', ...CATEGORY_IDS] as Filter[]).map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={filter === c}
              onClick={() => setFilter(c)}
              className={`rounded-md border-2 border-cafe-ink px-3 py-1 text-sm ${filter === c ? 'bg-cafe-lamp font-bold' : 'bg-[#faf6ef]'}`}
            >
              {c === 'all' ? '전체' : CATEGORY_LABELS[c]} ({counts[c] ?? 0})
            </button>
          ))}
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="제목, 지문, 키워드, ID로 찾기"
            className="h-11 flex-1 rounded-md border-3 border-cafe-ink px-3"
            aria-label="상담 검색"
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-5 w-5" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} />
            숨긴 상담도 보기
          </label>
        </div>
        <p className="mb-2 text-sm opacity-70">상담 {filtered.length}개</p>
        <ul className="flex flex-col gap-2">
          {filtered.map((e) => {
            const q = e.question
            return (
              <li key={q.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border-2 p-3 ${e.hidden ? 'border-dashed border-[#bbb] bg-[#eee] opacity-70' : 'border-[#cbb9a6] bg-[#faf6ef]'}`}>
                <span className="w-20 font-mono text-sm">{q.id}</span>
                <span className="min-w-40 flex-1 font-semibold">{q.title || '(제목 없음)'}</span>
                <span className="text-xs opacity-70">{CATEGORY_LABELS[q.category]}</span>
                {e.status === 'edited' && <span className="rounded bg-cafe-lamp px-2 text-xs">수정됨</span>}
                {e.status === 'custom' && <span className="rounded bg-[#7cc0bd] px-2 text-xs">교사 추가</span>}
                {e.hidden && <span className="rounded bg-[#ccc] px-2 text-xs">숨김</span>}
                <span className="flex gap-2">
                  <button type="button" className="pixel-btn pixel-btn-teal !min-h-10 !py-1" onClick={() => setEditing({ q: structuredClone(q), isNew: false, status: e.status })}>
                    수정
                  </button>
                  {e.status === 'edited' && (
                    <button type="button" className="pixel-btn pixel-btn-cream !min-h-10 !py-1" onClick={() => restoreOriginal(q.id)}>
                      원래대로
                    </button>
                  )}
                  {e.status === 'custom' ? (
                    <button type="button" className="pixel-btn pixel-btn-rose !min-h-10 !py-1" onClick={() => setConfirmDelete(q)}>
                      삭제
                    </button>
                  ) : (
                    <button type="button" className="pixel-btn pixel-btn-cream !min-h-10 !py-1" onClick={() => toggleHidden(q.id, !e.hidden)}>
                      {e.hidden ? '다시 보이기' : '숨기기'}
                    </button>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      </Card>

      {editing && (
        <QuestionEditor
          initial={editing.q}
          isNew={editing.isNew}
          onCancel={() => setEditing(null)}
          onSave={(q) => save(q, editing.status)}
        />
      )}

      {confirmDelete && (
        <Modal title="이 상담을 삭제할까요?" onClose={() => setConfirmDelete(null)}>
          <p className="font-readable mb-4">"{confirmDelete.title}" 상담을 삭제해요. 되돌릴 수 없어요.</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="pixel-btn pixel-btn-cream" onClick={() => setConfirmDelete(null)}>
              취소
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-rose"
              onClick={() => {
                setOverrides({ ...overrides, custom: overrides.custom.filter((c) => c.id !== confirmDelete.id) })
                setConfirmDelete(null)
                notify('상담을 삭제했어요.')
              }}
            >
              삭제
            </button>
          </div>
        </Modal>
      )}

      {confirmReset && (
        <Modal title="기본 문제은행으로 되돌릴까요?" onClose={() => setConfirmReset(false)}>
          <p className="font-readable mb-4">
            수정한 상담 {Object.keys(overrides.edited).length}개, 추가한 상담 {overrides.custom.length}개, 숨긴 상담 {overrides.hidden.length}개가 모두 처음 상태로 돌아가요.
            먼저 백업해 두기를 권해요.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" className="pixel-btn pixel-btn-cream" onClick={() => setConfirmReset(false)}>
              취소
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-rose"
              onClick={() => {
                setOverrides(EMPTY_OVERRIDES)
                setConfirmReset(false)
                notify('기본 문제은행 50개 상담으로 되돌렸어요.')
              }}
            >
              되돌리기
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
