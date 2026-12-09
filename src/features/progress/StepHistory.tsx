import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { StepTracker } from '../../components/StepTracker.tsx'
import { determineEvolution, getEvolutionStageLabel, getEvolutionStatus } from './evolution.ts'
import { createDefaultProgressData } from './progressStorage.ts'
import { loadUserData, saveUserProgressData, upsertUserStepRecord } from './cloudDataStorage.ts'
import { getLocalDateKey, isValidDateKey } from './stepRecords.ts'
import type { AppPage, EvolutionCriterion, ProgressData, StepRecordSummary } from './types.ts'
import type { StepData } from '../../types/health.ts'
import { summarizeWeek } from './weeklySummary.ts'
import './StepHistory.css'
import { summarizeTrend } from './trendSummary.ts'
import type { TrendPeriod, TrendPoint } from './trendSummary.ts'

type CharacterReaction = 'happy' | 'jump'

const PAGE_CONTENT: Record<AppPage, { eyebrow: string; title: string; description: string }> = {
  home: {
    eyebrow: '',
    title: '今日の冒険',
    description: '',
  },
  records: {
    eyebrow: 'YOUR RECORDS',
    title: '記録',
    description: '歩数と体重の変化を振り返りましょう。',
  },
  character: {
    eyebrow: '',
    title: 'キャラクター',
    description: '',
  },
  settings: {
    eyebrow: 'SETTINGS',
    title: '目標設定',
    description: '自分のペースに合わせて目標を設定しましょう。',
  },
}

function waitForFirestore<T>(operation: Promise<T>): Promise<T> {
  let timerId: number | undefined
  const timeout = new Promise<T>((_, reject) => {
    timerId = window.setTimeout(() => {
      reject(Object.assign(new Error('Firestore request timed out.'), { code: 'firestore-timeout' }))
    }, 15_000)
  })

  return Promise.race([operation, timeout]).finally(() => {
    if (timerId !== undefined) window.clearTimeout(timerId)
  })
}

function getDataLoadErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : ''

  if (code === 'permission-denied') {
    return 'Firestoreの読み取りが拒否されました。Firestoreのルールを公開したか確認してください。'
  }
  if (code === 'not-found' || code === 'failed-precondition') {
    return 'Firestore Databaseが未作成か、接続先プロジェクトが違います。Firebase Consoleを確認してください。'
  }
  if (code === 'unavailable' || code === 'deadline-exceeded' || code === 'firestore-timeout') {
    return 'Firestoreから応答がありません。ネットワークとFirestore Databaseの状態を確認してください。'
  }
  return 'Firebaseから記録を読み込めません。Firestore Database、ルール、プロジェクト設定を確認してください。'
}

function formatDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('ja-JP', {
    month: 'numeric',
    day: 'numeric',
  })
}

function getRequirementUnit(criterion: EvolutionCriterion): string {
  if (criterion === 'totalSteps') return '歩'
  if (criterion === 'weightProgress' || criterion === 'weightGoal') return '%'
  return '日'
}

const TREND_PERIOD_OPTIONS: { value: TrendPeriod; label: string; rangeLabel: string }[] = [
  { value: 'day', label: '日別', rangeLabel: '直近7日間' },
  { value: 'week', label: '週別', rangeLabel: '直近8週間' },
  { value: 'month', label: '月別', rangeLabel: '直近12か月' },
]

function getWeightChartGeometry(points: readonly TrendPoint[]) {
  const weights = points
    .map((point) => point.weightKg)
    .filter((weight): weight is number => weight !== null)
  const minimum = weights.length > 0 ? Math.min(...weights) : 0
  const maximum = weights.length > 0 ? Math.max(...weights) : 1
  const padding = Math.max((maximum - minimum) * 0.2, 0.5)
  const scaleMinimum = minimum - padding
  const scaleMaximum = maximum + padding
  const positions = points.map((point, index) => {
    if (point.weightKg === null) {
      return null
    }

    return {
      x: ((index + 0.5) / points.length) * 100,
      y: 10 + ((scaleMaximum - point.weightKg) / (scaleMaximum - scaleMinimum)) * 80,
    }
  })
  const segments: string[][] = []
  let segment: string[] = []

  for (const position of positions) {
    if (position === null) {
      if (segment.length > 1) {
        segments.push(segment)
      }
      segment = []
      continue
    }

    segment.push(`${position.x},${position.y}`)
  }
  if (segment.length > 1) {
    segments.push(segment)
  }

  return { positions, segments }
}

export function StepHistory({ page, userId }: { page: AppPage; userId: string | null }) {
  const characterFrameRef = useRef<HTMLIFrameElement | null>(null)
  const characterFrameReady = useRef(false)
  const pendingCharacterReaction = useRef<CharacterReaction | null>(null)
  const characterEvolutionAvailable = useRef(false)
  const setCharacterFrameRef = useCallback((frame: HTMLIFrameElement | null) => {
    characterFrameRef.current = frame
    characterFrameReady.current = false
  }, [])
  const sendCharacterReaction = useCallback((
    reaction: CharacterReaction,
    waitForFrameReload = false,
  ) => {
    pendingCharacterReaction.current = reaction
    const frame = characterFrameRef.current
    if (waitForFrameReload || !characterFrameReady.current || !frame?.contentWindow) {
      return
    }

    frame.contentWindow.postMessage(
      { type: 'yasetchi:reaction', state: reaction },
      window.location.origin,
    )
    pendingCharacterReaction.current = null
  }, [])
  const handleCharacterFrameLoad = useCallback(() => {
    characterFrameReady.current = true
    const frame = characterFrameRef.current
    if (frame?.contentWindow) {
      frame.contentWindow.postMessage(
        {
          type: 'yasetchi:evolution-availability',
          available: characterEvolutionAvailable.current,
        },
        window.location.origin,
      )
    }

    const reaction = pendingCharacterReaction.current
    if (!reaction || !frame?.contentWindow) {
      return
    }

    frame.contentWindow.postMessage(
      { type: 'yasetchi:reaction', state: reaction },
      window.location.origin,
    )
    pendingCharacterReaction.current = null
  }, [])
  const [progressData, setProgressData] = useState(createDefaultProgressData)
  const [stepRecordSummary, setStepRecordSummary] = useState<StepRecordSummary>({
    dailyRecords: [],
    totalSteps: 0,
    ignoredRecordCount: 0,
    duplicateDateCount: 0,
  })
  const stepRecords = stepRecordSummary.dailyRecords
  const [stepGoalInput, setStepGoalInput] = useState(() => String(createDefaultProgressData().dailyStepGoal))
  const [weightGoalInput, setWeightGoalInput] = useState('')
  const [recordDate, setRecordDate] = useState(getLocalDateKey())
  const [recordWeight, setRecordWeight] = useState('')
  const [stepRecordDate, setStepRecordDate] = useState(getLocalDateKey())
  const [stepRecordInput, setStepRecordInput] = useState('')
  const [recordsView, setRecordsView] = useState<'steps' | 'weight'>('steps')
  const [recordsPeriod, setRecordsPeriod] = useState<TrendPeriod>('day')
  const [showStepHistory, setShowStepHistory] = useState(false)
  const [showWeightHistory, setShowWeightHistory] = useState(false)
  const [showAllStepRecords, setShowAllStepRecords] = useState(false)
  const [showAllWeightRecords, setShowAllWeightRecords] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [dataLoading, setDataLoading] = useState(() => Boolean(userId))

  useEffect(() => {
    if (!userId) return
    const uid = userId
    let cancelled = false

    async function loadData() {
      setDataLoading(true)
      try {
        const loaded = await waitForFirestore(loadUserData(uid))
        let data = loaded.progressData
        const needsEvolutionSave = data.evolutionStage === null
        if (needsEvolutionSave) {
          const previousEvolution = determineEvolution(
            loaded.stepRecordSummary.dailyRecords,
            data.dailyStepGoal,
            undefined,
            data,
          )
          data = {
            ...data,
            evolutionStage: previousEvolution.stage,
            evolutionRoute: previousEvolution.route,
          }
        }

        if (cancelled) return
        setProgressData(data)
        setStepRecordSummary(loaded.stepRecordSummary)
        setStepGoalInput(String(data.dailyStepGoal))
        setWeightGoalInput(data.targetWeightKg === null ? '' : String(data.targetWeightKg))
        setStorageError('')
        if (needsEvolutionSave) {
          try {
            await waitForFirestore(saveUserProgressData(uid, data))
          } catch (error) {
            console.error('キャラクターの成長状態を保存できませんでした。', error)
            if (!cancelled) setStorageError('キャラクターの成長状態を保存できませんでした。')
          }
        }
      } catch (error) {
        console.error('記録を読み込めませんでした。', error)
        if (!cancelled) {
          setStorageError(getDataLoadErrorMessage(error))
        }
      } finally {
        if (!cancelled) setDataLoading(false)
      }
    }

    void loadData()
    return () => { cancelled = true }
  }, [userId])
  const goal = progressData.dailyStepGoal
  const recordSummary = stepRecordSummary
  const currentStage = progressData.evolutionStage ?? 1
  const evolution = getEvolutionStatus({
    records: stepRecords,
    currentStage,
    currentRoute: progressData.evolutionRoute,
    goal,
    weight: progressData,
  })
  const canEvolve = evolution.canEvolve
  const nextEvolutionRoute = evolution.nextRoute
  const nextEvolutionStage = evolution.nextStage
  const currentStageLabel = getEvolutionStageLabel(
    currentStage,
    progressData.evolutionRoute,
    evolution.eligibility.masterAchieved,
  )
  const eligibleCriterionLabel = evolution.achievedCriterionLabel
  const nextEvolutionLabel = evolution.nextStageLabel
  const weightGoal = evolution.eligibility.weightGoal
  const weightGoalNote = weightGoal.status === 'no-target'
    ? '目標設定で目標体重を入れると、この条件が使えます。'
    : weightGoal.status === 'no-record'
      ? '体重を記録すると、この条件が使えます。最初の記録がスタートの体重になります。'
      : weightGoal.status === 'target-not-below-start'
        ? `目標体重を最初の記録（${weightGoal.startWeightKg?.toLocaleString('ja-JP')}kg）より低くすると、この条件が使えます。`
        : `スタート ${weightGoal.startWeightKg?.toLocaleString('ja-JP')}kg → いちばん軽い記録 ${weightGoal.bestWeightKg?.toLocaleString('ja-JP')}kg → 目標 ${weightGoal.targetWeightKg?.toLocaleString('ja-JP')}kg`
  const streakExplanation = `1日${goal.toLocaleString('ja-JP')}歩以上を毎日続けた日数です。今日の目標を達成すると今日の分が加わります。届かなかった日が1日でもあると、翌日に0日に戻ります。`
  const weeklySummary = summarizeWeek(stepRecords, goal)
  const todayDate = getLocalDateKey()
  const trendPoints = summarizeTrend(
    recordsPeriod,
    stepRecords,
    progressData.weightRecords,
    todayDate,
  )
  const chartStepScale = Math.max(
    1,
    ...trendPoints.map((point) => point.steps ?? 0),
    ...(recordsPeriod === 'day' ? [goal] : []),
  )
  const trendStepsTotal = trendPoints.reduce((total, point) => total + (point.steps ?? 0), 0)
  const latestTrendWeight = [...trendPoints].reverse().find((point) => point.weightKg !== null)
  const hasTrendData = recordsView === 'steps'
    ? trendPoints.some((point) => point.steps !== null)
    : trendPoints.some((point) => point.weightKg !== null)
  const weightChartGeometry = recordsView === 'weight'
    ? getWeightChartGeometry(trendPoints)
    : null
  const trendPeriodOption = TREND_PERIOD_OPTIONS.find((option) => option.value === recordsPeriod)
  const chartMetricLabel = recordsView === 'steps' ? '歩数' : '体重'
  const chartPeriodLabel = recordsPeriod === 'day'
    ? '日別'
    : recordsPeriod === 'week'
      ? '週別'
      : '月別'
  const chartPointData = trendPoints.map((point) => {
    const dateLabel = recordsPeriod === 'month'
      ? `${Number(point.date.slice(5, 7))}月`
      : formatDate(point.date)
    const accessibleDateLabel = recordsPeriod === 'month'
      ? `${point.date.slice(0, 4)}年${Number(point.date.slice(5, 7))}月`
      : recordsPeriod === 'week'
        ? `${formatDate(point.date)}から${formatDate(point.endDate)}`
        : formatDate(point.date)
    const accessibleValue = recordsView === 'steps'
      ? point.steps === null ? '記録なし' : `${point.steps.toLocaleString('ja-JP')}歩`
      : point.weightKg === null ? '記録なし' : `${point.weightKg.toLocaleString('ja-JP')}kg`
    const visibleValue = recordsView === 'steps'
      ? point.steps === null
        ? '—'
        : point.steps >= 10_000
          ? `${(point.steps / 1_000).toFixed(point.steps % 1_000 === 0 ? 0 : 1)}k`
          : point.steps.toLocaleString('ja-JP')
      : point.weightKg === null
        ? '—'
        : point.weightKg.toLocaleString('ja-JP')

    return {
      point,
      dateLabel,
      accessibleLabel: `${accessibleDateLabel}: ${accessibleValue}`,
      visibleValue,
    }
  })
  const todaySteps =
    recordSummary.dailyRecords.find((record) => record.date === todayDate)?.steps ?? 0
  const hasStepRecordToday = recordSummary.dailyRecords.some((record) => record.date === todayDate)
  const stepProgress = Math.min((todaySteps / goal) * 100, 100)
  const nextGrowthRequirement = evolution.requirements.filter((requirement) => !requirement.bonus).sort((left, right) => {
    const leftProgress = left.current / left.required
    const rightProgress = right.current / right.required
    return rightProgress - leftProgress
  })[0]
  const nextGrowthProgress = evolution.nextStage === null
    ? 100
    : nextGrowthRequirement
      ? Math.min((nextGrowthRequirement.current / nextGrowthRequirement.required) * 100, 100)
      : 0
  const nextGrowthDescription = evolution.canEvolve
    ? `${eligibleCriterionLabel}の条件を達成！「${nextEvolutionLabel}」に進化できます`
    : nextGrowthRequirement
      ? `${nextGrowthRequirement.criterionLabel}・あと${nextGrowthRequirement.remaining.toLocaleString('ja-JP')}${getRequirementUnit(nextGrowthRequirement.criterion)}`
      : 'すべての進化を達成しました。'
  const characterMessage = evolution.canEvolve
    ? `進化の準備ができたよ！第${evolution.nextStage}段階に進もう。`
    : todaySteps >= goal
      ? '目標達成！今日はたくさん歩けたね。'
      : todaySteps > 0
        ? `いい調子！あと${(goal - todaySteps).toLocaleString('ja-JP')}歩で今日の目標だよ。`
        : hasStepRecordToday
          ? '記録できたね。今日も自分のペースでいこう！'
          : '今日の歩数を記録して、一緒に冒険を始めよう！'
  const homeMissions = [
    {
      key: 'record',
      title: '今日の歩数を記録する',
      detail: hasStepRecordToday ? '今日の記録は保存済み' : '歩数を入力して今日の記録を残そう',
      progress: hasStepRecordToday ? 100 : 0,
      status: hasStepRecordToday ? '達成' : '未記録',
      complete: hasStepRecordToday,
      href: '#home-step-entry',
    },
    {
      key: 'goal',
      title: '今日の目標を達成する',
      detail: todaySteps >= goal
        ? `${goal.toLocaleString('ja-JP')}歩達成！`
        : `あと${(goal - todaySteps).toLocaleString('ja-JP')}歩`,
      progress: stepProgress,
      status: todaySteps >= goal ? '達成' : `${Math.floor(stepProgress)}%`,
      complete: todaySteps >= goal,
      href: '#home-step-entry',
    },
    {
      key: 'evolution',
      title: evolution.canEvolve
        ? 'キャラクターを進化させる'
        : evolution.nextStage === null
          ? 'すべての進化を達成'
          : '次の成長を目指す',
      detail: evolution.canEvolve
        ? `第${evolution.nextStage}段階へ進化しよう`
        : nextGrowthDescription,
      progress: nextGrowthProgress,
      status: evolution.canEvolve
        ? '進化可能'
        : evolution.nextStage === null
          ? '達成'
          : '育成中',
      complete: evolution.nextStage === null,
      href: evolution.canEvolve ? '#/character' : undefined,
    },
  ]
  const hasWeightRecordToday = progressData.weightRecords.some(
    (record) => record.date === todayDate,
  )
  const sortedWeightRecords = [...progressData.weightRecords].sort((left, right) =>
    right.date.localeCompare(left.date),
  )
  const visibleWeightRecords = showAllWeightRecords
    ? sortedWeightRecords
    : sortedWeightRecords.slice(0, 7)
  const sortedStepRecords = [...recordSummary.dailyRecords].reverse()
  const visibleStepRecords = showAllStepRecords
    ? sortedStepRecords
    : sortedStepRecords.slice(0, 3)
  const latestWeight = sortedWeightRecords[0]

  const handleStepsChange = useCallback(async (stepData: StepData) => {
    if (!userId) throw new Error('プレビューでは記録を保存できません。')
    try {
      const nextSummary = await upsertUserStepRecord(userId, {
        date: stepData.date,
        steps: stepData.steps,
      })
      setStepRecordSummary(nextSummary)
      setStorageError('')
      sendCharacterReaction(stepData.steps >= goal ? 'jump' : 'happy')
    } catch (error) {
      console.error('歩数記録を保存できませんでした。', error)
      setStorageError('歩数記録をFirebaseに保存できませんでした。通信状態とFirestoreルールを確認してください。')
      setStatusMessage('')
      throw error
    }
  }, [goal, sendCharacterReaction, userId])

  const persistProgressData = useCallback((nextData: ProgressData, message: string): boolean => {
    if (!userId) {
      setStorageError('プレビュー画面ではFirebase保存を利用できません。')
      setStatusMessage('')
      return false
    }
    setProgressData(nextData)
    setStorageError('')
    setStatusMessage('Firebaseに保存中…')
    void saveUserProgressData(userId, nextData).then(() => {
      setStorageError('')
      setStatusMessage(message)
    }).catch((error: unknown) => {
      console.error('データをFirebaseに保存できませんでした。', error)
      setStorageError('Firebaseに保存できませんでした。通信状態とFirestoreルールを確認してください。')
      setStatusMessage('')
    })
    return true
  }, [userId])

  useEffect(() => {
    characterEvolutionAvailable.current = evolution.canEvolve
    const frame = characterFrameRef.current
    if (!characterFrameReady.current || !frame?.contentWindow) {
      return
    }

    frame.contentWindow.postMessage(
      {
        type: 'yasetchi:evolution-availability',
        available: evolution.canEvolve,
      },
      window.location.origin,
    )
  }, [evolution.canEvolve])

  useEffect(() => {
    function handleEvolutionRequest() {
      if (!canEvolve || nextEvolutionStage === null) {
        return false
      }

      return persistProgressData(
        {
          ...progressData,
          evolutionStage: nextEvolutionStage,
          evolutionRoute: nextEvolutionRoute,
        },
        `${eligibleCriterionLabel}の条件を達成して「${nextEvolutionLabel}」に進化しました！`,
      )
    }

    function handleCharacterMessage(event: MessageEvent) {
      if (
        event.origin !== window.location.origin ||
        event.source !== characterFrameRef.current?.contentWindow ||
        typeof event.data !== 'object' ||
        event.data === null ||
        !('type' in event.data) ||
        event.data.type !== 'yasetchi:evolution-request'
      ) {
        return
      }

      const accepted = handleEvolutionRequest()
      characterFrameRef.current?.contentWindow?.postMessage(
        { type: 'yasetchi:evolution-result', accepted },
        event.origin,
      )
    }

    window.addEventListener('message', handleCharacterMessage)
    return () => window.removeEventListener('message', handleCharacterMessage)
  }, [
    canEvolve,
    eligibleCriterionLabel,
    nextEvolutionLabel,
    nextEvolutionRoute,
    nextEvolutionStage,
    persistProgressData,
    progressData,
  ])

  function handleSaveGoals(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const dailyStepGoal = Number(stepGoalInput)
    const targetWeightKg = weightGoalInput.trim() === '' ? null : Number(weightGoalInput)

    if (
      !Number.isSafeInteger(dailyStepGoal) ||
      dailyStepGoal < 1 ||
      dailyStepGoal > 1_000_000 ||
      (targetWeightKg !== null &&
        (!Number.isFinite(targetWeightKg) || targetWeightKg < 1 || targetWeightKg > 500))
    ) {
      setStorageError('目標は歩数 1〜1,000,000 歩、体重 1〜500 kg の範囲で入力してください。')
      setStatusMessage('')
      return
    }

    persistProgressData(
      { ...progressData, dailyStepGoal, targetWeightKg },
      '目標を保存しました。',
    )
  }

  function handleAddWeightRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const weightKg = Number(recordWeight)

    if (!isValidDateKey(recordDate) || !Number.isFinite(weightKg) || weightKg < 1 || weightKg > 500) {
      setStorageError('日付と体重（1〜500 kg）を正しく入力してください。')
      setStatusMessage('')
      return
    }

    const replacesExistingRecord = progressData.weightRecords.some(
      (record) => record.date === recordDate,
    )
    const weightRecords = [
      ...progressData.weightRecords.filter((record) => record.date !== recordDate),
      { date: recordDate, weightKg },
    ].sort((left, right) => left.date.localeCompare(right.date))

    if (
      persistProgressData(
        { ...progressData, weightRecords },
        replacesExistingRecord ? '同じ日付の体重記録を更新しました。' : '体重を記録しました。',
      )
    ) {
      setRecordWeight('')
    }
  }

  async function handleSaveStepRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const steps = Number(stepRecordInput)

    if (
      !isValidDateKey(stepRecordDate) ||
      stepRecordDate > todayDate ||
      !Number.isSafeInteger(steps) ||
      steps < 0 ||
      steps > 1_000_000
    ) {
      setStorageError('今日以前の日付と歩数（0〜1,000,000 歩）を正しく入力してください。')
      setStatusMessage('')
      return
    }

    if (!userId) {
      setStorageError('プレビュー画面ではFirebase保存を利用できません。')
      setStatusMessage('')
      return
    }

    try {
      const nextSummary = await upsertUserStepRecord(userId, { date: stepRecordDate, steps })
      setStepRecordSummary(nextSummary)
      sendCharacterReaction(steps >= goal ? 'jump' : 'happy')
      setStepRecordInput('')
      setStorageError('')
      setStatusMessage('歩数をFirebaseに保存しました。同じ日付の記録は更新されます。')
    } catch (error) {
      console.error('歩数記録を保存できませんでした。', error)
      setStorageError('歩数記録をFirebaseに保存できませんでした。通信状態とFirestoreルールを確認してください。')
      setStatusMessage('')
    }
  }

  function handleDeleteWeightRecord(date: string) {
    const weightRecords = progressData.weightRecords.filter((record) => record.date !== date)
    persistProgressData({ ...progressData, weightRecords }, '体重記録を削除しました。')
  }

  if (dataLoading) {
    return <main className="progress-page">記録を読み込んでいます…</main>
  }

  return (
    <main className={`progress-page ${page}-page`}>
      <header className="progress-header">
        <div>
          {PAGE_CONTENT[page].eyebrow && (
            <p className="eyebrow">{PAGE_CONTENT[page].eyebrow}</p>
          )}
          <h1>{PAGE_CONTENT[page].title}</h1>
          {PAGE_CONTENT[page].description && (
            <p className="header-description">{PAGE_CONTENT[page].description}</p>
          )}
        </div>
      </header>

      {page === 'settings' && (
        <form className="panel goal-panel" onSubmit={handleSaveGoals}>
          <div className="panel-heading">
            <div>
              <p className="eyebrow">YOUR GOALS</p>
              <h2>目標</h2>
            </div>
          </div>
          <div className="goal-fields">
            <label className="goal-field">
              <span>1日の歩数目標</span>
              <span className="input-with-unit">
                <input
                  type="number"
                  min="1"
                  max="1000000"
                  step="500"
                  value={stepGoalInput}
                  onChange={(event) => setStepGoalInput(event.currentTarget.value)}
                  required
                />
                <span>歩</span>
              </span>
            </label>
            <label className="goal-field">
              <span>目標体重</span>
              <span className="input-with-unit">
                <input
                  type="number"
                  min="1"
                  max="500"
                  step="0.1"
                  value={weightGoalInput}
                  onChange={(event) => setWeightGoalInput(event.currentTarget.value)}
                  placeholder="未設定"
                />
                <span>kg</span>
              </span>
            </label>
            <button className="primary-button" type="submit">目標を保存</button>
          </div>
          <p className="storage-note">
            データはこのブラウザー内に保存されます。ログインや端末間の同期はまだありません。
          </p>
        </form>
      )}

      {storageError && <p className="feedback-message error-message" role="alert">{storageError}</p>}
      {statusMessage && <p className="feedback-message" role="status">{statusMessage}</p>}
      {page === 'records' && (
        <p className="data-note records-note">
          歩数は手入力です。歩数・体重・目標はこのブラウザー内に保存され、端末間では同期されません。
        </p>
      )}
      {page === 'records' &&
        recordsView === 'steps' &&
        (recordSummary.ignoredRecordCount > 0 || recordSummary.duplicateDateCount > 0) && (
          <p className="data-note records-note" role="status">
            {recordSummary.ignoredRecordCount > 0 &&
              `不正な日付または歩数の記録を${recordSummary.ignoredRecordCount}件除外しました。 `}
            {recordSummary.duplicateDateCount > 0 &&
              `同日付の重複記録${recordSummary.duplicateDateCount}件は最大歩数を集計しました。`}
          </p>
        )}
      {page === 'records' && (
        <div className="records-tabs" role="group" aria-label="表示するデータ">
          <button
            type="button"
            className={recordsView === 'steps' ? 'records-tab active' : 'records-tab'}
            aria-pressed={recordsView === 'steps'}
            onClick={() => setRecordsView('steps')}
          >
            歩数
          </button>
          <button
            type="button"
            className={recordsView === 'weight' ? 'records-tab active' : 'records-tab'}
            aria-pressed={recordsView === 'weight'}
            onClick={() => setRecordsView('weight')}
          >
            体重
          </button>
        </div>
      )}

      {page === 'records' && (
        <>
          <div className="records-period-tabs" role="group" aria-label="グラフの期間">
            {TREND_PERIOD_OPTIONS.map((option) => (
              <button
                type="button"
                className={recordsPeriod === option.value ? 'records-period-tab active' : 'records-period-tab'}
                aria-pressed={recordsPeriod === option.value}
                key={option.value}
                onClick={() => setRecordsPeriod(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <section className="panel records-chart-panel" aria-labelledby="records-chart-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">TREND ANALYSIS</p>
                <h2 id="records-chart-title">{chartMetricLabel}の推移</h2>
              </div>
              <span className="history-count">
                {trendPeriodOption?.rangeLabel}
              </span>
            </div>
            <p className="records-chart-total">
              {recordsView === 'steps'
                ? <>期間合計 <strong>{trendStepsTotal.toLocaleString('ja-JP')} 歩</strong></>
                : <>期間内の最新記録 <strong>
                  {latestTrendWeight
                    ? `${latestTrendWeight.weightKg?.toLocaleString('ja-JP')} kg`
                    : '記録なし'}
                </strong></>}
            </p>
            {!hasTrendData && (
              <p className="records-chart-empty">
                この期間の{recordsView === 'steps' ? '歩数' : '体重'}記録はありません。
              </p>
            )}
            <div
              className={`records-chart ${recordsView === 'steps' ? 'is-steps' : 'is-weight'}`}
              style={{ gridTemplateColumns: `repeat(${trendPoints.length}, minmax(0, 1fr))` }}
              role="img"
              aria-label={`${chartMetricLabel}の${chartPeriodLabel}推移。${chartPointData.map(({ accessibleLabel }) => accessibleLabel).join('、')}`}
            >
              {weightChartGeometry && (
                <svg className="records-chart-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  {weightChartGeometry.segments.map((segment, index) => (
                    <polyline
                      key={`segment-${index}`}
                      points={segment.join(' ')}
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                  {weightChartGeometry.positions.map((position, index) => position && (
                    <circle
                      key={`point-${index}`}
                      cx={position.x}
                      cy={position.y}
                      r="1.5"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                </svg>
              )}
              {chartPointData.map(({ point, dateLabel, accessibleLabel, visibleValue }) => {
                return (
                  <div
                    className="records-chart-point"
                    key={point.date}
                    aria-label={accessibleLabel}
                  >
                    <span className="records-chart-value">{visibleValue}</span>
                    <div className="records-chart-track">
                      {recordsView === 'steps' && point.steps !== null && point.steps > 0 && (
                        <span
                          className="records-chart-bar"
                          style={{ height: `${(point.steps / chartStepScale) * 100}%` }}
                        />
                      )}
                      {recordsView === 'steps' && recordsPeriod === 'day' && (
                        <span
                          className="records-chart-goal"
                          style={{ bottom: `${(goal / chartStepScale) * 100}%` }}
                        />
                      )}
                    </div>
                    <span className="records-chart-label">{dateLabel}</span>
                  </div>
                )
              })}
            </div>
            {recordsView === 'steps' && recordsPeriod === 'day' && (
              <div className="chart-legend">
                <span><i className="legend-line" /> 1日の目標 {goal.toLocaleString('ja-JP')} 歩</span>
              </div>
            )}
          </section>
        </>
      )}

      {page === 'home' && (
        <div className="home-dashboard">
          <section className="home-character-card" aria-label="キャラクターと今日の歩数目標">
            <div className="home-character-copy">
              <div className="home-step-progress">
                <div className="home-step-progress-heading">
                  <span>今日の歩数</span>
                  <strong>
                    {todaySteps.toLocaleString('ja-JP')}
                    <small> / {goal.toLocaleString('ja-JP')} 歩</small>
                  </strong>
                </div>
                <div
                  className="home-step-progress-track"
                  role="progressbar"
                  aria-label="今日の歩数目標"
                  aria-valuemin={0}
                  aria-valuemax={goal}
                  aria-valuenow={Math.min(todaySteps, goal)}
                >
                  <span style={{ width: `${stepProgress}%` }} />
                </div>
              </div>
              <p className="home-character-message" role="status">
                <span>やせっち</span>
                {characterMessage}
              </p>
              <a className="home-character-button" href="#/character">
                キャラクター画面 <span aria-hidden="true">→</span>
              </a>
            </div>
            <div className="home-character-visual">
              <iframe
                key={currentStage}
                className="home-character-frame"
                src={`/character/character.html?stage=${currentStage}&compact=1`}
                title={`${currentStageLabel}のキャラクター`}
                loading="lazy"
                ref={setCharacterFrameRef}
                onLoad={handleCharacterFrameLoad}
              />
              <span className="home-stage-badge">
                第{currentStage}段階 · {currentStageLabel}
              </span>
            </div>
          </section>

          <div className="home-side-panel">
            <section
              id="home-step-entry"
              className="panel today-step-panel"
              aria-labelledby="today-steps-title"
            >
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">TODAY'S STEPS</p>
                  <h2 id="today-steps-title">歩数を記録</h2>
                </div>
              </div>
              <StepTracker dailyGoal={goal} todaySteps={todaySteps} onStepsChange={handleStepsChange} />
            </section>

            <section className="panel home-missions-panel" aria-labelledby="home-missions-title">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">TODAY'S MISSIONS</p>
                  <h2 id="home-missions-title">今日のミッション</h2>
                </div>
              </div>
              {evolution.canEvolve && (
                <a className="home-evolution-notice" href="#/character">
                  <strong>進化できるようになりました！</strong>
                  <span>
                    第{evolution.nextStage}段階へ進もう
                  </span>
                </a>
              )}
              <ul className="home-mission-list">
                {homeMissions.map((mission, index) => {
                  const content = (
                    <>
                      <span className="home-mission-icon" aria-hidden="true">
                        {mission.complete ? '✓' : String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="home-mission-content">
                        <span className="home-mission-heading">
                          <strong>{mission.title}</strong>
                          <span className={mission.status === '進化可能' ? 'home-mission-status is-ready' : 'home-mission-status'}>
                            {mission.status}
                          </span>
                        </span>
                        <span className="home-mission-detail">{mission.detail}</span>
                        <span
                          className="home-mission-track"
                          role="progressbar"
                          aria-label={`${mission.title}の進捗`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(mission.progress)}
                        >
                          <span style={{ width: `${mission.progress}%` }} />
                        </span>
                      </span>
                    </>
                  )

                  return (
                  <li
                    className={[
                      'home-mission',
                      mission.complete ? 'is-complete' : '',
                      mission.status === '進化可能' ? 'is-ready' : '',
                    ].filter(Boolean).join(' ')}
                    key={mission.key}
                  >
                    {mission.href
                      ? <a className="home-mission-link" href={mission.href}>{content}</a>
                      : <div className="home-mission-link">{content}</div>}
                  </li>
                  )
                })}
              </ul>
            </section>
          </div>
          <details className="home-details">
            <summary className="home-details-toggle">
              <span>成長と記録の詳細</span>
              <span className="home-details-hint">進化条件・累計歩数・体重記録</span>
            </summary>
            <section className="summary-grid home-summary-grid" aria-label="成長と歩数の記録">
              <article className="summary-card total-card">
                <span className="card-label">累計歩数</span>
                <strong>{recordSummary.totalSteps.toLocaleString('ja-JP')}</strong>
                <span className="card-caption">これまでに歩いた歩数</span>
              </article>
              <article className="summary-card">
                <span className="card-label">連続達成</span>
                <strong>
                  {evolution.eligibility.streakDays}
                  <small> 日</small>
                </strong>
                <span className="card-caption">
                  毎日{goal.toLocaleString('ja-JP')}歩以上を続けた日数（途切れると0日）
                </span>
              </article>
              <article className="summary-card">
                <span className="card-label">今週の目標達成</span>
                <strong>
                  {weeklySummary.achievedDays}
                  <small> / 7 日</small>
                </strong>
                <span className="card-caption">月曜日から日曜日</span>
              </article>
              <article className={evolution.canEvolve ? 'summary-card growth-summary-card is-ready' : 'summary-card growth-summary-card'}>
                <span className="card-label">次の成長</span>
                <strong>{evolution.nextStage === null ? '達成' : `${Math.round(nextGrowthProgress)}%`}</strong>
                <span className="card-caption">{nextGrowthDescription}</span>
                <span className="growth-summary-track" aria-hidden="true">
                  <span style={{ width: `${nextGrowthProgress}%` }} />
                </span>
              </article>
              <a className="summary-card home-weight-summary" href="#/records">
                <span className="card-label">今日の体重記録</span>
                <strong>{hasWeightRecordToday ? '記録済み' : '未記録'}</strong>
                <span className="card-caption">タップして記録画面へ</span>
              </a>
            </section>
          </details>
        </div>
      )}

      {page === 'character' && (
        <section className="panel character-panel" aria-labelledby="character-title">
          <div className="panel-heading">
            <div>
              <h2 id="character-title">{currentStageLabel}</h2>
            </div>
            <span className="history-count">第{currentStage}段階</span>
          </div>
          <section className="evolution-progress" aria-live="polite">
            <p className={evolution.canEvolve ? 'evolution-ready-message' : 'evolution-next-message'}>
              {evolution.canEvolve
                ? `進化可能！${eligibleCriterionLabel}の条件を達成したので「${nextEvolutionLabel}」に進化できます。`
                : evolution.nextStage === null
                  ? 'すべての進化を達成しました。'
                  : evolution.nextStage === 2
                    ? '第2段階への条件（どれか1つを達成で進化。達成した条件によって称号が変わります）'
                    : '最終形態への条件（目標体重以下の記録が1回でもあれば進化）'}
            </p>
            {evolution.requirements.length > 0 && (
              <ul className="evolution-requirements">
                {evolution.requirements.map((requirement) => {
                  const unit = getRequirementUnit(requirement.criterion)
                  const isWeightCriterion =
                    requirement.criterion === 'weightProgress' || requirement.criterion === 'weightGoal'
                  const progress = requirement.required === 0
                    ? 100
                    : Math.min((requirement.current / requirement.required) * 100, 100)
                  const remainingKg = weightGoal.bestWeightKg !== null && weightGoal.targetWeightKg !== null
                    ? Math.max(0, weightGoal.bestWeightKg - weightGoal.targetWeightKg)
                    : null
                  const remainingText = requirement.remaining === 0
                    ? '達成済み'
                    : requirement.criterion === 'weightGoal' && weightGoal.status === 'ready' && remainingKg !== null
                      ? `目標まであと ${Number(remainingKg.toFixed(1)).toLocaleString('ja-JP')} kg`
                      : `あと ${requirement.remaining.toLocaleString('ja-JP')} ${unit}`

                  return (
                    <li
                      className={requirement.bonus ? 'evolution-requirement is-bonus' : 'evolution-requirement'}
                      key={requirement.key}
                    >
                      <div className="evolution-requirement-heading">
                        <span>{requirement.criterionLabel}</span>
                        <strong>
                          {requirement.current.toLocaleString('ja-JP')} / {requirement.required.toLocaleString('ja-JP')} {unit}
                        </strong>
                      </div>
                      <p className="evolution-requirement-reward">
                        {requirement.bonus
                          ? `ボーナス：累計歩数と最長連続達成の両方を達成していると「${requirement.stageLabel}」に`
                          : `達成すると「${requirement.stageLabel}」に進化`}
                      </p>
                      {requirement.criterion === 'streakDays' && (
                        <p className="evolution-requirement-note">{streakExplanation}</p>
                      )}
                      {requirement.criterion === 'longestStreakDays' && (
                        <p className="evolution-requirement-note">
                          1日{goal.toLocaleString('ja-JP')}歩以上を、これまでで一番長く続けた日数です。途切れても記録は残ります。
                        </p>
                      )}
                      {isWeightCriterion && (
                        <p className="evolution-requirement-note">
                          {requirement.criterion === 'weightProgress'
                            ? '最初に記録した体重から目標体重までの差のうち、どれだけ減らせたかの割合です。半分まで来たら進化できます。'
                            : '目標体重以下の記録が1回でもあれば達成です。'}
                          {' '}{weightGoalNote}
                        </p>
                      )}
                      <div className="evolution-progress-track" aria-hidden="true">
                        <span style={{ width: `${progress}%` }} />
                      </div>
                      <small>{remainingText}</small>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
          <iframe
            key={currentStage}
            className="character-frame"
            src={`/character/character.html?stage=${currentStage}&embed=1`}
            title="歩数の進捗に応じて進化するキャラクター"
            loading="lazy"
            ref={setCharacterFrameRef}
            onLoad={handleCharacterFrameLoad}
          />
        </section>
      )}

      {page === 'records' && recordsView === 'weight' && (
        <section className="panel weight-panel" aria-labelledby="weight-title">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">WEIGHT TRACKING</p>
            <h2 id="weight-title">体重記録</h2>
          </div>
          <span className="history-count">{progressData.weightRecords.length} 日分</span>
        </div>
        <p className="weight-current">
          最新の記録{' '}
          <strong>
            {latestWeight ? `${latestWeight.weightKg.toLocaleString('ja-JP')} kg` : 'まだありません'}
          </strong>
          {progressData.targetWeightKg !== null && latestWeight && (
            <span>
              {latestWeight.weightKg === progressData.targetWeightKg
                ? '目標体重です'
                : `目標まで ${Math.abs(latestWeight.weightKg - progressData.targetWeightKg).toLocaleString('ja-JP')} kg`}
            </span>
          )}
        </p>
        <form className="weight-entry-form" onSubmit={handleAddWeightRecord}>
          <label>
            <span>日付</span>
            <input
              type="date"
              value={recordDate}
              onChange={(event) => setRecordDate(event.currentTarget.value)}
              required
            />
          </label>
          <label>
            <span>体重</span>
            <span className="input-with-unit">
              <input
                type="number"
                min="1"
                max="500"
                step="0.1"
                value={recordWeight}
                onChange={(event) => setRecordWeight(event.currentTarget.value)}
                placeholder="例: 60.5"
                required
              />
              <span>kg</span>
            </span>
          </label>
          <button className="primary-button" type="submit">記録する</button>
        </form>
        {sortedWeightRecords.length > 0 && (
          <button
            type="button"
            className="history-toggle"
            aria-expanded={showWeightHistory}
            onClick={() => setShowWeightHistory((show) => !show)}
          >
            {showWeightHistory ? '体重履歴を閉じる' : `体重履歴を見る（${sortedWeightRecords.length}日分）`}
          </button>
        )}
        {showWeightHistory && sortedWeightRecords.length > 0 && (
          <ul className="weight-list">
            {visibleWeightRecords.map((record) => (
              <li className="weight-row" key={record.date}>
                <time dateTime={record.date}>{formatDate(record.date)}</time>
                <strong>{record.weightKg.toLocaleString('ja-JP')} kg</strong>
                <button
                  type="button"
                  className="delete-button"
                  onClick={() => handleDeleteWeightRecord(record.date)}
                  aria-label={`${formatDate(record.date)}の体重記録を削除`}
                >
                  削除
                </button>
              </li>
            ))}
          </ul>
        )}
        {showWeightHistory && sortedWeightRecords.length > 7 && (
          <button
            type="button"
            className="history-toggle"
            aria-expanded={showAllWeightRecords}
            onClick={() => setShowAllWeightRecords((showAll) => !showAll)}
          >
            {showAllWeightRecords ? '直近7日に戻る' : `すべて見る（${sortedWeightRecords.length}日分）`}
          </button>
        )}
        </section>
      )}

      {page === 'records' && recordsView === 'steps' && (
        <section className="panel step-entry-panel" aria-labelledby="step-entry-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">ADD OR CORRECT</p>
              <h2 id="step-entry-title">日付別の歩数</h2>
            </div>
          </div>
          <form className="weight-entry-form step-entry-form" onSubmit={handleSaveStepRecord}>
            <label>
              <span>日付</span>
              <input
                type="date"
                value={stepRecordDate}
                max={todayDate}
                onChange={(event) => setStepRecordDate(event.currentTarget.value)}
                required
              />
            </label>
            <label>
              <span>歩数</span>
              <span className="input-with-unit">
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  step="1"
                  value={stepRecordInput}
                  onChange={(event) => setStepRecordInput(event.currentTarget.value)}
                  placeholder="例: 8000"
                  required
                />
                <span>歩</span>
              </span>
            </label>
            <button className="primary-button" type="submit">記録・修正</button>
          </form>
          <p className="storage-note">同じ日付の歩数を保存すると、既存の記録を更新します。</p>
        </section>
      )}

      {page === 'records' && recordsView === 'steps' && (
        recordSummary.dailyRecords.length === 0 ? (
          <p className="empty-history-note">歩数の記録はまだありません。</p>
        ) : showStepHistory ? (
          <section className="panel history-panel" aria-labelledby="history-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">RECENT ACTIVITY</p>
                <h2 id="history-title">日別履歴</h2>
              </div>
              <span className="history-count">{recordSummary.dailyRecords.length} 日分</span>
            </div>
            <button
              type="button"
              className="history-toggle"
              aria-expanded="true"
              onClick={() => setShowStepHistory(false)}
            >
              日別履歴を閉じる
            </button>
            <ul className="history-list">
              {visibleStepRecords.map((record) => {
                const achieved = record.steps >= goal

                return (
                  <li className="history-row" key={record.date}>
                    <time dateTime={record.date}>{formatDate(record.date)}</time>
                    <div className="history-progress" aria-hidden="true">
                      <span
                        className={achieved ? 'history-progress-fill achieved' : 'history-progress-fill'}
                        style={{
                          width: `${Math.min((record.steps / goal) * 100, 100)}%`,
                        }}
                      />
                    </div>
                    <strong>{record.steps.toLocaleString('ja-JP')} 歩</strong>
                    <span className={achieved ? 'achievement-badge achieved' : 'achievement-badge'}>
                      {achieved ? '達成' : 'あと少し'}
                    </span>
                  </li>
                )
              })}
            </ul>
            {sortedStepRecords.length > 3 && (
              <button
                type="button"
                className="history-toggle"
                aria-expanded={showAllStepRecords}
                onClick={() => setShowAllStepRecords((showAll) => !showAll)}
              >
                {showAllStepRecords ? '直近3日に戻る' : `すべて見る（${sortedStepRecords.length}日分）`}
              </button>
            )}
          </section>
        ) : (
          <button
            type="button"
            className="history-toggle history-panel-trigger"
            aria-expanded="false"
            onClick={() => setShowStepHistory(true)}
          >
            日別履歴を見る（{sortedStepRecords.length}日分）
          </button>
        )
      )}
    </main>
  )
}
