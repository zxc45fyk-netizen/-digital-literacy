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
  low: '하 (2지선다)',
  mid: '중 (3지선다)',
  high: '상 (주관식)',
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

export interface Question {
  id: string
  category: CategoryId
  title: string
  customerId: string
  drinkId: string
  orderLine: string
  story: string
  easyStory: string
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
  readableFont: boolean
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
}

export interface PlayRecord {
  id: string
  studentName: string
  startedAt: string
  finishedAt: string
  difficulty: Difficulty
  questionCount: number
  score: number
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
