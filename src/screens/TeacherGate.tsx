import { useState } from 'react'
import { Modal } from '../components/ui/Modal'

function makeProblem() {
  const r = () => 10 + Math.floor(Math.random() * 90)
  return { a: r(), b: r() }
}

/** 교사용 탭 진입: 매번 새로 만드는 두 자리 수 덧셈 문제 */
export function TeacherGate({ onPass, onClose }: { onPass: () => void; onClose: () => void }) {
  const [p, setP] = useState(makeProblem)
  const [value, setValue] = useState('')
  const [error, setError] = useState(false)

  return (
    <Modal title="🔒 교사용 탭" onClose={onClose}>
      <form
        className="font-readable flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (Number(value) === p.a + p.b) onPass()
          else {
            setError(true)
            setP(makeProblem())
            setValue('')
          }
        }}
      >
        <p>선생님 확인을 위해 아래 덧셈의 답을 입력해 주세요.</p>
        <p className="text-center text-3xl" aria-live="polite">
          {p.a} + {p.b} = ?
        </p>
        <input
          inputMode="numeric"
          pattern="[0-9]*"
          value={value}
          onChange={(e) => {
            setValue(e.target.value.replace(/\D/g, ''))
            setError(false)
          }}
          className="min-h-12 rounded-md border-3 border-cafe-ink bg-white px-3 text-center text-2xl"
          aria-label="덧셈 답"
          maxLength={3}
        />
        {error && (
          <p className="text-[#a33a4a]" role="alert">
            다시 확인해 주세요. 새 문제를 냈어요.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="pixel-btn pixel-btn-cream" onClick={onClose}>
            취소
          </button>
          <button type="submit" className="pixel-btn" disabled={!value}>
            확인
          </button>
        </div>
      </form>
    </Modal>
  )
}
