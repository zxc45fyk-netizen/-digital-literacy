// 상담 작성 도우미. 짧은 형식(RawQuestion)으로 쓰면 명세의 Question(상담) 구조로 바꿔 준다.
// 상담 하나 = 1~4단계(st: 선택지) + 5단계 최종 조언(난이도별)
// - 1~4단계: [정답(ok), 헷갈리는 오답(tr), 분명한 오답(bad)] — 하 난이도는 정답과 분명한 오답만
// - 5단계 하(2지선다): [정답(ok), 분명한 오답(bad)]
// - 5단계 중(3지선다): [정답(ok), 매력적인 오답(trap), 분명한 오답(bad)]
// - 5단계 상: 주관식(k 인정 키워드, r 거부 키워드)
import type { CategoryId, ConsultStep, Question } from '../../types'
import { CATEGORY_PREFIX } from '../../types'
import { CUSTOMERS, getCustomer } from '../customers'
import { DRINKS, getDrink } from '../drinks'

/** 상담 1~4단계 원본 */
export interface RawStep {
  q?: string // 사장님이 생각할 질문 (없으면 단계별 기본 질문)
  ok: string // 정답 (사장님의 질문이나 판단)
  tr: string // 헷갈리는 오답
  trX: string // 그 설명
  bad: string // 분명한 오답
  badX: string // 그 설명
  a: string // 정답 뒤 손님의 대답
  pt: string // 배운 점 한 줄
  h: string // 힌트
}

export interface RawQuestion {
  t: string // 교사용 제목
  w: string // 주문 대사 끝에 붙는 걱정 한마디
  s: string // 처음 털어놓는 고민 (자세한 상황은 단계를 거치며 드러난다)
  es: string // 쉬운 말 고민
  st: [RawStep, RawStep, RawStep, RawStep] // 1~4단계 상담 질문
  q: string // 5단계 최종 질문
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

/** 상담 단계 이름 (5단계 = 최종 조언) */
export const STEP_LABELS = ['상황 듣기', '지금 상태 확인', '문제점 찾기', '위험 알아보기', '해결 방법 찾기'] as const
export const STEP_COUNT = STEP_LABELS.length

/** 1~4단계 기본 질문 */
export const STEP_PROMPTS = [
  '무슨 일인지 알아보려면 먼저 무엇을 물어볼까요?',
  '지금 상태를 알아보려면 무엇을 물어볼까요?',
  '이야기를 들어 보니 무엇이 가장 문제일까요?',
  '이대로 두면 어떤 일이 생길 수 있을까요?',
] as const

export function buildStep(r: RawStep, i: number): ConsultStep {
  return {
    prompt: r.q ?? STEP_PROMPTS[i],
    choices: [
      { text: r.ok, correct: true, explanation: r.pt },
      { text: r.tr, correct: false, explanation: r.trX },
      { text: r.bad, correct: false, explanation: r.badX },
    ],
    reply: r.a,
    point: r.pt,
    hint: r.h,
  }
}

/**
 * 교사가 새로 만드는 상담과 단계가 없는 옛 추가 문항에 넣는 기본 1~4단계.
 * 어떤 주제에도 맞는 상담 순서를 담았고, 교사가 문제 편집기에서 고쳐 쓴다.
 */
export function defaultSteps(): ConsultStep[] {
  const raws: RawStep[] = [
    {
      ok: '무슨 일이 있었는지 처음부터 천천히 말해 줄래?',
      tr: '누가 그랬어? 내가 당장 혼내 줄게!',
      trX: '화를 내기보다 먼저 무슨 일이 있었는지 차분히 들어야 정확히 도와줄 수 있어요.',
      bad: '그런 일을 왜 당했어? 네가 조심했어야지.',
      badX: '손님을 탓하면 솔직하게 말하기 어려워져요. 먼저 편하게 이야기를 들어 줘요.',
      a: '네... 사실은 좀 무서워서 아무한테도 말 못 했어요. 처음부터 이야기할게요.',
      pt: '상담은 탓하지 않고 무슨 일이 있었는지 차분히 듣는 것부터 시작해요.',
      h: '손님이 편하게 말할 수 있는 질문은 무엇일까요?',
    },
    {
      ok: '지금까지 무엇을 누르거나, 알려 주거나, 올렸어?',
      tr: '그 사람이 몇 살 같았어?',
      trX: '나이보다 중요한 건 내 정보나 돈이 이미 나갔는지예요. 이미 한 행동을 먼저 확인해요.',
      bad: '오늘 점심은 뭐 먹었어?',
      badX: '고민과 상관없는 질문이에요. 지금 상태를 알 수 있는 질문을 골라요.',
      a: '아직 큰일은 없는 것 같아요. 그런데 이대로 둬도 되는지 모르겠어요.',
      pt: '이미 한 행동을 확인하면 지금 얼마나 급한지 알 수 있어요.',
      h: '이미 누르거나 알려 준 것이 있는지 물어봐요.',
    },
    {
      ok: '내 정보나 돈을 원하는 사람이 있다는 점이 문제예요.',
      tr: '말투가 조금 딱딱했던 점이 문제예요.',
      trX: '말투는 친절할 수도 있어요. 중요한 건 내 정보나 돈을 달라고 하는지예요.',
      bad: '아무 문제 없어요.',
      badX: '내 정보나 돈이 걸린 일은 꼭 짚어 봐야 해요.',
      a: '그러고 보니 그게 제일 이상했어요. 왜 그걸 달라고 했을까요?',
      pt: '내 정보나 돈을 달라고 하면 위험 신호예요.',
      h: '그 사람이 무엇을 원했는지 떠올려 봐요.',
    },
    {
      ok: '내 정보가 퍼지거나 돈을 잃을 수 있어요.',
      tr: '조금 귀찮아질 뿐이에요.',
      trX: '귀찮은 것보다 훨씬 큰 일이 생길 수 있어요. 정보와 돈이 빠져나갈 수 있어요.',
      bad: '오히려 좋은 일이 생길 거예요.',
      badX: '모르는 사람이 내 정보를 원할 때 좋은 일이 생기는 경우는 드물어요.',
      a: '그렇게 큰일이 될 수 있는 줄 몰랐어요. 이제 어떻게 해야 해요?',
      pt: '작은 정보도 모이면 큰 피해가 될 수 있어요.',
      h: '그대로 두면 무엇을 잃을 수 있을까요?',
    },
  ]
  return raws.map(buildStep)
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
      steps: r.st.map(buildStep),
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
