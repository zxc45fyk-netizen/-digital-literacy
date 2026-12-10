import { useApp } from '../../context/AppContext'
import { isTTSSupported, speak } from '../../lib/tts'
import { isAudioSupported, playSfx } from '../../lib/sound'
import type { FontSize, TextSpeed } from '../../types'
import { Modal } from './Modal'
import { Toggle } from './Toggle'

const FONT_SIZES: { v: FontSize; label: string }[] = [
  { v: 'normal', label: '보통' },
  { v: 'large', label: '크게' },
  { v: 'xlarge', label: '아주 크게' },
]
const SPEEDS: { v: TextSpeed; label: string }[] = [
  { v: 'slow', label: '느리게' },
  { v: 'normal', label: '보통' },
  { v: 'fast', label: '빠르게' },
]
const RATES = [
  { v: 0.7, label: '천천히' },
  { v: 0.9, label: '보통' },
  { v: 1.1, label: '조금 빠르게' },
]

/** 접근성 설정 (학생 화면과 교사용 탭에서 함께 사용) */
export function A11ySettingsForm() {
  const { a11y, setA11y } = useApp()
  const tts = isTTSSupported()
  return (
    <div className="flex flex-col gap-3">
      {tts ? (
        <Toggle
          label="🔊 자동 읽어주기"
          description="새 대사와 문제가 나오면 소리 내어 읽어 줘요."
          checked={a11y.autoRead}
          onChange={(v) => setA11y({ autoRead: v })}
        />
      ) : (
        <p className="font-readable rounded-md bg-cafe-rose/30 p-2 text-sm">이 기기에서는 읽어주기를 쓸 수 없어요.</p>
      )}
      <Toggle
        label="🌱 쉬운 말 모드"
        description="어려운 낱말을 쉬운 말로 바꾸고, 낱말 풀이를 보여 줘요."
        checked={a11y.easyMode}
        onChange={(v) => setA11y({ easyMode: v })}
      />
      <Toggle
        label="🕹 픽셀 글꼴"
        description="게임 느낌의 네모난 글꼴로 바꿔요. 화면 크기에 따라 글자가 조금 거칠게 보일 수 있어요."
        checked={a11y.pixelFont}
        onChange={(v) => setA11y({ pixelFont: v })}
      />
      <Toggle
        label="🐢 움직임 줄이기"
        description="비, 조명 깜빡임, 글자 타이핑 효과를 줄여요."
        checked={a11y.reduceMotion}
        onChange={(v) => setA11y({ reduceMotion: v })}
      />
      {isAudioSupported() && (
        <>
          <Toggle
            label="🎵 배경 음악"
            description="잔잔한 카페 음악을 틀어요. 읽어주기 중에는 저절로 작아져요."
            checked={a11y.bgm}
            onChange={(v) => setA11y({ bgm: v })}
          />
          <Toggle
            label="🔔 효과음"
            description="글자 나오는 소리, 음료 만드는 소리, 정답 종소리를 들려줘요."
            checked={a11y.sfx}
            onChange={(v) => {
              setA11y({ sfx: v })
              if (v) window.setTimeout(() => playSfx('chime'), 50)
            }}
          />
        </>
      )}
      <Choice label="글자 크기" options={FONT_SIZES} value={a11y.fontSize} onChange={(v) => setA11y({ fontSize: v })} />
      <Choice label="글자 나오는 속도" options={SPEEDS} value={a11y.textSpeed} onChange={(v) => setA11y({ textSpeed: v })} />
      {tts && (
        <Choice
          label="읽어주는 속도"
          options={RATES}
          value={a11y.speechRate}
          onChange={(v) => {
            setA11y({ speechRate: v })
            speak('이 빠르기로 읽어 드릴게요.', v)
          }}
        />
      )}
    </div>
  )
}

function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { v: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <fieldset className="rounded-md border-3 border-cafe-ink bg-white/70 px-3 py-2">
      <legend className="px-1">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={String(o.v)}
            type="button"
            aria-pressed={value === o.v}
            className={`pixel-btn !min-h-11 !py-1 ${value === o.v ? '' : 'pixel-btn-cream'}`}
            onClick={() => onChange(o.v)}
          >
            {value === o.v ? '✔ ' : ''}
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function A11yPanel({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="⚙ 도움 설정" onClose={onClose}>
      <A11ySettingsForm />
      <div className="mt-4 text-right">
        <button type="button" className="pixel-btn" onClick={onClose}>
          다 했어요
        </button>
      </div>
    </Modal>
  )
}
