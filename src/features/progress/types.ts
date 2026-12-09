export interface DailyStepRecord {
  date: string
  steps: number
}

export interface WeightRecord {
  date: string
  weightKg: number
}

export interface ProgressData {
  dailyStepGoal: number
  targetWeightKg: number | null
  weightRecords: WeightRecord[]
  evolutionStage: number | null
  evolutionRoute: EvolutionRoute | null
}

export type AppPage = 'home' | 'records' | 'character' | 'settings'

export type EvolutionRoute = 'distance' | 'consistency'

export interface StepRecordSummary {
  dailyRecords: DailyStepRecord[]
  totalSteps: number
  ignoredRecordCount: number
  duplicateDateCount: number
}

export interface EvolutionResult {
  stage: number
  stageLabel: string
  route: EvolutionRoute
  routeLabel: string
  totalSteps: number
  streakDays: number
}

export interface EvolutionRequirementProgress {
  route: EvolutionRoute
  routeLabel: string
  criterion: 'totalSteps' | 'streakDays'
  /** この条件で進化したときの称号 */
  stageLabel: string
  current: number
  required: number
  remaining: number
}

export interface EvolutionStatus {
  currentStage: number
  availableStage: number
  nextStage: number | null
  canEvolve: boolean
  eligibleRoute: EvolutionRoute
  eligibility: EvolutionResult
  requirements: EvolutionRequirementProgress[]
}

export interface WeeklyStepDay {
  date: string
  weekday: string
  steps: number
  achieved: boolean
}

export interface WeeklyStepSummary {
  weekStart: string
  weekEnd: string
  days: WeeklyStepDay[]
  totalSteps: number
  achievedDays: number
  ignoredRecordCount: number
  duplicateDateCount: number
}
