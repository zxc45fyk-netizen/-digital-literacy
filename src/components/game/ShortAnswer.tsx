import { useEffect, useRef, useState } from 'react'
import { SpeakButton } from '../ui/SpeakButton'

interface Props {
  prompt: string
  guideText: string
  attempts: number
  canReveal: boolean
  onSubmit: (value: string) => void
  onReveal: () => void
}

/** 상(주관식): 쓰기 안내 + 입력창 + 제출. Enter로도 제출 */
export function ShortAnswer({ prompt, guideText, attempts, canReveal, onSubmit, onReveal }: Props) {
  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true })
  }, [])

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-2 rounded-md border-2 border-dashed border-cafe-teal bg-[#e8f5f2] px-3 py-2">
        <div className="flex-1" id="guide-text">
          <p className="text-[1.1rem]">✏ {prompt}</p>
          <p className="font-readable mt-0.5 text-[0.95rem] leading-snug">
            <span className="mr-1 rounded-sm bg-cafe-teal px-1.5 text-sm text-white">쓰기 안내</span>
            {guideText}
          </p>
        </div>
        <SpeakButton text={`${prompt} ${guideText}`} size="sm" label="쓰기 안내 읽어주기" />
      </div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit(value)
          setValue('')
          inputRef.current?.focus()
          // 피드백이 생기면 입력창이 화면 밖으로 밀리지 않게
          window.setTimeout(() => inputRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50)
        }}
      >
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="font-readable min-h-14 min-w-0 flex-1 rounded-md border-3 border-cafe-ink bg-white px-3 text-xl text-cafe-ink"
          placeholder="여기에 답을 써요"
          aria-label="답 쓰기"
          aria-describedby="guide-text"
          autoComplete="off"
          maxLength={60}
        />
        <button type="submit" className="pixel-btn !min-h-14 text-lg">
          제출하기 ✔
        </button>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        {attempts > 0 && <p className="text-sm opacity-75">지금까지 {attempts}번 써 봤어요.</p>}
        {canReveal && (
          <button type="button" className="pixel-btn pixel-btn-teal ml-auto" onClick={onReveal}>
            📖 정답 보고 넘어가기
          </button>
        )}
      </div>
    </div>
  )
}
