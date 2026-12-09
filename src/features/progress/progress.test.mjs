import assert from 'node:assert/strict'
import test from 'node:test'
import { determineEvolution, getEvolutionStatus } from './evolution.ts'
import { calculateLongestStreakDays, calculateStreakDays } from './streak.ts'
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

test('evolves through four levels by steps or streak, but Lv.4 needs the target weight', () => {
  const today = '2026-10-28'
  const days = (count, steps = 7_000) => Array.from({ length: count }, (_, index) => {
    const date = new Date(2026, 9, 28 - (count - 1) + index)
    return {
      date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
      steps,
    }
  })

  assert.equal(determineEvolution([], 8_000, today).stage, 1)

  // 連続達成：8日では Lv.1、9日で Lv.2、18日で Lv.3
  assert.equal(determineEvolution(days(8, 1_000), 1_000, today).stage, 1)
  const nineDays = determineEvolution(days(9, 1_000), 1_000, today)
  assert.equal(nineDays.streakDays, 9)
  assert.equal(nineDays.stage, 2)
  assert.equal(determineEvolution(days(18, 1_000), 1_000, today).stage, 3)

  // 累計歩数：5万歩で Lv.2、10万歩で Lv.3
  assert.equal(determineEvolution([{ date: today, steps: 49_999 }], 200_000, today).stage, 1)
  assert.equal(determineEvolution([{ date: today, steps: 50_000 }], 200_000, today).stage, 2)
  assert.equal(determineEvolution([{ date: today, steps: 100_000 }], 200_000, today).stage, 3)

  // 歩数がいくら多くても、目標体重を達成しないと Lv.4 にはならない
  const manySteps = determineEvolution([{ date: today, steps: 1_000_000 }], 200_000, today)
  assert.equal(manySteps.stage, 3)
})

test('uses weight progress for Lv.2 and Lv.3, and reaching the target weight once for Lv.4', () => {
  const today = '2026-10-28'
  const weight = (weightRecords, targetWeightKg = 60) => ({ weightRecords, targetWeightKg })
  const from70 = (latest) => weight([
    { date: '2026-10-01', weightKg: 70 },
    { date: '2026-10-20', weightKg: latest },
  ])

  // 70kg → 目標60kg：67.5kgで25%、65kgで50%
  assert.equal(determineEvolution([], 8_000, today, from70(67.6)).stage, 1)
  const quarter = determineEvolution([], 8_000, today, from70(67.5))
  assert.equal(quarter.weightGoal.progressPercent, 25)
  assert.equal(quarter.stage, 2)
  const halfway = determineEvolution([], 8_000, today, from70(65))
  assert.equal(halfway.weightGoal.progressPercent, 50)
  assert.equal(halfway.stage, 3)
  assert.equal(determineEvolution([], 8_000, today, from70(60.1)).stage, 3)

  // 1回でも目標以下なら、その後に戻っても Lv.4
  const reachedOnce = determineEvolution([], 8_000, today, weight([
    { date: '2026-10-01', weightKg: 70 },
    { date: '2026-10-20', weightKg: 59.9 },
    { date: '2026-10-27', weightKg: 61 },
  ]))
  assert.equal(reachedOnce.weightGoal.reached, true)
  assert.equal(reachedOnce.weightGoal.progressPercent, 100)
  assert.equal(reachedOnce.stage, 4)

  // 目標が最初の体重以上だと体重の条件は使えない
  const targetTooHigh = determineEvolution([], 8_000, today, weight([
    { date: '2026-10-01', weightKg: 58 },
  ]))
  assert.equal(targetTooHigh.weightGoal.status, 'target-not-below-start')
  assert.equal(targetTooHigh.stage, 1)

  assert.equal(determineEvolution([], 8_000, today, weight([], null)).weightGoal.status, 'no-target')
})

test('reports next-level requirements and unlocks only one level at a time', () => {
  const today = '2026-10-28'
  const belowLv2 = getEvolutionStatus({
    records: [{ date: today, steps: 49_999 }],
    currentStage: 1,
    goal: 200_000,
    today,
  })
  assert.equal(belowLv2.canEvolve, false)
  assert.equal(belowLv2.nextStage, 2)
  assert.equal(belowLv2.requirementMode, 'any')
  assert.deepEqual(belowLv2.requirements.map((item) => item.criterion), ['weightProgress', 'totalSteps', 'streakDays'])
  assert.equal(belowLv2.requirements[1].remaining, 1)

  // 10万歩あっても、Lv.1 からは Lv.2 へ1段階だけ
  const lv2Available = getEvolutionStatus({
    records: [{ date: today, steps: 100_000 }],
    currentStage: 1,
    goal: 200_000,
    today,
  })
  assert.equal(lv2Available.availableStage, 3)
  assert.equal(lv2Available.canEvolve, true)
  assert.equal(lv2Available.nextStage, 2)
  assert.equal(lv2Available.nextStageLabel, 'つぼみやせっち')
  assert.equal(lv2Available.achievedCriterionLabel, '累計歩数')

  const lv3Available = getEvolutionStatus({
    records: [{ date: today, steps: 100_000 }],
    currentStage: 2,
    goal: 200_000,
    today,
  })
  assert.equal(lv3Available.nextStageLabel, 'ほころびやせっち')
  assert.equal(lv3Available.requirements[1].required, 100_000)

  const reachedWeight = {
    weightRecords: [
      { date: '2026-10-01', weightKg: 70 },
      { date: '2026-10-20', weightKg: 60 },
    ],
    targetWeightKg: 60,
  }
  const lv4NotYet = getEvolutionStatus({
    records: [{ date: today, steps: 1_000_000 }],
    currentStage: 3,
    goal: 200_000,
    today,
  })
  assert.equal(lv4NotYet.canEvolve, false)
  assert.equal(lv4NotYet.requirementMode, 'all')
  assert.deepEqual(lv4NotYet.requirements.map((item) => item.criterion), ['weightProgress'])

  const lv4Available = getEvolutionStatus({
    records: [],
    currentStage: 3,
    goal: 8_000,
    today,
    weight: reachedWeight,
  })
  assert.equal(lv4Available.canEvolve, true)
  assert.equal(lv4Available.nextStage, 4)
  assert.equal(lv4Available.nextStageLabel, '満開やせっち')
  assert.equal(lv4Available.achievedCriterionLabel, '目標体重までの達成度')

  const maxStage = getEvolutionStatus({ records: [], currentStage: 4, goal: 8_000, today })
  assert.equal(maxStage.canEvolve, false)
  assert.equal(maxStage.nextStage, null)
  assert.deepEqual(maxStage.requirements, [])
})

test('reads the old three-stage final form as Lv.4 and keeps other saved stages', () => {
  withLocalStorage(() => {
    const base = {
      dailyStepGoal: 8_000,
      targetWeightKg: 60,
      weightRecords: [],
    }
    window.localStorage.setItem('diet-app.progress.v1', JSON.stringify({
      ...base, evolutionStage: 3, evolutionRoute: 'distance',
    }))
    const oldFinal = loadProgressData()
    assert.equal(oldFinal.evolutionStage, 4)
    assert.equal(oldFinal.evolutionRoute, null)

    window.localStorage.setItem('diet-app.progress.v1', JSON.stringify({
      ...base, evolutionStage: 3, evolutionRoute: null,
    }))
    assert.equal(loadProgressData().evolutionStage, 3)

    window.localStorage.setItem('diet-app.progress.v1', JSON.stringify({
      ...base, evolutionStage: 2, evolutionRoute: 'weight',
    }))
    assert.equal(loadProgressData().evolutionStage, 2)
  })
})

test('finds the longest goal streak even after it was broken', () => {
  const records = [
    { date: '2026-10-01', steps: 8_000 },
    { date: '2026-10-02', steps: 8_000 },
    { date: '2026-10-03', steps: 8_000 },
    { date: '2026-10-04', steps: 1_000 },
    { date: '2026-10-05', steps: 8_000 },
    // 10-06 は記録なし
    { date: '2026-10-07', steps: 8_000 },
    { date: '2026-10-08', steps: 8_000 },
  ]

  assert.equal(calculateLongestStreakDays(records, 8_000), 3)
  assert.equal(calculateLongestStreakDays([], 8_000), 0)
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
      gameSettings: {
        characterName: 'ぽち',
        timeOfDay: 'night',
        showSpeech: false,
        calmMotion: true,
      },
    }

    saveProgressData(data)
    assert.deepEqual(loadProgressData(), data)
  })
})

test('fills in default game settings for older saved data and rejects invalid ones', () => {
  withLocalStorage(() => {
    const legacy = {
      dailyStepGoal: 8_000,
      targetWeightKg: null,
      weightRecords: [],
      evolutionStage: 1,
      evolutionRoute: null,
    }
    globalThis.window.localStorage.setItem('diet-app.progress.v1', JSON.stringify(legacy))
    assert.deepEqual(loadProgressData().gameSettings, {
      characterName: 'やせっち',
      timeOfDay: 'auto',
      showSpeech: true,
      calmMotion: false,
    })

    globalThis.window.localStorage.setItem('diet-app.progress.v1', JSON.stringify({
      ...legacy,
      gameSettings: { characterName: '', timeOfDay: 'auto', showSpeech: true, calmMotion: false },
    }))
    assert.throws(loadProgressData, /保存データの形式が正しくありません/)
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
