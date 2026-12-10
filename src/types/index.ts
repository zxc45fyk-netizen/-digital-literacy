// 공용 타입 정의. 필드 이름은 CLAUDE.md 10장 명세를 따른다.

export type CategoryId = 'sns' | 'account' | 'phishing' | 'fraud' | 'etiquette'
export type Difficulty = 'low' | 'mid' | 'high'
export type Expression = 'neutral' | 'worried' | 'happy' | 'surprised'

export const CATEGORY_IDS: CategoryId[] = ['sns', 'account', 'phishing', 'fraud', 'etiquette']

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  sns: 'SNS·메신저 신상 노출',
  account: '비밀번호·계정 보안',
  phishing: '스미싱·피싱·수상한 링크',
  fraud: '게임·중고거래 사기, 명의도용',
  etiquette: '타인 개인정보·디지털 에티켓',
}

export const CATEGORY_PREFIX: Record<CategoryId, string> = {
  sns: 'SNS',
  account: 'ACC',
  phishing: 'PHI',
  fraud: 'FRD',
  etiquette: 'ETQ',
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  low: '하 (선택지 2개)',
  mid: '중 (선택지 3개)',
  high: '상 (선택지 3개 + 마지막 조언은 주관식)',
}

export interface Choice {
  text: string
  easyText?: string
  correct: boolean
  explanation: string
}

export interface HighLevel {
  prompt: string
  acceptedKeywords: string[]
  rejectKeywords?: string[]
  modelAnswer: string
  /** 입력창 위에 보여 줄 쓰기 안내. 없으면 기본 안내(DEFAULT_GUIDE_TEXT) */
  guideText?: string
}

/**
 * 상담 1~4단계 하나. 사장님이 질문을 고르거나 문제를 짚으면 손님이 대답하며 상황이 드러난다.
 * choices 순서는 고정: [0] 정답, [1] 헷갈리는 오답, [2] 분명한 오답 (화면에서는 섞어서 보여 준다).
 * 하 난이도는 [0]과 [2] 두 개만, 중·상 난이도는 세 개 모두 보여 준다.
 */
export interface ConsultStep {
  /** 사장님이 생각할 질문 (예: "먼저 무엇을 물어볼까요?") */
  prompt: string
  choices: [Choice, Choice, Choice]
  /** 정답을 고른 뒤 손님의 대답 */
  reply: string
  /** 이 단계에서 배운 점 한 줄 (상담 노트에 쌓인다) */
  point: string
  hint: string
}

/** 상담 하나 = 손님 한 명의 한 가지 고민. 1~4단계(steps)로 상황을 짚고 5단계(question, low/mid/high)에서 최종 조언을 한다. */
export interface Question {
  id: string
  category: CategoryId
  title: string
  customerId: string
  drinkId: string
  orderLine: string
  story: string
  easyStory: string
  /** 1~4단계: 상황 듣기 → 지금 상태 확인 → 문제점 찾기 → 위험 알아보기 */
  steps: ConsultStep[]
  /** 5단계 최종 조언 질문 */
  question: string
  easyQuestion: string
  low: { choices: [Choice, Choice] }
  mid: { choices: [Choice, Choice, Choice] }
  high: HighLevel
  hint: string
  correctFeedback: string
  tip: string
  source?: 'builtin' | 'custom'
}

// ---------- 음료 ----------
export type IngredientKind = 'base' | 'flavor' | 'topping'
export type IngredientId =
  | 'milk'
  | 'water'
  | 'soda'
  | 'choco'
  | 'strawberry'
  | 'matcha'
  | 'caramel'
  | 'whip'
  | 'ice'
  | 'marshmallow'

export interface Ingredient {
  id: IngredientId
  kind: IngredientKind
  name: string
  color: string
}

export interface Drink {
  id: string
  name: string
  ingredients: IngredientId[]
}

// ---------- 손님 ----------
export type HairStyle = 'short' | 'bob' | 'long' | 'ponytail' | 'bun' | 'spiky' | 'curtain'
export type Outfit = 'blazer' | 'hoodie' | 'sweater' | 'cardigan'

export interface CustomerLook {
  skin: string
  hair: string
  hairStyle: HairStyle
  outfit: Outfit
  outfitColor: string
  /** 넥타이·리본·끈·헤어핀 등 포인트 색 */
  accent: string
  /** 눈동자 색 (기본: 짙은 갈색) */
  eyeColor?: string
  glasses?: boolean
  pin?: boolean
  /** 게임용 헤드셋: 머리에 쓰기(head) 또는 목에 걸기(neck) */
  headset?: 'head' | 'neck'
  /** 교복 목 장식 (기본: 넥타이) */
  neckwear?: 'tie' | 'ribbon'
  /** 어깨 너비 */
  build?: 'slim' | 'regular' | 'broad'
  /** 체형: 여학생은 어깨·목이 좁고 턱선이 갸름하며, 남학생은 어깨·목이 넓고 턱이 각지다 */
  body?: 'girl' | 'boy'
  /** 학년: 중학생은 몸집이 작아 카운터 뒤에서 조금 낮게 앉는다 */
  age?: 'middle' | 'high'
}

export interface Customer {
  id: string
  name: string
  greeting: string
  look: CustomerLook
}

// ---------- 설정 ----------
export interface Settings {
  difficulty: Difficulty
  /** 한 번에 맞이할 손님(상담) 수 */
  questionCount: number
  categories: CategoryId[]
  /** 음료 제조 미니게임 건너뛰기 (교사 설정) */
  skipBrewing: boolean
}

export type FontSize = 'normal' | 'large' | 'xlarge'
export type TextSpeed = 'slow' | 'normal' | 'fast'

export interface A11ySettings {
  autoRead: boolean
  easyMode: boolean
  /** 픽셀 글꼴(둥근모꼴)로 보기. 기본은 또렷한 글꼴. 예전 `readableFont`는 쓰지 않는다 */
  pixelFont: boolean
  fontSize: FontSize
  speechRate: number
  textSpeed: TextSpeed
  reduceMotion: boolean
  /** 잔잔한 배경 음악 */
  bgm: boolean
  /** 타이핑·제조·정답 효과음 */
  sfx: boolean
}

// ---------- 기록 ----------
/** 상담 단계 하나의 기록 */
export interface StepLog {
  firstTryCorrect: boolean
  /** 고른 선택지 또는 입력한 답을 순서대로 */
  attempts: string[]
  hintUsed?: boolean
}

export interface AnswerLog {
  questionId: string
  questionTitle: string
  category: CategoryId
  firstTryCorrect: boolean
  attempts: string[]
  hintUsed: boolean
  brewAttempts: number
  /** 제조 미니게임을 건너뛰었는지 */
  brewSkipped?: boolean
  revealed?: boolean
  tip: string
  /** 1~5단계 기록 (5단계가 최종 조언). firstTryCorrect·attempts는 5단계와 같다. */
  steps?: StepLog[]
}

export interface PlayRecord {
  id: string
  studentName: string
  startedAt: string
  finishedAt: string
  difficulty: Difficulty
  /** 맞이한 손님(상담) 수 */
  questionCount: number
  /** 최종 조언을 첫 시도에 맞힌 상담 수 */
  score: number
  /** 첫 시도에 맞힌 단계 수 / 전체 단계 수 */
  stepScore?: number
  stepTotal?: number
  hintCount: number
  answers: AnswerLog[]
}

export type SceneKind = 'day' | 'sunset' | 'rain' | 'night'

export interface SessionState {
  studentName: string
  difficulty: Difficulty
  questionIds: string[]
  index: number
  answers: AnswerLog[]
  hintCount: number
  startedAt: string
  scenes: SceneKind[]
  /** 5단계 상담 형식 세션 표시 (이 표시가 없는 예전 세션은 이어하지 않는다) */
  format?: 'consult'
}

export interface QuestionOverrides {
  edited: Record<string, Question>
  hidden: string[]
  custom: Question[]
}

export interface BackupFile {
  app: 'secret-brew'
  schemaVersion: 1
  exportedAt: string
  settings: Settings
  a11y: A11ySettings
  records: PlayRecord[]
  questionOverrides: QuestionOverrides
}
