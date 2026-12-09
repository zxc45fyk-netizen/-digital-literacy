/** 마지막 글자에 받침이 있는지 */
export function hasBatchim(word: string): boolean {
  const last = word.trim().slice(-1)
  const code = last.charCodeAt(0)
  if (code < 0xac00 || code > 0xd7a3) return false
  return (code - 0xac00) % 28 !== 0
}

/** 조사 붙이기: josa('우유', '이', '가') → '우유가' */
export function josa(word: string, withBatchim: string, withoutBatchim: string): string {
  return word + (hasBatchim(word) ? withBatchim : withoutBatchim)
}

/** '우유, 초코, 얼음' 처럼 잇기 */
export function joinWords(words: string[]): string {
  return words.join(', ')
}

/** {name} 자리표시자를 플레이어 이름으로 바꾼다 */
export function fillName(text: string, name: string): string {
  return text.replace(/\{name\}/g, name || '사장')
}

/** 2026.12.09 13:05 형식 */
export function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
