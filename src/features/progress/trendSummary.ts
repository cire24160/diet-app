import { addDays, aggregateStepRecords, isValidDateKey } from './stepRecords.ts'
import { getMondayDate } from './weeklySummary.ts'
import type { DailyStepRecord, WeightRecord } from './types.ts'

export type TrendPeriod = 'day' | 'week' | 'month'

export interface TrendPoint {
  date: string
  endDate: string
  steps: number | null
  weightKg: number | null
}

interface TrendBucket {
  date: string
  endDate: string
}

const DAY_COUNT = 7
const WEEK_COUNT = 8
const MONTH_COUNT = 12

function getMonthStart(date: string, offset: number): string {
  const [year, month] = date.split('-').map(Number)
  const monthDate = new Date(0)
  monthDate.setUTCFullYear(year, month - 1 + offset, 1)
  monthDate.setUTCHours(0, 0, 0, 0)

  return monthDate.toISOString().slice(0, 10)
}

function createBuckets(period: TrendPeriod, anchorDate: string): TrendBucket[] {
  if (period === 'day') {
    return Array.from({ length: DAY_COUNT }, (_, index) => {
      const date = addDays(anchorDate, index - (DAY_COUNT - 1))
      return { date, endDate: date }
    })
  }

  if (period === 'week') {
    const currentWeek = getMondayDate(anchorDate)
    return Array.from({ length: WEEK_COUNT }, (_, index) => {
      const date = addDays(currentWeek, (index - (WEEK_COUNT - 1)) * 7)
      return { date, endDate: addDays(date, 6) }
    })
  }

  if (period === 'month') {
    return Array.from({ length: MONTH_COUNT }, (_, index) => {
      const date = getMonthStart(anchorDate, index - (MONTH_COUNT - 1))
      const nextMonth = getMonthStart(date, 1)
      return { date, endDate: addDays(nextMonth, -1) }
    })
  }

  throw new RangeError(`未対応の集計期間です: ${period}`)
}

export function summarizeTrend(
  period: TrendPeriod,
  stepRecords: readonly DailyStepRecord[],
  weightRecords: readonly WeightRecord[],
  anchorDate: string,
): TrendPoint[] {
  if (!isValidDateKey(anchorDate)) {
    throw new RangeError(`日付の形式が正しくありません: ${anchorDate}`)
  }

  const buckets = createBuckets(period, anchorDate)
  const dailySteps = aggregateStepRecords(stepRecords).dailyRecords
  const stepsByDate = new Map(dailySteps.map(({ date, steps }) => [date, steps] as const))
  const weightsByDate = new Map<string, number>()

  for (const record of weightRecords) {
    if (
      isValidDateKey(record.date) &&
      record.date <= anchorDate &&
      Number.isFinite(record.weightKg) &&
      record.weightKg >= 1 &&
      record.weightKg <= 500
    ) {
      weightsByDate.set(record.date, record.weightKg)
    }
  }

  return buckets.map(({ date, endDate }) => {
    let steps = 0
    let hasSteps = false
    let weightKg: number | null = null
    let latestWeightDate = ''

    for (const [recordDate, recordSteps] of stepsByDate) {
      if (recordDate >= date && recordDate <= endDate && recordDate <= anchorDate) {
        steps += recordSteps
        hasSteps = true
      }
    }

    for (const [recordDate, recordWeight] of weightsByDate) {
      if (
        recordDate >= date &&
        recordDate <= endDate &&
        recordDate <= anchorDate &&
        recordDate >= latestWeightDate
      ) {
        weightKg = recordWeight
        latestWeightDate = recordDate
      }
    }

    return {
      date,
      endDate,
      steps: hasSteps ? steps : null,
      weightKg,
    }
  })
}
