import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { PlayRecord } from '../types'
import { useApp } from '../context/AppContext'
import { useAutoRead } from '../hooks/useSpeech'
import { encouragement, STAMP_STYLE, stampsFor } from '../lib/stamps'
import { playSfx } from '../lib/sound'
import { RichText } from '../components/ui/RichText'
import { SpeakButton } from '../components/ui/SpeakButton'
import { CafeScene } from '../components/graphics/CafeScene'

/** 오늘 영업 결과: 따뜻한 격려 + 오늘 지킨 개인정보 스탬프 + 배운 보안 레시피. 기록은 GameScreen에서 이미 저장됨 */
export function ResultScreen({ record, onHome }: { record: PlayRecord; onHome: () => void }) {
  const { a11y } = useApp()
  const helped = record.answers.length
  const headline = `오늘 ${helped}명의 친구를 도와줬어요!`
  const message = encouragement(record)
  const stamps = stampsFor(record)
  const tips = [...new Set(record.answers.map((a) => a.tip).filter(Boolean))]
  useAutoRead(`${headline} ${message}`)

  // 도장을 하나씩 "쿵" 찍는다 (움직임 줄이기면 한 번에)
  const [shown, setShown] = useState(a11y.reduceMotion ? stamps.length : 0)
  useEffect(() => {
    if (shown >= stamps.length) {
      if (!stamps.length) return
      const t = window.setTimeout(() => playSfx('chime'), 250)
      return () => window.clearTimeout(t)
    }
    const t = window.setTimeout(
      () => {
        playSfx('stamp')
        setShown((n) => n + 1)
      },
      shown === 0 ? 700 : 420,
    )
    return () => window.clearTimeout(t)
  }, [shown, stamps.length])

  return (
    <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col gap-4 p-3">
      <CafeScene scene="night" animate={!a11y.reduceMotion} customer={null} reserve={460}>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="pixel-panel anim-pop mx-4 max-w-2xl p-4 text-center sm:p-5">
            <p className="text-sm opacity-70">🌙 오늘의 영업 끝!</p>
            <h1 className="mt-1 text-2xl">{headline}</h1>
            <div className="mt-2 flex items-start gap-2 rounded-md border-2 border-dashed border-cafe-rose bg-[#fff0f2] p-3 text-left">
              <span className="text-2xl" aria-hidden>
                💌
              </span>
              <p className="flex-1 leading-relaxed">{message}</p>
              <SpeakButton text={`${headline} ${message}`} size="sm" />
            </div>
            <p className="mt-2 text-sm opacity-80">
              {record.stepTotal ? (
                <>
                  첫 번에 맞힌 상담 단계 <b className="text-lg">{record.stepScore ?? 0}</b> / {record.stepTotal} ·{' '}
                </>
              ) : null}
              첫 번에 찾은 해결 방법 <b className="text-lg">{record.score}</b>개 · 힌트 {record.hintCount}번 ·{' '}
              <span className="text-[#2e7d4f]">✔ 오늘 기록이 저장됐어요</span>
            </p>
          </div>
        </div>
      </CafeScene>

      <section className="pixel-panel p-4" aria-labelledby="stamp-title">
        <h2 id="stamp-title" className="mb-1 text-xl">
          🏅 오늘 지킨 개인정보 스탬프 {stamps.length}개
        </h2>
        <p className="mb-3 text-sm opacity-75">⭐ 별이 붙은 도장은 마지막 해결 방법을 첫 번에 찾은 상담이에요. 모든 도장이 소중한 도장이에요!</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {stamps.map((s, i) => {
            const style = STAMP_STYLE[s.category]
            const visible = i < shown
            const inkStyle = {
              borderColor: style.ink,
              color: style.ink,
              boxShadow: s.gold ? '0 0 0 4px #f2c14e' : undefined,
              '--rot': `${((i * 37) % 21) - 10}deg`,
            } as CSSProperties
            return (
              <li key={`${s.questionId}-${i}`} className="flex flex-col items-center gap-1 text-center">
                <div
                  className="relative flex aspect-square w-full max-w-28 items-center justify-center rounded-full border-[3px] border-dashed border-cafe-ink/25 bg-white/60"
                  role="img"
                  aria-label={visible ? `${s.label} 도장${s.gold ? ', 첫 번에 해결' : ''}` : '도장 찍는 중'}
                >
                  {visible && (
                    <div
                      className="anim-stamp absolute inset-[6%] flex flex-col items-center justify-center rounded-full border-[5px] bg-white/80"
                      style={inkStyle}
                    >
                      <span className="text-3xl leading-none" aria-hidden>
                        {s.icon}
                      </span>
                      <span className="mt-1 px-1 text-[0.72rem] font-bold leading-tight">{s.label}</span>
                      {s.gold && (
                        <span className="absolute -right-1 -top-1 text-xl" aria-hidden>
                          ⭐
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <span className="font-readable line-clamp-2 text-xs opacity-80">{s.title}</span>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="pixel-panel p-4">
        <h2 className="mb-3 text-xl">🔐 오늘 배운 보안 레시피</h2>
        <ul className="flex flex-col gap-2">
          {tips.map((t) => (
            <li key={t} className="flex items-center gap-2 rounded-md border-3 border-cafe-ink bg-white/70 px-3 py-2">
              <span aria-hidden>⭐</span>
              <span className="flex-1">
                <RichText text={t} />
              </span>
              <SpeakButton text={t} size="sm" />
            </li>
          ))}
        </ul>
      </section>

      <div className="flex justify-center pb-4">
        <button type="button" className="pixel-btn text-xl" onClick={onHome}>
          🏠 처음 화면으로
        </button>
      </div>
    </div>
  )
}
