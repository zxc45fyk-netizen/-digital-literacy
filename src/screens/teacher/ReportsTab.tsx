import { useMemo, useState } from 'react'
import type { AnswerLog, PlayRecord } from '../../types'
import { CATEGORY_LABELS, DIFFICULTY_LABELS } from '../../types'
import { useApp } from '../../context/AppContext'
import { downloadText, todayStamp } from '../../lib/storage'
import { formatDate } from '../../lib/korean'
import { Modal } from '../../components/ui/Modal'
import { Card } from './TeacherDashboard'
import { STEP_LABELS } from '../../data/questions/builder'

/** 상담 단계 점수 글자 (예: '12 / 15'). 예전 기록(단계 없음)은 빈칸 */
function stepScoreText(r: PlayRecord): string {
  return r.stepTotal ? `${r.stepScore ?? 0} / ${r.stepTotal}` : ''
}

/** 단계별 첫 시도 정오 (예: 'O O X O O') */
function stepMarks(a: AnswerLog): string {
  return (a.steps ?? []).map((st) => (st.firstTryCorrect ? 'O' : 'X')).join(' ')
}

function toCsv(records: PlayRecord[]): string {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = [
    '학생 이름',
    '플레이 일시',
    '난이도',
    '해결 방법 점수',
    '손님 수',
    '상담 단계 점수',
    '힌트 사용',
    '상담 ID',
    '상담 제목',
    '카테고리',
    '해결 방법 첫 시도 정답',
    '해결 방법 시도한 답',
    '단계별 첫 시도(1~5)',
    '단계별 시도한 답',
    '힌트',
    '제조 시도',
    '정답 보기',
  ]
  const rows = records.flatMap((r) =>
    r.answers.map((a) =>
      [
        r.studentName,
        formatDate(r.startedAt),
        DIFFICULTY_LABELS[r.difficulty],
        r.score,
        r.questionCount,
        stepScoreText(r),
        r.hintCount,
        a.questionId,
        a.questionTitle,
        CATEGORY_LABELS[a.category] ?? a.category,
        a.firstTryCorrect ? 'O' : 'X',
        a.attempts.join(' → '),
        stepMarks(a),
        (a.steps ?? []).map((st, i) => `${i + 1}단계: ${st.attempts.join(' → ')}`).join(' | '),
        a.hintUsed ? 'O' : '',
        a.brewSkipped ? '건너뜀' : a.brewAttempts,
        a.revealed ? 'O' : '',
      ]
        .map(esc)
        .join(','),
    ),
  )
  return '﻿' + [head.map(esc).join(','), ...rows].join('\n')
}

export function ReportsTab() {
  const { records, setRecords, notify } = useApp()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<'new' | 'old' | 'name'>('new')
  const [detail, setDetail] = useState<PlayRecord | null>(null)
  const [confirmAll, setConfirmAll] = useState(0)
  const [confirmOne, setConfirmOne] = useState<PlayRecord | null>(null)

  const list = useMemo(() => {
    const q = query.trim()
    const filtered = q ? records.filter((r) => r.studentName.includes(q)) : records
    return [...filtered].sort((a, b) =>
      sort === 'name' ? a.studentName.localeCompare(b.studentName, 'ko') : sort === 'old' ? a.startedAt.localeCompare(b.startedAt) : b.startedAt.localeCompare(a.startedAt),
    )
  }, [records, query, sort])

  return (
    <>
      <Card
        title={`학생별 플레이 결과 (${records.length}건)`}
        actions={
          <>
            <button
              type="button"
              className="pixel-btn pixel-btn-cream"
              disabled={!records.length}
              onClick={() => downloadText(`secret-brew-report-${todayStamp()}.json`, JSON.stringify(records, null, 2))}
            >
              ⬇ JSON
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-cream"
              disabled={!records.length}
              onClick={() => downloadText(`secret-brew-report-${todayStamp()}.csv`, toCsv(records), 'text/csv')}
            >
              ⬇ CSV (엑셀)
            </button>
            <button type="button" className="pixel-btn pixel-btn-rose" disabled={!records.length} onClick={() => setConfirmAll(1)}>
              🗑 전체 초기화
            </button>
          </>
        }
      >
        <div className="mb-3 flex flex-wrap gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="학생 이름으로 찾기"
            className="h-11 flex-1 rounded-md border-3 border-cafe-ink px-3"
            aria-label="학생 이름 검색"
          />
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-11 rounded-md border-3 border-cafe-ink px-2" aria-label="정렬">
            <option value="new">최근 순</option>
            <option value="old">오래된 순</option>
            <option value="name">이름 순</option>
          </select>
        </div>

        {list.length === 0 ? (
          <p className="py-6 text-center opacity-70">아직 기록이 없어요. 학생이 게임을 끝까지 마치면 여기에 저장돼요.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {list.map((r) => {
              const wrong = r.answers.filter((a) => !a.firstTryCorrect).length
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border-2 border-[#cbb9a6] bg-[#faf6ef] p-3">
                  <span className="min-w-24 text-lg font-bold">{r.studentName}</span>
                  <span className="text-sm">{formatDate(r.startedAt)}</span>
                  <span className="rounded bg-cafe-lamp px-2 text-sm">{DIFFICULTY_LABELS[r.difficulty]}</span>
                  <span>
                    해결 방법 <b>{r.score}</b> / {r.questionCount}
                  </span>
                  {r.stepTotal ? (
                    <span>
                      상담 단계 <b>{r.stepScore ?? 0}</b> / {r.stepTotal}
                    </span>
                  ) : null}
                  <span className="text-sm">힌트 {r.hintCount}회</span>
                  {wrong > 0 && <span className="text-sm text-[#a33a4a]">해결 방법 첫 시도 오답 {wrong}명</span>}
                  <span className="ml-auto flex gap-2">
                    <button type="button" className="pixel-btn pixel-btn-teal !min-h-10 !py-1" onClick={() => setDetail(r)}>
                      오답 노트 보기
                    </button>
                    <button type="button" className="pixel-btn pixel-btn-cream !min-h-10 !py-1" onClick={() => setConfirmOne(r)} aria-label={`${r.studentName} 기록 삭제`}>
                      삭제
                    </button>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {detail && <RecordDetail record={detail} onClose={() => setDetail(null)} />}

      {confirmOne && (
        <Modal title="이 기록을 삭제할까요?" onClose={() => setConfirmOne(null)}>
          <p className="font-readable mb-4">
            {confirmOne.studentName} ({formatDate(confirmOne.startedAt)}) 기록을 삭제해요. 되돌릴 수 없어요.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" className="pixel-btn pixel-btn-cream" onClick={() => setConfirmOne(null)}>
              취소
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-rose"
              onClick={() => {
                setRecords(records.filter((r) => r.id !== confirmOne.id))
                setConfirmOne(null)
                notify('기록을 삭제했어요.')
              }}
            >
              삭제
            </button>
          </div>
        </Modal>
      )}

      {confirmAll > 0 && (
        <Modal title={confirmAll === 1 ? '모든 기록을 지울까요?' : '정말 모두 지울까요? (마지막 확인)'} onClose={() => setConfirmAll(0)}>
          <p className="font-readable mb-4">
            {confirmAll === 1
              ? `학생 기록 ${records.length}건이 모두 지워져요. 먼저 [백업·복원] 탭에서 백업해 두기를 권해요.`
              : '이 작업은 되돌릴 수 없어요.'}
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" className="pixel-btn pixel-btn-cream" onClick={() => setConfirmAll(0)}>
              취소
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-rose"
              onClick={() => {
                if (confirmAll === 1) {
                  setConfirmAll(2)
                  return
                }
                setRecords([])
                setConfirmAll(0)
                notify('모든 기록을 지웠어요.')
              }}
            >
              {confirmAll === 1 ? '다음' : '모두 지우기'}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

function RecordDetail({ record, onClose }: { record: PlayRecord; onClose: () => void }) {
  const [onlyWrong, setOnlyWrong] = useState(false)
  // 한 단계라도 첫 시도에 틀린 상담을 '틀린 상담'으로 모은다
  const answers = onlyWrong ? record.answers.filter((a) => !a.firstTryCorrect || a.steps?.some((st) => !st.firstTryCorrect)) : record.answers
  return (
    <Modal title={`📒 ${record.studentName}의 오답 노트`} onClose={onClose} wide>
      <div className="font-readable">
        <p className="mb-3 flex flex-wrap gap-x-4 text-sm">
          <span>{formatDate(record.startedAt)} ~ {formatDate(record.finishedAt)}</span>
          <span>난이도: {DIFFICULTY_LABELS[record.difficulty]}</span>
          <span>
            해결 방법: {record.score} / {record.questionCount}
          </span>
          {record.stepTotal ? (
            <span>
              상담 단계: {record.stepScore ?? 0} / {record.stepTotal}
            </span>
          ) : null}
          <span>힌트: {record.hintCount}회</span>
        </p>
        <label className="mb-3 flex items-center gap-2">
          <input type="checkbox" className="h-5 w-5" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} />
          첫 시도에 틀린 단계가 있는 상담만 보기
        </label>
        <ol className="flex flex-col gap-2">
          {answers.map((a, i) => (
            <li key={`${a.questionId}-${i}`} className={`rounded-md border-2 p-3 ${a.firstTryCorrect ? 'border-[#9cc8a4] bg-[#eef8f0]' : 'border-[#e3a0a8] bg-[#fdf0f1]'}`}>
              <p className="flex flex-wrap items-center gap-2">
                <b>{a.firstTryCorrect ? '⭕ 해결 방법 첫 시도 정답' : '△ 해결 방법 첫 시도 오답'}</b>
                <span className="font-semibold">
                  [{a.questionId}] {a.questionTitle}
                </span>
                <span className="text-sm opacity-70">{CATEGORY_LABELS[a.category] ?? a.category}</span>
                {a.hintUsed && <span className="rounded bg-cafe-lamp px-2 text-xs">힌트 사용</span>}
                {a.revealed && <span className="rounded bg-[#f0a3a9] px-2 text-xs">정답 보기로 넘어감</span>}
                {a.brewSkipped ? <span className="text-xs opacity-70">음료 만들기 건너뜀</span> : a.brewAttempts > 1 && <span className="text-xs opacity-70">음료 {a.brewAttempts}번 만에 성공</span>}
              </p>
              {a.steps && a.steps.length > 0 ? (
                <ol className="mt-2 flex flex-col gap-1 text-sm">
                  {a.steps.map((st, j) => (
                    <li key={j} className="rounded bg-white/70 px-2 py-1">
                      <b className={st.firstTryCorrect ? 'text-[#2f7a45]' : 'text-[#a33a4a]'}>
                        {st.firstTryCorrect ? '⭕' : '△'} {j + 1}단계 · {STEP_LABELS[j]}
                      </b>
                      {st.hintUsed && <span className="ml-2 rounded bg-cafe-lamp px-1 text-xs">힌트</span>}
                      <AttemptList attempts={st.attempts} revealed={j === a.steps!.length - 1 && a.revealed} />
                    </li>
                  ))}
                </ol>
              ) : (
                <AttemptList attempts={a.attempts} revealed={a.revealed} />
              )}
            </li>
          ))}
        </ol>
        {answers.length === 0 && <p className="py-4 text-center">첫 시도에 틀린 상담이 없어요. 👏</p>}
      </div>
    </Modal>
  )
}

/** 시도한 답을 순서대로 보여 준다 (마지막이 정답, 정답 보기로 넘어갔으면 모두 오답) */
function AttemptList({ attempts, revealed }: { attempts: string[]; revealed?: boolean }) {
  if (attempts.length === 0) return null
  return (
    <ol className="mt-1 list-inside list-decimal text-sm">
      {attempts.map((t, j) => (
        <li key={j} className={j === attempts.length - 1 && !revealed ? 'text-[#2f7a45]' : 'text-[#a33a4a]'}>
          {t}
          {j === attempts.length - 1 && !revealed ? ' (정답)' : ' (오답)'}
        </li>
      ))}
    </ol>
  )
}
