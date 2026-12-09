import { DEFAULT_DAILY_STEP_GOAL } from './evolutionConfig.ts'
import { addDays, aggregateStepRecords, getLocalDateKey, isValidDateKey } from './stepRecords.ts'
import type { DailyStepRecord } from './types.ts'

export function calculateStreakDays(
  records: readonly DailyStepRecord[],
  goal = DEFAULT_DAILY_STEP_GOAL,
  today = getLocalDateKey(),
): number {
  if (!Number.isSafeInteger(goal) || goal <= 0) {
    throw new RangeError('目標歩数は1以上の整数にしてください。')
  }
  if (!isValidDateKey(today)) {
    throw new RangeError(`今日の日付の形式が正しくありません: ${today}`)
  }

  const stepsByDate = new Map<string, number>(
    aggregateStepRecords(records).dailyRecords.map(
      ({ date, steps }) => [date, steps] as const,
    ),
  )
  // 今日はまだ途中なので、未達成でも連続は途切れていない扱いにして昨日から数える
  let date = (stepsByDate.get(today) ?? 0) >= goal ? today : addDays(today, -1)
  let streakDays = 0

  while ((stepsByDate.get(date) ?? 0) >= goal) {
    streakDays += 1
    date = addDays(date, -1)
  }

  return streakDays
}

/** Counts consecutive days with a saved step record, independently of the step goal. */
export function calculateRecordStreakDays(
  records: readonly DailyStepRecord[],
  today = getLocalDateKey(),
): number {
  if (!isValidDateKey(today)) {
    throw new RangeError(`今日の日付の形式が正しくありません: ${today}`)
  }

  const recordedDates = new Set(
    aggregateStepRecords(records).dailyRecords.map(({ date }) => date),
  )
  let date = recordedDates.has(today) ? today : addDays(today, -1)
  let streakDays = 0

  while (recordedDates.has(date)) {
    streakDays += 1
    date = addDays(date, -1)
  }

  return streakDays
}

/** これまでの記録の中で、目標歩数を一番長く連続で達成した日数 */
export function calculateLongestStreakDays(
  records: readonly DailyStepRecord[],
  goal = DEFAULT_DAILY_STEP_GOAL,
): number {
  if (!Number.isSafeInteger(goal) || goal <= 0) {
    throw new RangeError('目標歩数は1以上の整数にしてください。')
  }

  let longest = 0
  let current = 0
  let previousDate: string | null = null

  for (const { date, steps } of aggregateStepRecords(records).dailyRecords) {
    if (steps < goal) {
      current = 0
    } else {
      current = previousDate !== null && addDays(previousDate, 1) === date && current > 0
        ? current + 1
        : 1
      longest = Math.max(longest, current)
    }
    previousDate = date
  }

  return longest
}
