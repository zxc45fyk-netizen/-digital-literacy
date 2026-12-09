import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Choice, Question } from '../../types'
import { CATEGORY_IDS, CATEGORY_LABELS } from '../../types'
import { CUSTOMERS } from '../../data/customers'
import { DRINKS } from '../../data/drinks'
import { DEFAULT_GUIDE_TEXT, makeOrderLine } from '../../data/questions/builder'
import { MATCH_REASON_LABELS, matchAnswer } from '../../lib/answerMatcher'
import { hasErrors, validateQuestion } from '../../lib/questionBank'
import { Modal } from '../../components/ui/Modal'

interface Props {
  initial: Question
  isNew: boolean
  onSave: (q: Question) => void
  onCancel: () => void
}

const inputCls = 'w-full rounded-md border-2 border-cafe-ink bg-white px-3 py-2'

/** 문항 추가/수정 폼 */
export function QuestionEditor({ initial, isNew, onSave, onCancel }: Props) {
  const [q, setQ] = useState<Question>(initial)
  const [tried, setTried] = useState(false)
  const [testInput, setTestInput] = useState('')
  const issues = useMemo(() => validateQuestion(q), [q])
  const set = <K extends keyof Question>(k: K, v: Question[K]) => setQ((prev) => ({ ...prev, [k]: v }))

  const testResult = testInput.trim() ? matchAnswer(testInput, q.high.acceptedKeywords, q.high.rejectKeywords) : null

  return (
    <Modal title={isNew ? '＋ 새 문항 추가' : `✏ 문항 수정 (${q.id})`} onClose={onCancel} wide>
      <form
        className="font-readable flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          setTried(true)
          if (!hasErrors(issues)) onSave(q)
        }}
      >
        <Section title="기본 정보">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="제목 (교사용 목록에 보여요)">
              <input className={inputCls} value={q.title} onChange={(e) => set('title', e.target.value)} />
            </Field>
            <Field label="카테고리">
              <select className={inputCls} value={q.category} onChange={(e) => set('category', e.target.value as Question['category'])}>
                {CATEGORY_IDS.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="손님 캐릭터">
              <select className={inputCls} value={q.customerId} onChange={(e) => set('customerId', e.target.value)}>
                {CUSTOMERS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="주문 음료">
              <select className={inputCls} value={q.drinkId} onChange={(e) => set('drinkId', e.target.value)}>
                {DRINKS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="주문 대사">
            <div className="flex gap-2">
              <input className={inputCls} value={q.orderLine} onChange={(e) => set('orderLine', e.target.value)} />
              <button
                type="button"
                className="pixel-btn pixel-btn-cream shrink-0 !text-sm"
                onClick={() => {
                  const worry = window.prompt('주문 끝에 붙일 걱정 한마디 (예: 이상한 문자를 받아서 걱정돼요.)', '') ?? ''
                  set('orderLine', makeOrderLine(q.customerId, q.drinkId, worry))
                }}
              >
                손님·음료로 다시 만들기
              </button>
            </div>
          </Field>
        </Section>

        <Section title="고민 이야기와 질문">
          <Field label="고민 이야기 (2~4문장)">
            <textarea className={inputCls} rows={3} value={q.story} onChange={(e) => set('story', e.target.value)} />
          </Field>
          <Field label="쉬운 말 고민 이야기">
            <textarea className={inputCls} rows={2} value={q.easyStory} onChange={(e) => set('easyStory', e.target.value)} />
          </Field>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="상담 질문">
              <input className={inputCls} value={q.question} onChange={(e) => set('question', e.target.value)} />
            </Field>
            <Field label="쉬운 말 질문">
              <input className={inputCls} value={q.easyQuestion} onChange={(e) => set('easyQuestion', e.target.value)} />
            </Field>
          </div>
        </Section>

        <Section title="하 난이도 (2지선다)">
          <ChoicesEditor choices={q.low.choices} onChange={(c) => set('low', { choices: c as [Choice, Choice] })} name="low" />
        </Section>
        <Section title="중 난이도 (3지선다: 정답 1 + 헷갈리는 오답 1 + 분명한 오답 1)">
          <ChoicesEditor choices={q.mid.choices} onChange={(c) => set('mid', { choices: c as [Choice, Choice, Choice] })} name="mid" />
        </Section>

        <Section title="상 난이도 (주관식)">
          <Field label="주관식 질문">
            <input className={inputCls} value={q.high.prompt} onChange={(e) => set('high', { ...q.high, prompt: e.target.value })} />
          </Field>
          <Field label="입력 안내 (입력창 위에 보여요. 비우면 기본 안내)">
            <textarea
              className={`${inputCls} min-h-16`}
              value={q.high.guideText ?? ''}
              placeholder={DEFAULT_GUIDE_TEXT}
              onChange={(e) => set('high', { ...q.high, guideText: e.target.value || undefined })}
            />
          </Field>
          <Field label="모범 답안 (정답 보기에 나와요)">
            <input className={inputCls} value={q.high.modelAnswer} onChange={(e) => set('high', { ...q.high, modelAnswer: e.target.value })} />
          </Field>
          <KeywordEditor
            label="✅ 인정 키워드 (이 낱말이 들어 있으면 정답, 5~8개 이상 권장: 동의어·줄임말·활용형)"
            words={q.high.acceptedKeywords}
            onChange={(w) => set('high', { ...q.high, acceptedKeywords: w })}
            tone="ok"
          />
          <KeywordEditor
            label="⛔ 거부 키워드 (위험한 행동 낱말. '안/않/지 마' 같은 부정형과 '선생님께' 같은 표현은 자동 예외)"
            words={q.high.rejectKeywords ?? []}
            onChange={(w) => set('high', { ...q.high, rejectKeywords: w })}
            tone="no"
          />
          <div className="rounded-md border-2 border-dashed border-cafe-ink bg-[#fffbe8] p-3">
            <p className="mb-2 font-semibold">🧪 주관식 판정 미리 시험해 보기</p>
            <input className={inputCls} value={testInput} onChange={(e) => setTestInput(e.target.value)} placeholder="학생이 쓸 만한 답을 넣어 보세요" />
            {testResult && (
              <p className={`mt-2 font-semibold ${testResult.correct ? 'text-[#2f7a45]' : 'text-[#a33a4a]'}`} role="status">
                {testResult.correct ? '⭕ 정답' : '✕ 오답'} · {MATCH_REASON_LABELS[testResult.reason]}
                {testResult.matchedKeyword && ` (인정 키워드: ${testResult.matchedKeyword})`}
                {testResult.rejectedKeyword && ` (거부 키워드: ${testResult.rejectedKeyword})`}
              </p>
            )}
          </div>
        </Section>

        <Section title="도움말과 피드백">
          <Field label="힌트 (정답을 떠올릴 수 있는 단서)">
            <input className={inputCls} value={q.hint} onChange={(e) => set('hint', e.target.value)} />
          </Field>
          <Field label="정답 피드백 (손님의 감사 인사 + 대처법. {name}은 학생 이름으로 바뀌어요)">
            <textarea className={inputCls} rows={2} value={q.correctFeedback} onChange={(e) => set('correctFeedback', e.target.value)} />
          </Field>
          <Field label="오늘의 보안 레시피 (핵심 한 줄)">
            <input className={inputCls} value={q.tip} onChange={(e) => set('tip', e.target.value)} />
          </Field>
        </Section>

        {(tried || issues.some((i) => i.level === 'warning')) && issues.length > 0 && (
          <ul className="rounded-md border-2 border-[#e3a0a8] bg-[#fdf0f1] p-3 text-sm" role="alert">
            {issues
              .filter((i) => tried || i.level === 'warning')
              .map((i) => (
                <li key={i.message} className={i.level === 'error' ? 'text-[#a33a4a]' : 'text-[#8a5a00]'}>
                  {i.level === 'error' ? '• ' : '⚠ '}
                  {i.message}
                </li>
              ))}
          </ul>
        )}

        <div className="sticky -bottom-5 -mx-5 flex px-5 pb-5 justify-end gap-2 border-t-2 border-cafe-ink/20 bg-cafe-paper pt-3">
          <button type="button" className="pixel-btn pixel-btn-cream" onClick={onCancel}>
            취소
          </button>
          <button type="submit" className="pixel-btn">
            💾 저장하기
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-md border-2 border-[#cbb9a6] bg-white/60 p-3">
      <legend className="px-1 font-bold">{title}</legend>
      {children}
    </fieldset>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-semibold">{label}</span>
      <span className="text-base">{children}</span>
    </label>
  )
}

function ChoicesEditor({ choices, onChange, name }: { choices: Choice[]; onChange: (c: Choice[]) => void; name: string }) {
  const update = (i: number, patch: Partial<Choice>) => onChange(choices.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  return (
    <div className="flex flex-col gap-3">
      {choices.map((c, i) => (
        <div key={i} className={`rounded-md border-2 p-2 ${c.correct ? 'border-[#9cc8a4] bg-[#eef8f0]' : 'border-[#e0d2c0] bg-[#fbf7f1]'}`}>
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <b>{i + 1}번 선택지</b>
            <label className="flex items-center gap-1">
              <input
                type="radio"
                name={`${name}-correct`}
                checked={c.correct}
                onChange={() => onChange(choices.map((x, j) => ({ ...x, correct: j === i })))}
                className="h-5 w-5"
              />
              정답
            </label>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            <input className={inputCls} value={c.text} placeholder="선택지 문장" onChange={(e) => update(i, { text: e.target.value })} aria-label={`${i + 1}번 선택지 문장`} />
            <input
              className={inputCls}
              value={c.easyText ?? ''}
              placeholder="쉬운 말 문장 (선택)"
              onChange={(e) => update(i, { easyText: e.target.value || undefined })}
              aria-label={`${i + 1}번 쉬운 말 문장`}
            />
          </div>
          <input
            className={`${inputCls} mt-2`}
            value={c.explanation}
            placeholder={c.correct ? '정답 설명 (핵심 대처법)' : '왜 위험한지 다정하게 설명'}
            onChange={(e) => update(i, { explanation: e.target.value })}
            aria-label={`${i + 1}번 설명`}
          />
        </div>
      ))}
    </div>
  )
}

function KeywordEditor({ label, words, onChange, tone }: { label: string; words: string[]; onChange: (w: string[]) => void; tone: 'ok' | 'no' }) {
  const [draft, setDraft] = useState('')
  const add = () => {
    const parts = draft
      .split(/[,，\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (!parts.length) return
    onChange([...new Set([...words, ...parts])])
    setDraft('')
  }
  return (
    <div className="flex flex-col gap-2 text-sm">
      <span className="font-semibold">{label}</span>
      <div className="flex flex-wrap gap-1">
        {words.map((w) => (
          <span key={w} className={`inline-flex items-center gap-1 rounded-full border-2 border-cafe-ink px-2 py-0.5 ${tone === 'ok' ? 'bg-[#d8f0dc]' : 'bg-[#f8d6da]'}`}>
            {w}
            <button type="button" className="px-1 font-bold" onClick={() => onChange(words.filter((x) => x !== w))} aria-label={`${w} 지우기`}>
              ×
            </button>
          </span>
        ))}
        {words.length === 0 && <span className="opacity-60">아직 없어요.</span>}
      </div>
      <div className="flex gap-2">
        <input
          className={inputCls}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          placeholder="낱말 입력 후 Enter (쉼표로 여러 개)"
        />
        <button type="button" className="pixel-btn pixel-btn-cream shrink-0" onClick={add}>
          추가
        </button>
      </div>
      {tone === 'ok' && <span className="opacity-70">개수: {words.length}개</span>}
    </div>
  )
}
