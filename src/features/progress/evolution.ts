import {
  DEFAULT_DAILY_STEP_GOAL,
  MAX_EVOLUTION_STAGE,
  STAGE_LABELS,
  STAGE_REQUIREMENTS,
} from './evolutionConfig.ts'
import type { StageCriterionDefinition } from './evolutionConfig.ts'
import { calculateStreakDays } from './streak.ts'
import { aggregateStepRecords, getLocalDateKey } from './stepRecords.ts'
import type {
  DailyStepRecord,
  EvolutionRequirementProgress,
  EvolutionResult,
  EvolutionStatus,
  WeightGoalSummary,
  WeightRecord,
} from './types.ts'

export interface WeightGoalInput {
  weightRecords: readonly WeightRecord[]
  targetWeightKg: number | null
}

const NO_WEIGHT_GOAL: WeightGoalInput = { weightRecords: [], targetWeightKg: null }

interface EvolutionValues {
  totalSteps: number
  streakDays: number
  weightGoal: WeightGoalSummary
}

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

function getCriterionValue(definition: StageCriterionDefinition, values: EvolutionValues): number {
  if (definition.criterion === 'totalSteps') return values.totalSteps
  if (definition.criterion === 'streakDays') return values.streakDays
  return values.weightGoal.progressPercent
}

function isCriterionMet(definition: StageCriterionDefinition, values: EvolutionValues): boolean {
  return getCriterionValue(definition, values) >= definition.requirement
}

/** その段階の条件を満たしているか */
function meetsStage(stage: number, values: EvolutionValues): boolean {
  const { mode, criteria } = STAGE_REQUIREMENTS[stage]
  return mode === 'any'
    ? criteria.some((definition) => isCriterionMet(definition, values))
    : criteria.every((definition) => isCriterionMet(definition, values))
}

export function determineEvolution(
  records: readonly DailyStepRecord[],
  goal = DEFAULT_DAILY_STEP_GOAL,
  today = getLocalDateKey(),
  weight: WeightGoalInput = NO_WEIGHT_GOAL,
): EvolutionResult {
  const { totalSteps } = aggregateStepRecords(records)
  const streakDays = calculateStreakDays(records, goal, today)
  const weightGoal = summarizeWeightGoal(weight)
  const values = { totalSteps, streakDays, weightGoal }

  // 条件を満たしている一番上の段階（Lv.4 は目標体重の達成が必須）
  let stage = 1
  for (let candidate = MAX_EVOLUTION_STAGE; candidate > 1; candidate -= 1) {
    if (meetsStage(candidate, values)) {
      stage = candidate
      break
    }
  }

  return { stage, totalSteps, streakDays, weightGoal }
}

export interface EvolutionStatusInput {
  records: readonly DailyStepRecord[]
  currentStage: number
  goal?: number
  today?: string
  weight?: WeightGoalInput
}

export function getEvolutionStatus({
  records,
  currentStage,
  goal = DEFAULT_DAILY_STEP_GOAL,
  today = getLocalDateKey(),
  weight = NO_WEIGHT_GOAL,
}: EvolutionStatusInput): EvolutionStatus {
  if (!Number.isSafeInteger(currentStage) || currentStage < 1 || currentStage > MAX_EVOLUTION_STAGE) {
    throw new RangeError(`進化段階は1〜${MAX_EVOLUTION_STAGE}の整数にしてください。`)
  }

  const eligibility = determineEvolution(records, goal, today, weight)
  // 進化は1段階ずつ
  const nextStage = currentStage < MAX_EVOLUTION_STAGE ? currentStage + 1 : null
  const canEvolve = nextStage !== null && eligibility.stage >= nextStage
  const nextDefinition = nextStage !== null ? STAGE_REQUIREMENTS[nextStage] : null

  const requirements: EvolutionRequirementProgress[] = nextDefinition && nextStage !== null
    ? nextDefinition.criteria.map((definition) => {
      const current = getCriterionValue(definition, eligibility)
      return {
        key: `${nextStage}-${definition.criterion}`,
        criterion: definition.criterion,
        criterionLabel: definition.label,
        stageLabel: STAGE_LABELS[nextStage],
        current,
        required: definition.requirement,
        remaining: Math.max(0, definition.requirement - current),
      }
    })
    : []

  const achieved = canEvolve && nextDefinition
    ? nextDefinition.criteria.find((definition) => isCriterionMet(definition, eligibility))
    : undefined

  return {
    currentStage,
    availableStage: eligibility.stage,
    nextStage,
    canEvolve,
    requirementMode: nextDefinition?.mode ?? null,
    nextStageLabel: canEvolve && nextStage !== null ? STAGE_LABELS[nextStage] : null,
    achievedCriterionLabel: achieved?.label ?? null,
    eligibility,
    requirements,
  }
}

export function getEvolutionStageLabel(stage: number): string {
  const label = STAGE_LABELS[stage]
  if (label === undefined) throw new RangeError(`Lv.${stage}の称号はありません。`)
  return label
}
