import {
  EVOLUTION_ROUTES,
  DEFAULT_DAILY_STEP_GOAL,
  MAX_EVOLUTION_STAGE,
} from './evolutionConfig.ts'
import { calculateStreakDays } from './streak.ts'
import { aggregateStepRecords, getLocalDateKey } from './stepRecords.ts'
import type {
  DailyStepRecord,
  EvolutionRequirementProgress,
  EvolutionResult,
  EvolutionRoute,
  EvolutionStatus,
} from './types.ts'

export function determineEvolution(
  records: readonly DailyStepRecord[],
  goal = DEFAULT_DAILY_STEP_GOAL,
  today = getLocalDateKey(),
): EvolutionResult {
  const { totalSteps } = aggregateStepRecords(records)
  const streakDays = calculateStreakDays(records, goal, today)
  const routes = Object.entries(EVOLUTION_ROUTES) as [
    EvolutionRoute,
    (typeof EVOLUTION_ROUTES)[EvolutionRoute],
  ][]

  const candidates = routes.map(([route, definition]) => {
    const progress =
      definition.criterion === 'totalSteps' ? totalSteps : streakDays
    const achievedStage = [...definition.stages]
      .reverse()
      .find((stage) => progress >= stage.requirement)

    if (!achievedStage) {
      throw new Error(`進化ルート「${route}」に初期段階が設定されていません。`)
    }

    return { route, routeLabel: definition.label, ...achievedStage }
  })

  candidates.sort((left, right) => right.stage - left.stage)
  const selected = candidates[0]

  return {
    stage: selected.stage,
    stageLabel: selected.label,
    route: selected.route,
    routeLabel: selected.routeLabel,
    totalSteps,
    streakDays,
  }
}

export function getEvolutionStatus(
  records: readonly DailyStepRecord[],
  currentStage: number,
  goal = DEFAULT_DAILY_STEP_GOAL,
  today = getLocalDateKey(),
): EvolutionStatus {
  if (!Number.isSafeInteger(currentStage) || currentStage < 1 || currentStage > MAX_EVOLUTION_STAGE) {
    throw new RangeError(`進化段階は1〜${MAX_EVOLUTION_STAGE}の整数にしてください。`)
  }

  const eligibility = determineEvolution(records, goal, today)
  const nextStage = currentStage < MAX_EVOLUTION_STAGE ? currentStage + 1 : null
  const requirements: EvolutionRequirementProgress[] = nextStage === null
    ? []
    : (Object.keys(EVOLUTION_ROUTES) as EvolutionRoute[]).flatMap((route) => {
        const definition = EVOLUTION_ROUTES[route]
        const stage = definition.stages.find((candidate) => candidate.stage === nextStage)
        if (!stage) {
          return []
        }

        const current = definition.criterion === 'totalSteps'
          ? eligibility.totalSteps
          : eligibility.streakDays
        return [{
          route,
          routeLabel: definition.label,
          criterion: definition.criterion,
          stageLabel: stage.label,
          current,
          required: stage.requirement,
          remaining: Math.max(0, stage.requirement - current),
        }]
      })

  return {
    currentStage,
    availableStage: eligibility.stage,
    nextStage,
    canEvolve: eligibility.stage > currentStage,
    eligibleRoute: eligibility.route,
    eligibility,
    requirements,
  }
}

export function getEvolutionStageLabel(stage: number, route: EvolutionRoute | null): string {
  const definition = EVOLUTION_ROUTES[route ?? 'distance']
  const matchingStage = definition.stages.find((candidate) => candidate.stage === stage)
  if (!matchingStage) {
    throw new RangeError(`進化ルート「${route}」に第${stage}段階がありません。`)
  }
  return matchingStage.label
}
