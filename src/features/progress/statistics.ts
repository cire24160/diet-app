import type { DailyStepRecord } from './types.ts'

export function calculateStatistics(
  records: DailyStepRecord[],
  goal: number
) {
  const sortedRecords = [...records].sort(
    (a, b) => a.date.localeCompare(b.date)
  )

  const recordedDays = sortedRecords.length

  const totalSteps = sortedRecords.reduce(
    (total, record) => total + record.steps,
    0
  )

  const averageSteps =
    recordedDays > 0
      ? Math.round(totalSteps / recordedDays)
      : 0

  const maxSteps = sortedRecords.reduce(
    (max, record) => Math.max(max, record.steps),
    0
  )

  const achievedDays = sortedRecords.filter(
    (record) => record.steps >= goal
  ).length

  const achievementRate =
    recordedDays > 0
      ? Math.round(
          (achievedDays / recordedDays) * 100
        )
      : 0

  let longestStreak = 0
  let currentStreak = 0
  let previousDate: number | null = null

  for (const record of sortedRecords) {
    const currentDate = Date.parse(
      `${record.date}T00:00:00Z`
    )

    if (
      previousDate !== null &&
      currentDate - previousDate === 86400000
    ) {
      currentStreak += 1
    } else {
      currentStreak = 1
    }

    longestStreak = Math.max(
      longestStreak,
      currentStreak
    )

    previousDate = currentDate
  }

  return {
    totalSteps,
    averageSteps,
    maxSteps,
    recordedDays,
    achievedDays,
    achievementRate,
    longestStreak,
  }
}