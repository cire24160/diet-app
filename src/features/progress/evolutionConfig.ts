import type { EvolutionRoute } from './types.ts'

interface StageTwoRouteDefinition {
  /** 条件の名前（画面表示用） */
  criterionLabel: string
  criterion: 'totalSteps' | 'streakDays' | 'weightProgress'
  requirement: number
  /** 段階2の称号 */
  label: string
  /** 段階2をこのルートで進化し、最終形態になったときの称号 */
  finalLabel: string
}

export const DEFAULT_DAILY_STEP_GOAL = 7_000

export const STAGE_ONE_LABEL = 'よちよちやせっち'

/** 段階1→2：どれか1つを達成すれば進化。達成したルートで称号が決まる */
export const STAGE_TWO_ROUTES: Record<EvolutionRoute, StageTwoRouteDefinition> = {
  distance: {
    criterionLabel: '累計歩数',
    criterion: 'totalSteps',
    requirement: 50_000,
    label: '疾風のやせっち',
    finalLabel: '伝説の健脚やせっち',
  },
  consistency: {
    criterionLabel: '連続達成',
    criterion: 'streakDays',
    requirement: 7,
    label: '律儀なやせっち',
    finalLabel: '鋼の意志やせっち',
  },
  weight: {
    criterionLabel: '目標体重までの道のり',
    criterion: 'weightProgress',
    /** 最初の体重から目標体重までの差のうち、何%減らせば進化するか */
    requirement: 50,
    label: 'すっきりやせっち',
    finalLabel: '理想のやせっち',
  },
}

/** 段階2→3（最終形態）：目標体重以下の記録が1回でもあれば進化 */
export const FINAL_STAGE_CRITERION_LABEL = '目標体重'

/** 最終形態で、歩数の両方の実績を達成していたときの特別な称号 */
export const MASTER_FINAL_LABEL = '真・やせっち'
export const MASTER_REQUIREMENTS = {
  totalSteps: 200_000,
  /** これまでで一番長い連続達成日数 */
  longestStreakDays: 30,
} as const

export const MAX_EVOLUTION_STAGE = 3
