import { createContext } from 'react'

const PARTS = '/character/assets/parts/'

/** 頭の芽。進化すると、つぼみになり、花がさく（ホームのキャラクターは public/character/ms.js の STAGES） */
export const STAGE_SPROUTS: Record<number, string> = {
  1: `${PARTS}sprout.webp`,
  2: `${PARTS}sprout_2.svg`,
  3: `${PARTS}sprout_3.svg`,
}

/** いまの進化段階。どの画面でのぞくやせっちも、ホームと同じ姿にするために使う */
export const BuddyStageContext = createContext(1)
