import type { EvolutionRoute } from './types.ts'

interface EvolutionStage {
  stage: number
  label: string
  requirement: number
}

interface EvolutionRouteDefinition {
  label: string
  criterion: 'totalSteps' | 'streakDays'
  stages: readonly EvolutionStage[]
}

export const DEFAULT_DAILY_STEP_GOAL = 7_000

export const EVOLUTION_ROUTES: Record<EvolutionRoute, EvolutionRouteDefinition> = {
  distance: {
    label: 'たくさん歩くルート',
    criterion: 'totalSteps',
    stages: [
      { stage: 1, label: 'よちよちやせっち', requirement: 0 },
      { stage: 2, label: '疾風のやせっち', requirement: 50_000 },
      { stage: 3, label: '伝説の健脚やせっち', requirement: 200_000 },
    ],
  },
  consistency: {
    label: '継続チャレンジルート',
    criterion: 'streakDays',
    stages: [
      { stage: 1, label: 'よちよちやせっち', requirement: 0 },
      { stage: 2, label: '律儀なやせっち', requirement: 7 },
      { stage: 3, label: '鋼の意志やせっち', requirement: 30 },
    ],
  },
}

export const MAX_EVOLUTION_STAGE = Math.max(
  ...Object.values(EVOLUTION_ROUTES).flatMap((route) =>
    route.stages.map(({ stage }) => stage),
  ),
)
