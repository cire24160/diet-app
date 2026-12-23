import assert from 'node:assert/strict'
import test from 'node:test'
import { getBestPointIndex, getWeightScale, summarizeRecords } from './records.ts'
import { buildShortcutUrl, canUseShortcuts, isLocalOnlyHost, parseShortcutSteps } from './healthShortcut.ts'
import { getCelebration, getDailyMissions, getWeekDays, getWeeklyMissions } from './missions.ts'
import { determineEvolution, getEvolutionStatus, getNextEvolutionPercent } from './evolution.ts'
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

  // 歩数だけでは最終形態にならない
  const manySteps = determineEvolution(
    [{ date: '2026-10-28', steps: 200_000 }],
    8_000,
    '2026-10-28',
  )
  assert.equal(manySteps.stage, 2)
})

test('uses weight progress for stage two and reaching the target weight once for the final stage', () => {
  const today = '2026-10-28'
  const weight = (weightRecords, targetWeightKg = 60) => ({ weightRecords, targetWeightKg })

  // 70kg → 目標60kg：65kgで半分
  const halfway = determineEvolution([], 8_000, today, weight([
    { date: '2026-10-01', weightKg: 70 },
    { date: '2026-10-20', weightKg: 65 },
  ]))
  assert.equal(halfway.weightGoal.progressPercent, 50)
  assert.equal(halfway.route, 'weight')
  assert.equal(halfway.stage, 2)

  const notHalfway = determineEvolution([], 8_000, today, weight([
    { date: '2026-10-01', weightKg: 70 },
    { date: '2026-10-20', weightKg: 65.1 },
  ]))
  assert.equal(notHalfway.stage, 1)

  // 1回でも目標以下なら、その後に戻っても最終形態
  const reachedOnce = determineEvolution([], 8_000, today, weight([
    { date: '2026-10-01', weightKg: 70 },
    { date: '2026-10-20', weightKg: 59.9 },
    { date: '2026-10-27', weightKg: 61 },
  ]))
  assert.equal(reachedOnce.weightGoal.reached, true)
  assert.equal(reachedOnce.stage, 3)

  // 目標が最初の体重以上だと体重の条件は使えない
  const targetTooHigh = determineEvolution([], 8_000, today, weight([
    { date: '2026-10-01', weightKg: 58 },
  ]))
  assert.equal(targetTooHigh.weightGoal.status, 'target-not-below-start')
  assert.equal(targetTooHigh.stage, 1)

  assert.equal(determineEvolution([], 8_000, today, weight([], null)).weightGoal.status, 'no-target')
})

test('reports next-stage requirements and only unlocks the next manual evolution', () => {
  const today = '2026-10-28'
  const belowStageTwo = getEvolutionStatus({
    records: [{ date: today, steps: 49_999 }],
    currentStage: 1,
    currentRoute: null,
    goal: 8_000,
    today,
  })
  assert.equal(belowStageTwo.canEvolve, false)
  assert.equal(belowStageTwo.nextStage, 2)
  assert.equal(belowStageTwo.requirements.length, 3)
  assert.equal(belowStageTwo.requirements[0].remaining, 1)

  const stageTwoAvailable = getEvolutionStatus({
    records: [{ date: today, steps: 50_000 }],
    currentStage: 1,
    currentRoute: null,
    goal: 8_000,
    today,
  })
  assert.equal(stageTwoAvailable.canEvolve, true)
  assert.equal(stageTwoAvailable.nextRoute, 'distance')
  assert.equal(stageTwoAvailable.nextStageLabel, '疾風のやせっち')
  assert.equal(stageTwoAvailable.achievedCriterionLabel, '累計歩数')

  const reachedWeight = {
    weightRecords: [
      { date: '2026-10-01', weightKg: 70 },
      { date: '2026-10-20', weightKg: 60 },
    ],
    targetWeightKg: 60,
  }

  // 段階2のルートを引き継いで最終形態の称号が決まる
  const finalFromConsistency = getEvolutionStatus({
    records: [{ date: today, steps: 200_000 }],
    currentStage: 2,
    currentRoute: 'consistency',
    goal: 8_000,
    today,
    weight: reachedWeight,
  })
  assert.equal(finalFromConsistency.canEvolve, true)
  assert.equal(finalFromConsistency.nextStage, 3)
  assert.equal(finalFromConsistency.nextRoute, 'consistency')
  assert.equal(finalFromConsistency.nextStageLabel, '鋼の意志やせっち')
  assert.equal(finalFromConsistency.achievedCriterionLabel, '目標体重')

  // 累計20万歩と最長30日連続の両方を達成していたら特別な称号
  const thirtyDays = Array.from({ length: 30 }, (_, index) => ({
    date: `2026-09-${String(index + 1).padStart(2, '0')}`,
    steps: 7_000,
  }))
  const master = getEvolutionStatus({
    // 9月に30日連続（途切れた今でも最長記録として残る）、合計21万歩
    records: thirtyDays,
    currentStage: 2,
    currentRoute: 'distance',
    goal: 7_000,
    today,
    weight: reachedWeight,
  })
  assert.equal(master.eligibility.longestStreakDays, 30)
  assert.equal(master.eligibility.totalSteps, 210_000)
  assert.equal(master.eligibility.masterAchieved, true)
  assert.equal(master.nextStageLabel, '真・やせっち')

  const maxStage = getEvolutionStatus({ records: [], currentStage: 3, currentRoute: null, goal: 8_000, today })
  assert.equal(maxStage.canEvolve, false)
  assert.equal(maxStage.nextStage, null)
  assert.deepEqual(maxStage.requirements, [])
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
        profileIcon: 'cat',
        profilePhoto: null,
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
      profileIcon: 'normal',
      profilePhoto: null,
    })

    // アイコンを足す前に保存した設定は、そのまま読めてアイコンだけ既定になる
    globalThis.window.localStorage.setItem('diet-app.progress.v1', JSON.stringify({
      ...legacy,
      gameSettings: { characterName: 'ぽち', timeOfDay: 'night', showSpeech: true, calmMotion: false },
    }))
    assert.equal(loadProgressData().gameSettings.characterName, 'ぽち')
    assert.equal(loadProgressData().gameSettings.profileIcon, 'normal')

    // 前の絵のアイコン（芽・ひよこなど）を選んでいた人も、近いアイコンに置きかえて読める
    globalThis.window.localStorage.setItem('diet-app.progress.v1', JSON.stringify({
      ...legacy,
      gameSettings: { characterName: 'ぽち', timeOfDay: 'auto', showSpeech: true, calmMotion: false, profileIcon: 'chick', profilePhoto: null },
    }))
    assert.equal(loadProgressData().gameSettings.profileIcon, 'happy')

    globalThis.window.localStorage.setItem('diet-app.progress.v1', JSON.stringify({
      ...legacy,
      gameSettings: { characterName: 'ぽち', timeOfDay: 'auto', showSpeech: true, calmMotion: false, profileIcon: 'dragon', profilePhoto: null },
    }))
    assert.throws(loadProgressData, /保存データの形式が正しくありません/)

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

test('shows progress to the next evolution from the closest requirement', () => {
  const step = (current, required, bonus = false) => ({ current, required, bonus })
  const status = (extra) => ({ nextStage: 2, canEvolve: false, requirements: [], ...extra })
  assert.equal(getNextEvolutionPercent(status({ requirements: [step(48_300, 50_000), step(2, 7)] })), 96)
  // 称号用のおまけの条件は数えない。達成前は 100% にしない
  assert.equal(getNextEvolutionPercent(status({ nextStage: 3, requirements: [step(10, 100), step(9, 10, true)] })), 10)
  assert.equal(getNextEvolutionPercent(status({ requirements: [step(49_999, 50_000)] })), 99)
  assert.equal(getNextEvolutionPercent(status({ canEvolve: true })), 100)
  assert.equal(getNextEvolutionPercent(status({ nextStage: null })), null)
})

test('builds daily missions from the saved records', () => {
  const base = { weightRecords: [], goal: 7_000, today: '2026-09-23' }
  const before = getDailyMissions({ ...base, stepRecords: [] })
  assert.deepEqual(before.map(({ complete }) => complete), [false, false, false])
  assert.deepEqual(before.map(({ action }) => action?.tab ?? null), ['steps', 'weight', null])

  const halfway = getDailyMissions({ ...base, stepRecords: [{ date: '2026-09-23', steps: 4_200 }] })
  assert.deepEqual(halfway.map(({ complete }) => complete), [true, false, false])
  assert.equal(halfway[2].detail, 'あと2,800歩')
  assert.equal(halfway[2].action?.tab, 'steps')

  const done = getDailyMissions({
    ...base,
    stepRecords: [{ date: '2026-09-23', steps: 9_000 }],
    weightRecords: [{ date: '2026-09-23', weightKg: 60 }],
  })
  assert.ok(done.every(({ complete, action }) => complete && action === null))
  assert.equal(done[2].current, 7_000)
})

test('builds weekly missions from Monday to today only', () => {
  // 2026-09-23 は水曜日。日曜日（9/20）と、先の日付（9/24）は数えない
  const input = {
    stepRecords: [
      { date: '2026-09-20', steps: 20_000 },
      { date: '2026-09-21', steps: 8_000 },
      { date: '2026-09-23', steps: 3_000 },
      { date: '2026-09-24', steps: 9_000 },
    ],
    weightRecords: [
      { date: '2026-09-20', weightKg: 61 },
      { date: '2026-09-21', weightKg: 60.8 },
      { date: '2026-09-22', weightKg: 60.6 },
    ],
    goal: 7_000,
    today: '2026-09-23',
  }
  assert.deepEqual(
    getWeekDays(input).map(({ state }) => state),
    ['achieved', 'empty', 'recorded', 'future', 'future', 'future', 'future'],
  )
  const missions = getWeeklyMissions(input)
  assert.deepEqual(missions.map(({ current }) => current), [2, 1, 11_000, 2])
  assert.deepEqual(missions.map(({ required }) => required), [5, 3, 35_000, 2])
  assert.deepEqual(missions.map(({ complete }) => complete), [false, false, false, true])
})

test('summarizes totals, this month, best day and weight for the records page', () => {
  const summary = summarizeRecords({
    stepRecords: [
      { date: '2026-08-31', steps: 9_000 },
      { date: '2026-09-01', steps: 5_000 },
      { date: '2026-09-22', steps: 9_000 },
      { date: '2026-09-23', steps: 4_200 },
      { date: '2026-09-24', steps: 30_000 },
    ],
    weightRecords: [
      { date: '2026-09-20', weightKg: 60.9 },
      { date: '2026-09-01', weightKg: 63 },
    ],
    goal: 7_000,
    targetWeightKg: 58,
    today: '2026-09-23',
  })
  assert.equal(summary.totalSteps, 27_200)
  assert.equal(summary.monthSteps, 18_200)
  assert.equal(summary.stepsToGoal, 2_800)
  assert.equal(summary.bestDay?.date, '2026-09-22')
  assert.equal(summary.latestWeightKg, 60.9)
  assert.equal(summary.weightChangeKg, -2.1)
  assert.equal(summary.weightToGoalKg, 2.9)

  const empty = summarizeRecords({ stepRecords: [], weightRecords: [], goal: 7_000, targetWeightKg: null, today: '2026-09-23' })
  assert.deepEqual(
    [empty.bestDay, empty.latestWeightKg, empty.weightChangeKg, empty.weightToGoalKg],
    [null, null, null, null],
  )
})

test('places the crown and scales the weight chart', () => {
  const point = (steps, weightKg = null) => ({ date: '2026-09-23', endDate: '2026-09-23', steps, weightKg })
  assert.equal(getBestPointIndex([point(5), point(9), point(null), point(9), point(1)]), 3)
  assert.equal(getBestPointIndex([point(null), point(0)]), -1)

  assert.equal(getWeightScale([point(1)], 58), null)
  const scale = getWeightScale([point(null, 63), point(null, 61)], 58)
  assert.equal(scale.showTarget, true)
  assert.ok(scale.toPercent(58) > 0 && scale.toPercent(58) < scale.toPercent(61))
  assert.ok(scale.toPercent(63) < 100)
  // 目標が遠いときは線を入れず、体重の変化が見えるようにする
  assert.equal(getWeightScale([point(null, 90)], 58).showTarget, false)
})

test('celebrates only when the goal or the whole day is newly completed', () => {
  const today = '2026-09-23'
  const input = (steps, weightKg) => ({
    stepRecords: steps === null ? [] : [{ date: today, steps }],
    weightRecords: weightKg === null ? [] : [{ date: today, weightKg }],
    goal: 7_000,
    today,
  })

  assert.equal(getCelebration(input(null, null), input(4_200, null)), null)
  assert.equal(getCelebration(input(4_200, null), input(7_000, null)), 'goal')
  assert.equal(getCelebration(input(7_000, null), input(9_000, null)), null)
  assert.equal(getCelebration(input(7_000, null), input(7_000, 60)), 'all')
  assert.equal(getCelebration(input(4_200, 60), input(7_000, 60)), 'all')
  assert.equal(getCelebration(input(7_000, 60), input(8_000, 59)), null)
})

test('reads the steps sent from an iPhone shortcut', () => {
  assert.equal(parseShortcutSteps('8234'), 8234)
  assert.equal(parseShortcutSteps('8,234'), 8234)
  assert.equal(parseShortcutSteps('8234.5'), 8235)
  assert.equal(parseShortcutSteps('８２３４ 歩'), 8234)
  assert.equal(parseShortcutSteps('0'), 0)
  for (const invalid of ['', '合計', '-5', '1e5', '12.3.4', '1000001']) {
    assert.equal(parseShortcutSteps(invalid), null)
  }
})

test('builds the shortcut address and detects where it can be used', () => {
  assert.equal(
    buildShortcutUrl({ origin: 'http://192.168.0.2:5180', pathname: '/' }),
    'http://192.168.0.2:5180/?shortcutSteps=',
  )
  assert.equal(isLocalOnlyHost('localhost'), true)
  assert.equal(isLocalOnlyHost('127.0.0.1'), true)
  assert.equal(isLocalOnlyHost('192.168.0.2'), false)
  assert.equal(canUseShortcuts({ userAgent: 'iPhone; CPU iPhone OS 18_0', maxTouchPoints: 5 }), true)
  assert.equal(canUseShortcuts({ userAgent: 'Macintosh; Intel Mac OS X', maxTouchPoints: 5 }), true)
  assert.equal(canUseShortcuts({ userAgent: 'Macintosh; Intel Mac OS X', maxTouchPoints: 0 }), false)
  assert.equal(canUseShortcuts({ userAgent: 'Linux; Android 15', maxTouchPoints: 5 }), false)
})
