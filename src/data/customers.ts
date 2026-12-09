import type { Customer } from '../types'

// 학생 손님 캐릭터 (모두 이 게임을 위해 만든 가상의 인물).
// 머리 모양 7가지 × 옷 4가지(교복 재킷·후드티·스웨터·카디건) × 안경·헤어핀·헤드셋·넥타이/리본 조합
// 체형(body: 여학생/남학생)과 학년(age: 중학생/고등학생), 어깨 너비(build)에 따라 몸집이 서로 다르다
export const CUSTOMERS: Customer[] = [
  {
    id: 'haneul',
    name: '하늘',
    greeting: '사장님, 안녕하세요!',
    look: { skin: '#f3cfb2', hair: '#3b2b4c', hairStyle: 'bob', outfit: 'blazer', outfitColor: '#33406a', accent: '#d9506a', neckwear: 'ribbon', pin: true, eyeColor: '#4a2f3a', build: 'slim', body: 'girl', age: 'middle' },
  },
  {
    id: 'doyun',
    name: '도윤',
    greeting: '안녕하세요, 사장님.',
    look: { skin: '#e6bb96', hair: '#2a1e1a', hairStyle: 'short', outfit: 'hoodie', outfitColor: '#4c7259', accent: '#9fe0d2', headset: 'head', body: 'boy', age: 'middle' },
  },
  {
    id: 'seoa',
    name: '서아',
    greeting: '사장님~ 저 또 왔어요!',
    look: { skin: '#f6d8c0', hair: '#6e3b2c', hairStyle: 'long', outfit: 'cardigan', outfitColor: '#a88bbf', accent: '#d9607e', eyeColor: '#5a3422', build: 'slim', body: 'girl', age: 'high' },
  },
  {
    id: 'minjun',
    name: '민준',
    greeting: '저기... 사장님, 안녕하세요.',
    look: { skin: '#efc7a6', hair: '#221c2a', hairStyle: 'spiky', outfit: 'blazer', outfitColor: '#3d3754', accent: '#4f8fd0', glasses: true, build: 'slim', body: 'boy', age: 'high' },
  },
  {
    id: 'jiyu',
    name: '지유',
    greeting: '안녕하세요! 오늘도 문 열었네요.',
    look: { skin: '#e4b590', hair: '#8a4a2e', hairStyle: 'ponytail', outfit: 'hoodie', outfitColor: '#b8506a', accent: '#ffe2a6', eyeColor: '#5b3320', body: 'girl', age: 'middle' },
  },
  {
    id: 'taeo',
    name: '태오',
    greeting: '사장님, 안녕하세요. 잠깐 쉬다 가도 돼요?',
    look: { skin: '#cf9a74', hair: '#262426', hairStyle: 'short', outfit: 'sweater', outfitColor: '#56698a', accent: '#f0d58a', glasses: true, build: 'broad', body: 'boy', age: 'high' },
  },
  {
    id: 'narae',
    name: '나래',
    greeting: '사장님! 반가워요.',
    look: { skin: '#f5d4bb', hair: '#c99556', hairStyle: 'bun', outfit: 'blazer', outfitColor: '#6a3040', accent: '#e9b949', neckwear: 'ribbon', eyeColor: '#6b4424', body: 'girl', age: 'high' },
  },
  {
    id: 'geonu',
    name: '건우',
    greeting: '안녕하세요, 사장님! 목말라요.',
    look: { skin: '#ecc19c', hair: '#4a2f24', hairStyle: 'curtain', outfit: 'hoodie', outfitColor: '#2f566c', accent: '#ff9cc4', headset: 'neck', build: 'broad', body: 'boy', age: 'high' },
  },
  {
    id: 'yuna',
    name: '유나',
    greeting: '사장님, 안녕하세요... 저 여기 앉아도 돼요?',
    look: { skin: '#f1ccae', hair: '#1d1c30', hairStyle: 'long', outfit: 'blazer', outfitColor: '#2f4b3f', accent: '#e0aa4a', glasses: true, eyeColor: '#2e2a3a', body: 'girl', age: 'high' },
  },
  {
    id: 'siu',
    name: '시우',
    greeting: '사장님, 오늘 날씨 좋죠? 안녕하세요!',
    look: { skin: '#e1b089', hair: '#5d3b2a', hairStyle: 'bob', outfit: 'sweater', outfitColor: '#7f8d58', accent: '#f6ead0', pin: true, body: 'girl', age: 'middle' },
  },
]

export const CUSTOMER_MAP: Record<string, Customer> = Object.fromEntries(CUSTOMERS.map((c) => [c.id, c]))

export function getCustomer(id: string): Customer {
  return CUSTOMER_MAP[id] ?? CUSTOMERS[0]
}
