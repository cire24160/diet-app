import type { TrendPoint } from './trendSummary.ts'
import type { DailyStepRecord, WeightRecord } from './types.ts'

/** 記録画面の数字とひとこと。歩数と体重の記録から計算するだけで、保存はしない */
export interface RecordsSummary {
  totalSteps: number
  monthSteps: number
  todaySteps: number
  /** 今日の目標までの残り。達成していれば 0 */
  stepsToGoal: number
  /** これまでで一番歩いた日（同じ歩数なら新しいほう） */
  bestDay: DailyStepRecord | null
  latestWeightKg: number | null
  /** 最初の記録からの変化。減っていればマイナス。記録が2日分そろうまでは null */
  weightChangeKg: number | null
  /** 目標体重までの残り。届いていれば 0、目標か記録がなければ null */
  weightToGoalKg: number | null
}

/** 60.9 - 58 のような計算の誤差を消す */
const roundKg = (value: number) => Math.round(value * 10) / 10
const format = (value: number) => value.toLocaleString('ja-JP')

export function summarizeRecords({
  stepRecords,
  weightRecords,
  goal,
  targetWeightKg,
  today,
}: {
  stepRecords: readonly DailyStepRecord[]
  weightRecords: readonly WeightRecord[]
  goal: number
  targetWeightKg: number | null
  today: string
}): RecordsSummary {
  const month = today.slice(0, 7)
  const steps = stepRecords.filter(({ date }) => date <= today)
  const todaySteps = steps.find(({ date }) => date === today)?.steps ?? 0
  const bestDay = steps.reduce<DailyStepRecord | null>((best, record) => {
    if (record.steps <= 0) return best
    if (best === null || record.steps > best.steps) return record
    return record.steps === best.steps && record.date > best.date ? record : best
  }, null)
  const weights = weightRecords
    .filter(({ date }) => date <= today)
    .sort((left, right) => left.date.localeCompare(right.date))
  const latest = weights.at(-1)?.weightKg ?? null

  return {
    totalSteps: steps.reduce((total, record) => total + record.steps, 0),
    monthSteps: steps
      .filter(({ date }) => date.startsWith(month))
      .reduce((total, record) => total + record.steps, 0),
    todaySteps,
    stepsToGoal: Math.max(0, goal - todaySteps),
    bestDay,
    latestWeightKg: latest,
    weightChangeKg: latest !== null && weights.length > 1 ? roundKg(latest - weights[0].weightKg) : null,
    weightToGoalKg: latest !== null && targetWeightKg !== null
      ? Math.max(0, roundKg(latest - targetWeightKg))
      : null,
  }
}

export function getStepsComment(summary: RecordsSummary, recordedDays: number, today: string): string {
  if (recordedDays === 0) return '最初の一歩を記録してみよう！'
  if (recordedDays > 1 && summary.bestDay?.date === today) return '今日は自己ベスト！すごいね！'
  if (summary.stepsToGoal === 0) return '今日の目標達成！おつかれさま！'
  if (summary.todaySteps > 0) return `今日はあと${format(summary.stepsToGoal)}歩。\nのんびりいこう！`
  return 'これまでの歩み、ちゃんと残ってるよ。'
}

export function getWeightComment(summary: RecordsSummary): string {
  if (summary.latestWeightKg === null) return '体重を記録すると、ここで変化が見られるよ。'
  if (summary.weightToGoalKg === 0) return '目標体重に届いたよ！やったね！'
  if (summary.weightChangeKg === null) return '最初の記録ができたね。また測ってみよう！'
  if (summary.weightChangeKg < 0) return `はじめから${format(-summary.weightChangeKg)}kg減ったよ！`
  return '増える日もあるよ。あせらずいこう。'
}

/** グラフに王冠をつける位置。同じ歩数なら新しいほう。記録がなければ -1 */
export function getBestPointIndex(points: readonly TrendPoint[]): number {
  return points.reduce(
    (best, { steps }, index) =>
      steps !== null && steps > 0 && (best < 0 || steps >= (points[best].steps ?? 0)) ? index : best,
    -1,
  )
}

export interface WeightScale {
  /** 体重を、グラフの下から何%の高さに置くか */
  toPercent: (weightKg: number) => number
  /** 目標体重の線を引けるか */
  showTarget: boolean
}

/** 目標が遠すぎるとグラフが平らになるので、この差（kg）までなら目標の線も入れる */
const MAX_TARGET_DISTANCE_KG = 10

export function getWeightScale(
  points: readonly TrendPoint[],
  targetWeightKg: number | null,
): WeightScale | null {
  const weights = points.flatMap(({ weightKg }) => (weightKg === null ? [] : [weightKg]))
  if (weights.length === 0) return null

  const lowest = Math.min(...weights)
  const highest = Math.max(...weights)
  const showTarget = targetWeightKg !== null &&
    targetWeightKg >= lowest - MAX_TARGET_DISTANCE_KG &&
    targetWeightKg <= highest + MAX_TARGET_DISTANCE_KG
  const minimum = showTarget ? Math.min(lowest, targetWeightKg) : lowest
  const maximum = showTarget ? Math.max(highest, targetWeightKg) : highest
  const padding = Math.max((maximum - minimum) * 0.12, 0.4)
  const bottom = minimum - padding
  const range = maximum + padding - bottom

  return { showTarget, toPercent: (weightKg) => ((weightKg - bottom) / range) * 100 }
}
