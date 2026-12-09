import { useRef, useState } from 'react'
import type { BackupFile } from '../../types'
import { useApp } from '../../context/AppContext'
import { downloadText, makeBackup, mergeOverrides, mergeRecords, parseBackup, sanitizeSettings, todayStamp } from '../../lib/storage'
import { Modal } from '../../components/ui/Modal'
import { Card } from './TeacherDashboard'

export function BackupTab() {
  const { settings, setSettings, a11y, setA11y, records, setRecords, overrides, setOverrides, notify } = useApp()
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<BackupFile | null>(null)

  const exportAll = () => {
    const data = makeBackup(settings, a11y, records, overrides)
    downloadText(`secret-brew-backup-${todayStamp()}.json`, JSON.stringify(data, null, 2))
    notify('백업 파일을 내려받았어요.')
  }

  const onFile = async (file: File) => {
    const text = await file.text()
    const parsed = parseBackup(text)
    if (!parsed) {
      notify('시크릿 브루 백업 파일이 아니거나 손상된 파일이에요. 아무것도 바꾸지 않았어요.', 'error')
      return
    }
    setPending(parsed)
  }

  const apply = (mode: 'overwrite' | 'merge') => {
    if (!pending) return
    if (mode === 'overwrite') {
      setSettings(sanitizeSettings(pending.settings))
      if (pending.a11y) setA11y(pending.a11y)
      setRecords(pending.records)
      setOverrides(pending.questionOverrides)
    } else {
      setRecords(mergeRecords(records, pending.records))
      setOverrides(mergeOverrides(overrides, pending.questionOverrides))
    }
    setPending(null)
    notify(mode === 'overwrite' ? '백업으로 덮어썼어요.' : '백업의 기록과 문항을 합쳤어요.')
  }

  const customCount = overrides.custom.length
  const editedCount = Object.keys(overrides.edited).length

  return (
    <>
      <Card title="전체 백업 내려받기">
        <p className="mb-3">
          설정, 학생 기록 {records.length}건, 문제은행 변경분(수정 {editedCount}개, 추가 {customCount}개, 숨김 {overrides.hidden.length}개)을 하나의 JSON 파일로 저장해요.
          이 데이터는 이 기기의 브라우저에만 있으니, 정기적으로 백업해 두세요.
        </p>
        <button type="button" className="pixel-btn" onClick={exportAll}>
          💾 백업 파일 내려받기
        </button>
      </Card>

      <Card title="백업 불러오기">
        <p className="mb-3">다른 기기나 예전에 저장한 백업 파일을 불러와요. 불러오기 전에 덮어쓸지 합칠지 고를 수 있어요.</p>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onFile(f)
            e.target.value = ''
          }}
        />
        <button type="button" className="pixel-btn pixel-btn-teal" onClick={() => fileRef.current?.click()}>
          📂 백업 파일 고르기
        </button>
      </Card>

      {pending && (
        <Modal title="백업을 어떻게 불러올까요?" onClose={() => setPending(null)}>
          <div className="font-readable flex flex-col gap-3">
            <p>
              백업 날짜: {new Date(pending.exportedAt).toLocaleString('ko-KR')}
              <br />
              기록 {pending.records.length}건, 추가 문항 {pending.questionOverrides.custom.length}개, 수정 문항 {Object.keys(pending.questionOverrides.edited).length}개
            </p>
            <button type="button" className="pixel-btn pixel-btn-teal !justify-start text-left" onClick={() => apply('merge')}>
              ➕ 합치기: 지금 기록은 그대로 두고 백업 내용을 더해요. (설정은 바꾸지 않음)
            </button>
            <button type="button" className="pixel-btn pixel-btn-rose !justify-start text-left" onClick={() => apply('overwrite')}>
              ⚠ 덮어쓰기: 지금 설정·기록·문제은행 변경분을 백업 내용으로 바꿔요.
            </button>
            <button type="button" className="pixel-btn pixel-btn-cream" onClick={() => setPending(null)}>
              취소
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
