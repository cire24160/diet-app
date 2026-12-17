import type { ProfileIconId } from './profileIcon.ts'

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
  gameSettings: GameSettings
}

/** ホームの草原の時間帯。auto は今の時刻に合わせる */
export type TimeOfDaySetting = 'auto' | 'morning' | 'day' | 'evening' | 'night'

export interface GameSettings {
  /** キャラクターの名前（称号の「やせっち」の部分も置き換わる） */
  characterName: string
  timeOfDay: TimeOfDaySetting
  /** ホームの吹き出しでセリフを表示するか */
  showSpeech: boolean
  /** キャラクターを歩き回らせず、動きを控えめにするか */
  calmMotion: boolean
  /** メニューに出す自分のアイコン */
  profileIcon: ProfileIconId
  /** 自分の写真（小さくした data URL）。あればアイコンの代わりに出す */
  profilePhoto: string | null
}

export type AppPage = 'home' | 'missions' | 'records' | 'settings'

/** 段階2へ進化したルート。最終形態の称号もこれで決まる */
export type EvolutionRoute = 'distance' | 'consistency' | 'weight'

export interface StepRecordSummary {
  dailyRecords: DailyStepRecord[]
  totalSteps: number
  ignoredRecordCount: number
  duplicateDateCount: number
}

export interface WeightGoalSummary {
  /**
   * no-target: 目標体重が未設定
   * no-record: 体重の記録がない
   * target-not-below-start: 目標体重が最初の記録以上
   * ready: 判定できる
   */
  status: 'no-target' | 'no-record' | 'target-not-below-start' | 'ready'
  targetWeightKg: number | null
  /** 一番古い日付の体重 */
  startWeightKg: number | null
  /** これまでで一番軽い体重 */
  bestWeightKg: number | null
  /** 最初の体重から目標体重までの差のうち、減らせた割合（0〜100） */
  progressPercent: number
  /** 目標体重以下の記録が1回でもあるか */
  reached: boolean
}

export interface EvolutionResult {
  /** 条件上たどり着ける段階 */
  stage: number
  /** 段階2以上に届いているときの、段階2のルート */
  route: EvolutionRoute | null
  totalSteps: number
  streakDays: number
  longestStreakDays: number
  weightGoal: WeightGoalSummary
  /** 累計歩数と最長連続日数の両方で特別な条件を達成しているか */
  masterAchieved: boolean
}

export type EvolutionCriterion =
  | 'totalSteps'
  | 'streakDays'
  | 'weightProgress'
  | 'weightGoal'
  | 'longestStreakDays'

export interface EvolutionRequirementProgress {
  key: string
  criterion: EvolutionCriterion
  criterionLabel: string
  /** この条件を満たしたときの称号 */
  stageLabel: string
  /** 進化に必須ではない、称号を変えるための条件か */
  bonus: boolean
  current: number
  required: number
  remaining: number
}

export interface EvolutionStatus {
  currentStage: number
  availableStage: number
  nextStage: number | null
  canEvolve: boolean
  /** 今進化したときに保存するルート */
  nextRoute: EvolutionRoute | null
  /** 今進化したときの称号 */
  nextStageLabel: string | null
  /** 進化できるようになった条件の名前 */
  achievedCriterionLabel: string | null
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
