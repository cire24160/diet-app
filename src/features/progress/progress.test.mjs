import assert from 'node:assert/strict'
import test from 'node:test'
import { determineEvolution, getEvolutionStatus } from './evolution.ts'
import { calculateStreakDays } from './streak.ts'
import { aggregateStepRecords } from './stepRecords.ts'
import { summarizeWeek } from './weeklySummary.ts'
import { loadProgressData, saveProgressData } from './progressStorage.ts'
import { loadStepRecordSummary, loadStepRecords, upsertStepRecord } from './stepRecordStorage.ts'
import { summarizeTrend } from './trendSummary.ts'

function withLocalStorage(testBody) {
  const previousWindow = globalThis.window
  const values = new Map()
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
      },
    },
  })

  try {
    testBody()
  } finally {
    if (previousWindow === undefined) {
      delete globalThis.window
    } else {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: previousWindow,
      })
    }
  }
}

test('aggregates unique dates, using the largest duplicate and skipping invalid entries', () => {
  const summary = aggregateStepRecords([
    { date: '2026-10-28', steps: 3_000 },
    { date: '2026-10-28', steps: 8_000 },
    { date: '2026-10-29', steps: -1 },
    { date: '2026-02-30', steps: 2_000 },
    { date: '2026-10-27', steps: 4_000 },
  ])

  assert.equal(summary.totalSteps, 12_000)
  assert.equal(summary.duplicateDateCount, 1)
  assert.equal(summary.ignoredRecordCount, 2)
  assert.deepEqual(
    summary.dailyRecords.map(({ date }) => date),
    ['2026-10-27', '2026-10-28'],
  )
})

test('counts a goal streak across month boundaries and keeps it while today is unfinished', () => {
  const records = [
    { date: '2026-10-31', steps: 8_000 },
    { date: '2026-11-01', steps: 9_000 },
    { date: '2026-11-02', steps: 8_000 },
  ]

  assert.equal(calculateStreakDays(records, 8_000, '2026-11-02'), 3)
  // 今日が未記録・未達成でも、昨日までの連続は残る
  assert.equal(calculateStreakDays(records, 8_000, '2026-11-03'), 3)
  assert.equal(
    calculateStreakDays([...records, { date: '2026-11-03', steps: 2_000 }], 8_000, '2026-11-03'),
    3,
  )
  // 今日達成すると今日の分が加わる
  assert.equal(
    calculateStreakDays([...records, { date: '2026-11-03', steps: 8_000 }], 8_000, '2026-11-03'),
    4,
  )
  // 昨日を逃していたら途切れる
  assert.equal(calculateStreakDays(records, 8_000, '2026-11-04'), 0)
})

test('summarizes Monday through Sunday across a month boundary with missing days as zero', () => {
  const summary = summarizeWeek(
    [
      { date: '2026-10-26', steps: 8_000 },
      { date: '2026-10-31', steps: 9_000 },
      { date: '2026-11-01', steps: 7_000 },
    ],
    8_000,
    '2026-10-31',
  )

  assert.equal(summary.weekStart, '2026-10-26')
  assert.equal(summary.weekEnd, '2026-11-01')
  assert.equal(summary.days.length, 7)
  assert.equal(summary.totalSteps, 24_000)
  assert.equal(summary.achievedDays, 2)
  assert.equal(summary.days[1].steps, 0)
})

test('builds daily trend points for both metrics and excludes future records', () => {
  const points = summarizeTrend(
    'day',
    [
      { date: '2025-12-28', steps: 500 },
      { date: '2026-01-02', steps: 1_000 },
      { date: '2026-01-03', steps: 0 },
      { date: '2026-01-04', steps: 2_000 },
    ],
    [
      { date: '2026-01-02', weightKg: 60.5 },
      { date: '2026-01-04', weightKg: 59.8 },
    ],
    '2026-01-03',
  )

  assert.equal(points.length, 7)
  assert.equal(points[0].date, '2025-12-28')
  assert.equal(points[0].steps, 500)
  assert.equal(points[0].weightKg, null)
  assert.equal(points[5].steps, 1_000)
  assert.equal(points[5].weightKg, 60.5)
  assert.equal(points[6].steps, 0)
  assert.equal(points[6].weightKg, null)
})

test('aggregates weekly steps and uses the latest weight in each week', () => {
  const points = summarizeTrend(
    'week',
    [
      { date: '2025-12-20', steps: 100 },
      { date: '2026-01-01', steps: 200 },
      { date: '2026-01-31', steps: 300 },
      { date: '2026-02-03', steps: 400 },
    ],
    [
      { date: '2026-02-02', weightKg: 70 },
      { date: '2026-02-03', weightKg: 69.5 },
      { date: '2026-02-05', weightKg: 68 },
    ],
    '2026-02-04',
  )

  assert.equal(points.length, 8)
  assert.equal(points[0].date, '2025-12-15')
  assert.equal(points[0].steps, 100)
  assert.equal(points[2].date, '2025-12-29')
  assert.equal(points[2].steps, 200)
  assert.equal(points[6].date, '2026-01-26')
  assert.equal(points[6].steps, 300)
  assert.equal(points[7].date, '2026-02-02')
  assert.equal(points[7].steps, 400)
  assert.equal(points[7].weightKg, 69.5)
})

test('aggregates monthly steps and keeps the last weight recorded per month', () => {
  const points = summarizeTrend(
    'month',
    [
      { date: '2025-04-10', steps: 100 },
      { date: '2025-04-12', steps: 200 },
      { date: '2026-02-10', steps: 400 },
      { date: '2026-03-01', steps: 500 },
      { date: '2026-03-20', steps: 600 },
    ],
    [
      { date: '2025-04-15', weightKg: 75 },
      { date: '2025-04-20', weightKg: 74.5 },
      { date: '2026-03-01', weightKg: 70 },
      { date: '2026-03-20', weightKg: 69 },
    ],
    '2026-03-15',
  )

  assert.equal(points.length, 12)
  assert.equal(points[0].date, '2025-04-01')
  assert.equal(points[0].steps, 300)
  assert.equal(points[0].weightKg, 74.5)
  assert.equal(points[10].date, '2026-02-01')
  assert.equal(points[10].steps, 400)
  assert.equal(points[11].date, '2026-03-01')
  assert.equal(points[11].steps, 500)
  assert.equal(points[11].weightKg, 70)
})

test('returns seven zero-step days when there are no records', () => {
  const summary = summarizeWeek([], 8_000, '2026-10-28')

  assert.equal(summary.totalSteps, 0)
  assert.equal(summary.achievedDays, 0)
  assert.equal(summary.days.length, 7)
  assert.ok(summary.days.every((day) => day.steps === 0 && !day.achieved))
})

test('starts without sample steps and saves or corrects a dated record', () => {
  withLocalStorage(() => {
    assert.deepEqual(loadStepRecords(), [])

    upsertStepRecord({ date: '2026-11-24', steps: 6_000 })
    upsertStepRecord({ date: '2026-11-24', steps: 8_500 })

    assert.deepEqual(loadStepRecords(), [
      { date: '2026-11-24', steps: 8_500 },
    ])
  })
})

test('excludes invalid saved step rows while preserving valid records', () => {
  withLocalStorage(() => {
    globalThis.window.localStorage.setItem(
      'diet-app.step-records.v1',
      JSON.stringify([
        { date: '2026-02-30', steps: 3_000 },
        { date: '2026-11-24', steps: -1 },
        { date: '2026-11-25', steps: 1_000_001 },
        { date: '2026-11-26', steps: 7_000 },
      ]),
    )

    assert.deepEqual(loadStepRecords(), [{ date: '2026-11-26', steps: 7_000 }])
    assert.equal(loadStepRecordSummary().ignoredRecordCount, 3)

    const repairedSummary = upsertStepRecord({ date: '2026-11-27', steps: 500 })
    assert.equal(repairedSummary.ignoredRecordCount, 3)
    assert.equal(loadStepRecordSummary().ignoredRecordCount, 0)
    assert.deepEqual(loadStepRecords(), [
      { date: '2026-11-26', steps: 7_000 },
      { date: '2026-11-27', steps: 500 },
    ])
  })
})

test('recalculates evolution from corrected records and selects the best qualified route', () => {
  const records = Array.from({ length: 7 }, (_, index) => ({
    date: `2026-10-${String(index + 22).padStart(2, '0')}`,
    steps: 7_000,
  }))

  const result = determineEvolution(records, 7_000, '2026-10-28')
  assert.equal(result.route, 'consistency')
  assert.equal(result.stage, 2)
  assert.equal(result.totalSteps, 49_000)
  assert.equal(result.streakDays, 7)
  assert.equal(determineEvolution([], 8_000, '2026-10-28').stage, 1)

  const distanceStageOne = determineEvolution(
    [{ date: '2026-10-28', steps: 49_999 }],
    8_000,
    '2026-10-28',
  )
  assert.equal(distanceStageOne.stage, 1)

  const distanceStageTwo = determineEvolution(
    [{ date: '2026-10-28', steps: 50_000 }],
    8_000,
    '2026-10-28',
  )
  assert.equal(distanceStageTwo.route, 'distance')
  assert.equal(distanceStageTwo.stage, 2)

  const belowDistanceStageThree = determineEvolution(
    [{ date: '2026-10-28', steps: 199_999 }],
    8_000,
    '2026-10-28',
  )
  assert.equal(belowDistanceStageThree.stage, 2)

  const distanceStageThree = determineEvolution(
    [{ date: '2026-10-28', steps: 200_000 }],
    8_000,
    '2026-10-28',
  )
  assert.equal(distanceStageThree.stage, 3)
})

test('reports next-stage requirements and only unlocks the next manual evolution', () => {
  const belowStageTwo = getEvolutionStatus(
    [{ date: '2026-10-28', steps: 49_999 }],
    1,
    8_000,
    '2026-10-28',
  )
  assert.equal(belowStageTwo.canEvolve, false)
  assert.equal(belowStageTwo.nextStage, 2)
  assert.equal(belowStageTwo.requirements[0].remaining, 1)

  const stageTwoAvailable = getEvolutionStatus(
    [{ date: '2026-10-28', steps: 50_000 }],
    1,
    8_000,
    '2026-10-28',
  )
  assert.equal(stageTwoAvailable.canEvolve, true)
  assert.equal(stageTwoAvailable.availableStage, 2)

  const stageThreeAvailable = getEvolutionStatus(
    [{ date: '2026-10-28', steps: 200_000 }],
    2,
    8_000,
    '2026-10-28',
  )
  assert.equal(stageThreeAvailable.canEvolve, true)
  assert.equal(stageThreeAvailable.nextStage, 3)

  const maxStage = getEvolutionStatus([], 3, 8_000, '2026-10-28')
  assert.equal(maxStage.canEvolve, false)
  assert.equal(maxStage.nextStage, null)
  assert.deepEqual(maxStage.requirements, [])
})

test('persists and restores goals and weight records from browser storage', () => {
  withLocalStorage(() => {
    assert.equal(loadProgressData().dailyStepGoal, 7_000)

    const data = {
      dailyStepGoal: 9_000,
      targetWeightKg: 62.5,
      weightRecords: [{ date: '2026-11-25', weightKg: 64.2 }],
      evolutionStage: 2,
      evolutionRoute: 'distance',
    }

    saveProgressData(data)
    assert.deepEqual(loadProgressData(), data)
  })
})

test('loads legacy progress without losing user settings and flags evolution migration', () => {
  withLocalStorage(() => {
    globalThis.window.localStorage.setItem(
      'diet-app.progress.v1',
      JSON.stringify({
        dailyStepGoal: 9_000,
        targetWeightKg: null,
        weightRecords: [],
      }),
    )

    const data = loadProgressData()
    assert.equal(data.dailyStepGoal, 9_000)
    assert.equal(data.evolutionStage, null)
    assert.equal(data.evolutionRoute, null)
  })
})

test('rejects invalid saved progress data instead of silently resetting it', () => {
  withLocalStorage(() => {
    globalThis.window.localStorage.setItem(
      'diet-app.progress.v1',
      JSON.stringify({
        dailyStepGoal: 0,
        targetWeightKg: null,
        weightRecords: [],
      }),
    )

    assert.throws(loadProgressData, /保存データの形式が正しくありません/)
  })
})
