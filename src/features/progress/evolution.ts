import {
  DEFAULT_DAILY_STEP_GOAL,
  FINAL_STAGE_CRITERION_LABEL,
  MASTER_FINAL_LABEL,
  MASTER_REQUIREMENTS,
  MAX_EVOLUTION_STAGE,
  STAGE_ONE_LABEL,
  STAGE_TWO_ROUTES,
} from './evolutionConfig.ts'
import { calculateLongestStreakDays, calculateStreakDays } from './streak.ts'
import { aggregateStepRecords, getLocalDateKey } from './stepRecords.ts'
import type {
  DailyStepRecord,
  EvolutionRequirementProgress,
  EvolutionResult,
  EvolutionRoute,
  EvolutionStatus,
  WeightGoalSummary,
  WeightRecord,
} from './types.ts'

export interface WeightGoalInput {
  weightRecords: readonly WeightRecord[]
  targetWeightKg: number | null
}

const NO_WEIGHT_GOAL: WeightGoalInput = { weightRecords: [], targetWeightKg: null }
const STAGE_TWO_ROUTE_ORDER: readonly EvolutionRoute[] = ['distance', 'consistency', 'weight']

export function summarizeWeightGoal({
  weightRecords,
  targetWeightKg,
}: WeightGoalInput): WeightGoalSummary {
  const sorted = [...weightRecords].sort((left, right) => left.date.localeCompare(right.date))
  const startWeightKg = sorted[0]?.weightKg ?? null
  const bestWeightKg = sorted.length > 0
    ? Math.min(...sorted.map((record) => record.weightKg))
    : null
  const base = { targetWeightKg, startWeightKg, bestWeightKg, progressPercent: 0, reached: false }

  if (targetWeightKg === null) return { ...base, status: 'no-target' }
  if (startWeightKg === null || bestWeightKg === null) return { ...base, status: 'no-record' }
  if (targetWeightKg >= startWeightKg) return { ...base, status: 'target-not-below-start' }

  const lostRatio = (startWeightKg - bestWeightKg) / (startWeightKg - targetWeightKg)
  return {
    ...base,
    status: 'ready',
    progressPercent: Math.min(100, Math.max(0, Math.floor(lostRatio * 100))),
    reached: bestWeightKg <= targetWeightKg,
  }
}

function getStageTwoProgress(
  route: EvolutionRoute,
  values: { totalSteps: number; streakDays: number; weightGoal: WeightGoalSummary },
): number {
  const { criterion } = STAGE_TWO_ROUTES[route]
  if (criterion === 'totalSteps') return values.totalSteps
  if (criterion === 'streakDays') return values.streakDays
  return values.weightGoal.progressPercent
}

export function determineEvolution(
  records: readonly DailyStepRecord[],
  goal = DEFAULT_DAILY_STEP_GOAL,
  today = getLocalDateKey(),
  weight: WeightGoalInput = NO_WEIGHT_GOAL,
): EvolutionResult {
  const { totalSteps } = aggregateStepRecords(records)
  const streakDays = calculateStreakDays(records, goal, today)
  const longestStreakDays = calculateLongestStreakDays(records, goal)
  const weightGoal = summarizeWeightGoal(weight)
  const values = { totalSteps, streakDays, weightGoal }

  const route = STAGE_TWO_ROUTE_ORDER.find((candidate) =>
    getStageTwoProgress(candidate, values) >= STAGE_TWO_ROUTES[candidate].requirement,
  ) ?? null
  const stage = weightGoal.reached ? 3 : route !== null ? 2 : 1

  return {
    stage,
    route,
    totalSteps,
    streakDays,
    longestStreakDays,
    weightGoal,
    masterAchieved:
      totalSteps >= MASTER_REQUIREMENTS.totalSteps &&
      longestStreakDays >= MASTER_REQUIREMENTS.longestStreakDays,
  }
}

export interface EvolutionStatusInput {
  records: readonly DailyStepRecord[]
  currentStage: number
  /** 保存済みのルート（段階2で決まったもの） */
  currentRoute: EvolutionRoute | null
  goal?: number
  today?: string
  weight?: WeightGoalInput
}

export function getEvolutionStatus({
  records,
  currentStage,
  currentRoute,
  goal = DEFAULT_DAILY_STEP_GOAL,
  today = getLocalDateKey(),
  weight = NO_WEIGHT_GOAL,
}: EvolutionStatusInput): EvolutionStatus {
  if (!Number.isSafeInteger(currentStage) || currentStage < 1 || currentStage > MAX_EVOLUTION_STAGE) {
    throw new RangeError(`進化段階は1〜${MAX_EVOLUTION_STAGE}の整数にしてください。`)
  }

  const eligibility = determineEvolution(records, goal, today, weight)
  const nextStage = currentStage < MAX_EVOLUTION_STAGE ? currentStage + 1 : null
  const canEvolve = nextStage !== null && eligibility.stage >= nextStage
  // 最終形態へは、段階2で決まったルートを引き継ぐ
  const nextRoute = nextStage === 3 ? currentRoute ?? eligibility.route : eligibility.route
  const finalLabel = getEvolutionStageLabel(3, nextRoute, eligibility.masterAchieved)

  let requirements: EvolutionRequirementProgress[] = []
  if (nextStage === 2) {
    requirements = STAGE_TWO_ROUTE_ORDER.map((route) => {
      const definition = STAGE_TWO_ROUTES[route]
      const current = getStageTwoProgress(route, eligibility)
      return {
        key: route,
        criterion: definition.criterion,
        criterionLabel: definition.criterionLabel,
        stageLabel: definition.label,
        bonus: false,
        current,
        required: definition.requirement,
        remaining: Math.max(0, definition.requirement - current),
      }
    })
  } else if (nextStage === 3) {
    const masterLabel = MASTER_FINAL_LABEL
    requirements = [
      {
        key: 'weightGoal',
        criterion: 'weightGoal',
        criterionLabel: FINAL_STAGE_CRITERION_LABEL,
        stageLabel: finalLabel,
        bonus: false,
        current: eligibility.weightGoal.progressPercent,
        required: 100,
        remaining: Math.max(0, 100 - eligibility.weightGoal.progressPercent),
      },
      {
        key: 'masterTotalSteps',
        criterion: 'totalSteps',
        criterionLabel: '累計歩数',
        stageLabel: masterLabel,
        bonus: true,
        current: eligibility.totalSteps,
        required: MASTER_REQUIREMENTS.totalSteps,
        remaining: Math.max(0, MASTER_REQUIREMENTS.totalSteps - eligibility.totalSteps),
      },
      {
        key: 'masterLongestStreak',
        criterion: 'longestStreakDays',
        criterionLabel: '最長連続達成',
        stageLabel: masterLabel,
        bonus: true,
        current: eligibility.longestStreakDays,
        required: MASTER_REQUIREMENTS.longestStreakDays,
        remaining: Math.max(
          0,
          MASTER_REQUIREMENTS.longestStreakDays - eligibility.longestStreakDays,
        ),
      },
    ]
  }

  return {
    currentStage,
    availableStage: eligibility.stage,
    nextStage,
    canEvolve,
    nextRoute,
    nextStageLabel: canEvolve && nextStage !== null
      ? getEvolutionStageLabel(nextStage, nextRoute, eligibility.masterAchieved)
      : null,
    achievedCriterionLabel: !canEvolve
      ? null
      : nextStage === 3
        ? FINAL_STAGE_CRITERION_LABEL
        : eligibility.route !== null
          ? STAGE_TWO_ROUTES[eligibility.route].criterionLabel
          : null,
    eligibility,
    requirements,
  }
}

/**
 * 次の進化までの進み具合（0〜100）。
 * 進化の条件はどれか1つでよいので、一番進んでいるものを使う。最終形態なら null
 */
export function getNextEvolutionPercent(
  status: Pick<EvolutionStatus, 'nextStage' | 'canEvolve' | 'requirements'>,
): number | null {
  if (status.nextStage === null) return null
  if (status.canEvolve) return 100
  const ratios = status.requirements
    .filter((requirement) => !requirement.bonus && requirement.required > 0)
    .map((requirement) => requirement.current / requirement.required)
  // まだ進化できないうちは 100% と表示しない
  return Math.min(99, Math.max(0, Math.floor(Math.max(0, ...ratios) * 100)))
}

export function getEvolutionStageLabel(
  stage: number,
  route: EvolutionRoute | null,
  masterAchieved = false,
): string {
  if (stage === 1) return STAGE_ONE_LABEL
  const definition = STAGE_TWO_ROUTES[route ?? 'distance']
  if (stage === 2) return definition.label
  if (stage === 3) return masterAchieved ? MASTER_FINAL_LABEL : definition.finalLabel
  throw new RangeError(`第${stage}段階の称号はありません。`)
}
