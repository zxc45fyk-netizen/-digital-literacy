import type { Question } from '../../types'
import { ACCOUNT_RAW } from './account'
import { buildCategory } from './builder'
import { ETIQUETTE_RAW } from './etiquette'
import { FRAUD_RAW } from './fraud'
import { PHISHING_RAW } from './phishing'
import { SNS_RAW } from './sns'

export const BUILTIN_QUESTIONS: Question[] = [
  ...buildCategory('sns', SNS_RAW, 0),
  ...buildCategory('account', ACCOUNT_RAW, 20),
  ...buildCategory('phishing', PHISHING_RAW, 40),
  ...buildCategory('fraud', FRAUD_RAW, 60),
  ...buildCategory('etiquette', ETIQUETTE_RAW, 80),
]
