import type { EvolutionCriterion } from './types.ts'

export const DEFAULT_DAILY_STEP_GOAL = 7_000

/** 進化段階は Lv.1〜Lv.4 */
export const MAX_EVOLUTION_STAGE = 4

/** 段階ごとの称号（見た目：芽 → つぼみ → ほころぶ花 → 満開） */
export const STAGE_LABELS: Record<number, string> = {
  1: 'よちよちやせっち',
  2: 'つぼみやせっち',
  3: 'ほころびやせっち',
  4: '満開やせっち',
}

export interface StageCriterionDefinition {
  criterion: Extract<EvolutionCriterion, 'weightProgress' | 'totalSteps' | 'streakDays'>
  /** 条件の名前（画面表示用） */
  label: string
  requirement: number
}

export interface StageRequirementDefinition {
  /**
   * any: どれか1つを達成すれば進化
   * all: すべて達成が必要
   */
  mode: 'any' | 'all'
  criteria: StageCriterionDefinition[]
}

const WEIGHT_LABEL = '目標体重までの達成度'
const TOTAL_STEPS_LABEL = '累計歩数'
const STREAK_LABEL = '連続達成'

/**
 * その段階に進化するための条件。
 * 目標体重までの達成度は、最初の体重から目標体重までの差のうち何%減らせたか。
 * 連続達成は、1日の歩数目標を連続で達成した日数。
 */
export const STAGE_REQUIREMENTS: Record<number, StageRequirementDefinition> = {
  2: {
    mode: 'any',
    criteria: [
      { criterion: 'weightProgress', label: WEIGHT_LABEL, requirement: 25 },
      { criterion: 'totalSteps', label: TOTAL_STEPS_LABEL, requirement: 50_000 },
      { criterion: 'streakDays', label: STREAK_LABEL, requirement: 9 },
    ],
  },
  3: {
    mode: 'any',
    criteria: [
      { criterion: 'weightProgress', label: WEIGHT_LABEL, requirement: 50 },
      { criterion: 'totalSteps', label: TOTAL_STEPS_LABEL, requirement: 100_000 },
      { criterion: 'streakDays', label: STREAK_LABEL, requirement: 18 },
    ],
  },
  4: {
    // 最終形態は目標体重の達成が必須（目標体重以下の記録が1回でもあれば達成）
    mode: 'all',
    criteria: [
      { criterion: 'weightProgress', label: WEIGHT_LABEL, requirement: 100 },
    ],
  },
}
