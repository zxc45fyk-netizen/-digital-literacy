import type { CategoryId, Difficulty } from '../../types'
import { CATEGORY_IDS, CATEGORY_LABELS, DIFFICULTY_LABELS } from '../../types'
import { useApp } from '../../context/AppContext'
import { DEFAULT_SETTINGS, MAX_GUESTS, MIN_GUESTS, defaultA11y } from '../../lib/storage'
import { A11ySettingsForm } from '../../components/ui/A11yPanel'
import { Toggle } from '../../components/ui/Toggle'
import { Card } from './TeacherDashboard'

const DIFF_DESC: Record<Difficulty, string> = {
  low: '분명하게 다른 두 가지 중 하나를 골라요.',
  mid: '헷갈릴 수 있는 오답이 섞인 세 가지 중 하나를 골라요.',
  high: '핵심 낱말을 직접 써요. 띄어쓰기·특수문자 무시, 비슷한 말과 작은 오타도 인정해요.',
}

export function SettingsTab() {
  const { settings, setSettings, bank, setA11y, notify } = useApp()
  const available = bank.filter((q) => settings.categories.includes(q.category)).length

  const toggleCategory = (c: CategoryId) => {
    const has = settings.categories.includes(c)
    if (has && settings.categories.length === 1) {
      notify('카테고리는 최소 1개를 켜 두어야 해요.', 'error')
      return
    }
    const categories = has ? settings.categories.filter((x) => x !== c) : CATEGORY_IDS.filter((x) => x === c || settings.categories.includes(x))
    setSettings({ ...settings, categories })
  }

  return (
    <>
      <Card title="난이도">
        <div className="grid gap-3 md:grid-cols-3">
          {(Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((d) => (
            <label
              key={d}
              className={`flex cursor-pointer flex-col gap-1 rounded-md border-3 p-3 ${
                settings.difficulty === d ? 'border-cafe-ink bg-cafe-lamp' : 'border-[#cbb9a6] bg-[#faf6ef]'
              }`}
            >
              <span className="flex items-center gap-2 font-bold">
                <input
                  type="radio"
                  name="difficulty"
                  checked={settings.difficulty === d}
                  onChange={() => {
                    setSettings({ ...settings, difficulty: d })
                    notify(`난이도를 "${DIFFICULTY_LABELS[d]}"(으)로 바꿨어요.`)
                  }}
                  className="h-5 w-5"
                />
                {DIFFICULTY_LABELS[d]}
              </span>
              <span className="text-sm">{DIFF_DESC[d]}</span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-sm opacity-75">바꾼 난이도는 다음에 시작하는 게임부터 적용돼요. (이어하기 중인 게임은 그대로)</p>
      </Card>

      <Card title="1회 게임당 손님 수">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="pixel-btn pixel-btn-cream"
            onClick={() => setSettings({ ...settings, questionCount: Math.max(MIN_GUESTS, settings.questionCount - 1) })}
            aria-label="손님 한 명 줄이기"
          >
            −
          </button>
          <input
            type="number"
            min={MIN_GUESTS}
            max={MAX_GUESTS}
            value={settings.questionCount}
            onChange={(e) => {
              const n = Number(e.target.value)
              if (Number.isFinite(n)) setSettings({ ...settings, questionCount: Math.min(MAX_GUESTS, Math.max(MIN_GUESTS, Math.round(n))) })
            }}
            className="h-12 w-20 rounded-md border-3 border-cafe-ink text-center text-xl"
            aria-label="손님 수"
          />
          <button
            type="button"
            className="pixel-btn pixel-btn-cream"
            onClick={() => setSettings({ ...settings, questionCount: Math.min(MAX_GUESTS, settings.questionCount + 1) })}
            aria-label="손님 한 명 늘리기"
          >
            +
          </button>
          <span>명 (1~10, 권장 2~4) · 손님 한 명당 5단계 상담</span>
          <input
            type="range"
            min={MIN_GUESTS}
            max={MAX_GUESTS}
            value={settings.questionCount}
            onChange={(e) => setSettings({ ...settings, questionCount: Number(e.target.value) })}
            className="w-48"
            aria-label="손님 수 슬라이더"
          />
        </div>
        {available < settings.questionCount && (
          <p className="mt-2 text-sm text-[#a33a4a]">
            지금 출제할 수 있는 상담이 {available}개라서, 게임에서는 손님이 {available}명만 와요.
          </p>
        )}
      </Card>

      <Card title="출제 카테고리">
        <div className="grid gap-2 md:grid-cols-2">
          {CATEGORY_IDS.map((c) => {
            const n = bank.filter((q) => q.category === c).length
            return (
              <label key={c} className="flex cursor-pointer items-center gap-3 rounded-md border-2 border-[#cbb9a6] bg-[#faf6ef] p-2">
                <input type="checkbox" className="h-5 w-5" checked={settings.categories.includes(c)} onChange={() => toggleCategory(c)} />
                <span className="flex-1">{CATEGORY_LABELS[c]}</span>
                <span className="text-sm opacity-70">상담 {n}개</span>
              </label>
            )
          })}
        </div>
        <p className="mt-2 text-sm opacity-75">켜진 카테고리에서 중복 없이 무작위로 출제돼요. 지금 출제 가능한 상담: {available}개</p>
      </Card>

      <Card title="음료 만들기 미니게임">
        <Toggle
          label="⏭ 음료 만들기 건너뛰기"
          description="켜면 주문을 받은 뒤 바로 음료가 나오고 상담으로 넘어가요. 상담 시간을 늘리고 싶을 때 써요. (학생도 게임 중에 [이번엔 건너뛰기]를 누를 수 있어요.)"
          checked={settings.skipBrewing}
          onChange={(v) => setSettings({ ...settings, skipBrewing: v })}
        />
      </Card>

      <Card
        title="접근성 기본값 (학생 화면에 바로 적용)"
        actions={
          <button
            type="button"
            className="pixel-btn pixel-btn-cream"
            onClick={() => {
              setSettings(DEFAULT_SETTINGS)
              setA11y(defaultA11y())
              notify('모든 설정을 기본값으로 되돌렸어요.')
            }}
          >
            ↺ 기본값으로 되돌리기
          </button>
        }
      >
        <A11ySettingsForm />
      </Card>
    </>
  )
}
