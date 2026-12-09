// 문항 작성 도우미. 짧은 형식(RawQuestion)으로 쓰면 명세의 Question 구조로 바꿔 준다.
// - 하(2지선다): [정답(ok), 분명한 오답(bad)]
// - 중(3지선다): [정답(ok), 매력적인 오답(trap), 분명한 오답(bad)]
import type { CategoryId, Question } from '../../types'
import { CATEGORY_PREFIX } from '../../types'
import { CUSTOMERS, getCustomer } from '../customers'
import { DRINKS, getDrink } from '../drinks'

export interface RawQuestion {
  t: string // 교사용 제목
  w: string // 주문 대사 끝에 붙는 걱정 한마디
  s: string // 고민 이야기
  es: string // 쉬운 말 고민 이야기
  q: string // 상담 질문
  eq?: string // 쉬운 말 질문 (없으면 q)
  ok: string // 정답 선택지
  bad: string // 분명한 오답
  badX: string // 분명한 오답 설명
  trap: string // 매력적인 오답
  trapX: string // 매력적인 오답 설명
  k: string[] // 주관식 인정 키워드
  r?: string[] // 주관식 거부 키워드
  m: string // 모범 답안
  p?: string // 주관식 질문 (없으면 기본 문구)
  h: string // 힌트
  f: string // 정답 피드백 (손님의 감사 + 대처법)
  tip: string // 오늘의 보안 레시피 한 줄
}

export const DEFAULT_HIGH_PROMPT = '어떻게 하면 좋을지 핵심 낱말로 짧게 써 주세요.'

/** 주관식 입력 안내 공통 꼬리말: 답을 알려 주지 않고 "쓰는 방법"만 안내한다 */
const GUIDE_TAIL = " 한두 낱말이면 충분해요. ('○○ 안 하기', '○○에게 알리기'처럼 써도 돼요.) 띄어쓰기나 맞춤법이 조금 틀려도 괜찮아요."

/** 카테고리별 주관식 입력 안내 (guideText) */
export const CATEGORY_GUIDE: Record<CategoryId, string> = {
  sns: '내 정보가 다른 사람에게 보이지 않게 하려면 어떻게 할지 써요.' + GUIDE_TAIL,
  account: '내 계정을 지키려면 어떻게 할지 써요.' + GUIDE_TAIL,
  phishing: '수상한 문자나 링크를 받았을 때 어떻게 할지 써요.' + GUIDE_TAIL,
  fraud: '내 돈과 정보를 지키려면 어떻게 할지 써요.' + GUIDE_TAIL,
  etiquette: '친구의 정보를 지켜 주려면 어떻게 할지 써요.' + GUIDE_TAIL,
}

/** guideText가 비어 있을 때 쓰는 기본 안내 */
export const DEFAULT_GUIDE_TEXT = '손님이 안전해지려면 어떻게 할지 써요.' + GUIDE_TAIL

export function makeOrderLine(customerId: string, drinkId: string, worry: string): string {
  const c = getCustomer(customerId)
  const d = getDrink(drinkId)
  return `${c.greeting} ${d.name} 한 잔 주세요. ${worry}`.trim()
}

export function buildCategory(category: CategoryId, raws: RawQuestion[], offset: number): Question[] {
  return raws.map((r, i) => {
    const n = offset + i
    const customerId = CUSTOMERS[(n * 3 + Math.floor(n / CUSTOMERS.length)) % CUSTOMERS.length].id
    const drinkId = DRINKS[(n * 5 + 1) % DRINKS.length].id
    return {
      id: `${CATEGORY_PREFIX[category]}-${String(i + 1).padStart(3, '0')}`,
      category,
      title: r.t,
      customerId,
      drinkId,
      orderLine: makeOrderLine(customerId, drinkId, r.w),
      story: r.s,
      easyStory: r.es,
      question: r.q,
      easyQuestion: r.eq ?? r.q,
      low: {
        choices: [
          { text: r.ok, correct: true, explanation: r.tip },
          { text: r.bad, correct: false, explanation: r.badX },
        ],
      },
      mid: {
        choices: [
          { text: r.ok, correct: true, explanation: r.tip },
          { text: r.trap, correct: false, explanation: r.trapX },
          { text: r.bad, correct: false, explanation: r.badX },
        ],
      },
      high: {
        prompt: r.p ?? DEFAULT_HIGH_PROMPT,
        acceptedKeywords: [...new Set(r.k)],
        rejectKeywords: r.r ? [...new Set(r.r)] : undefined,
        modelAnswer: r.m,
        guideText: CATEGORY_GUIDE[category],
      },
      hint: r.h,
      correctFeedback: r.f,
      tip: r.tip,
      source: 'builtin',
    }
  })
}

// ---------- 자주 쓰는 인정 키워드 묶음 ----------
export const K = {
  adult: ['어른', '선생님', '쌤', '부모', '엄마', '아빠', '보호자', '담임', '상담'],
  report: ['신고', '112', '118', '경찰'],
  block: ['차단', '블록', 'block', '친구삭제', '친구끊'],
  noClick: ['누르지않', '누르지마', '누르지말', '안누르', '안눌', '클릭하지않', '클릭안', '무시', '열지않', '안열'],
  del: ['삭제', '지우', '지워', '지운다', '지움'],
  noShare: ['안알려', '알려주지않', '알려주지마', '알려주지말', '말하지않', '안말해', '말안해', '비밀로', '공유하지않', '공유안', '혼자만', '나만알'],
  pw: ['비밀번호', '비번', '패스워드', '암호', 'password', 'pw'],
  change: ['변경', '바꾸', '바꿔', '바꿈', '바꾼', '재설정', '새로만'],
  logout: ['로그아웃', 'logout', '로그오프', '접속해제'],
  twoFactor: ['2단계', '이단계', '이중인증', '2차인증', '추가인증', 'otp', '2중인증'],
  privacy: ['비공개', '나만보기', '친구공개', '공개범위', '숨기', '숨김', '가리', '가려', '가림'],
  hide: ['가리', '가려', '가림', '모자이크', '스티커', '자르', '잘라', '숨기', '숨김', '지우', '지워', '흐리게', '블러'],
  location: ['위치끄', '위치를끄', '위치공유끄', '위치끄기', '위치공유중지', '위치해제', '위치안', '위치정보끄', 'gps끄', '위치태그빼', '위치빼'],
  check: ['확인', '공식', '직접전화', '전화로확인', '물어보', '물어봐', '알아보'],
  ask: ['허락', '동의', '물어보', '물어봐', '괜찮은지', '묻기', '묻는'],
  noPay: ['안보내', '보내지않', '송금하지않', '입금하지않', '결제하지않', '결제안', '돈안', '거절', '싫다', '싫어', '안돼', '안된다', '거래하지않', '거래안'],
  noMeet: ['안만나', '만나지않', '만나지말', '혼자가지않', '혼자안', '거절'],
  capture: ['캡처', '캡쳐', '증거', '저장', '스크린샷', '화면저장'],
  stop: ['그만', '멈추', '하지말', '하지마', '안올', '올리지않', '올리지마'],
  sorry: ['사과', '미안', '내리', '내려', '삭제', '지우'],
} as const

// ---------- 자주 쓰는 거부 키워드 묶음 (부정형·어른에게 알리기는 자동 예외) ----------
export const R = {
  share: ['알려주', '알려준', '알려줄', '알려줘', '알려드', '가르쳐', '공유해', '공유한', '공유할', '보내준', '보내줄', '보내줘', '보낸다', '적어준', '적어줄'],
  click: ['누른', '누를', '눌러', '눌렀', '누르기', '누르고', '누르면', '클릭한', '클릭할', '클릭해', '클릭하', '들어가', '접속해', '접속한', '설치해', '설치한', '설치할', '설치하', '다운받', '깔아', '깐다', '입력해', '입력한', '입력할', '입력하'],
  pay: ['송금', '입금', '결제해', '결제한', '결제할', '결제하', '돈보내', '돈을보내', '보내준', '보내줄', '보내줘', '보낸다', '사준', '사줄', '사줘', '빌려준', '빌려줄', '빌려줘'],
  // '가리고 올려요'처럼 올바른 답에도 '올려'가 들어가므로 '그대로/그냥 올리기'만 거부한다
  post: ['그대로', '그냥올', '바로올', '다올려', '다올린', '전부올', '다보이게'],
  meet: ['만난', '만날', '만나러', '나간다', '나갈', '혼자간', '혼자갈', '간다', '갈래', '가볼'],
  keep: ['그대로', '냅둔', '냅둘', '놔둔', '놔둘', '상관없', '모른척'],
} as const

/** 여러 키워드 묶음을 합친다 */
export function kw(...groups: readonly (readonly string[] | string)[]): string[] {
  const out: string[] = []
  for (const g of groups) {
    if (typeof g === 'string') out.push(g)
    else out.push(...g)
  }
  return [...new Set(out)]
}
