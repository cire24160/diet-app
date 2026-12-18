import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { StepTracker } from '../../components/StepTracker.tsx'
import { determineEvolution, getEvolutionStageLabel, getEvolutionStatus, getNextEvolutionPercent } from './evolution.ts'
import {
  CHARACTER_NAME_MAX_LENGTH,
  DEFAULT_GAME_SETTINGS,
  createDefaultProgressData,
  isGameSettings,
} from './progressStorage.ts'
import { loadUserData, saveUserProgressData, upsertUserStepRecord } from './cloudDataStorage.ts'
import { getLocalDateKey, isValidDateKey } from './stepRecords.ts'
import type {
  AppPage,
  EvolutionCriterion,
  GameSettings,
  ProgressData,
  StepRecordSummary,
  TimeOfDaySetting,
} from './types.ts'
import type { StepData } from '../../types/health.ts'
import { summarizeWeek } from './weeklySummary.ts'
import { calculateRecordStreakDays } from './streak.ts'
import './StepHistory.css'
import './scene.css'
import './home.css'
import { Buddy } from './Buddy.tsx'
import { Icon } from '../../components/Icon.tsx'
import type { IconName } from '../../components/Icon.tsx'
import { PROFILE_ICONS, createProfilePhoto } from './profileIcon.ts'
import { PROFILE_ICON_IMAGES } from './profileIconImages.ts'
import type { ProfileIconId } from './profileIcon.ts'
import { summarizeTrend } from './trendSummary.ts'
import type { TrendPeriod, TrendPoint } from './trendSummary.ts'

type CharacterReaction = 'happy' | 'jump'

const PAGE_CONTENT: Record<AppPage, { eyebrow: string; title: string; description: string }> = {
  home: {
    eyebrow: '',
    title: '今日の冒険',
    description: '',
  },
  missions: {
    eyebrow: "TODAY'S MISSIONS",
    title: 'ミッション',
    description: '今日やることと、これまでの成長をまとめて確認できます。',
  },
  records: {
    eyebrow: 'これまでの記録',
    title: '記録',
    description: '歩数と体重の変化を振り返りましょう。',
  },
  settings: {
    eyebrow: '目標の設定',
    title: '目標設定',
    description: '自分のペースに合わせて目標を設定しましょう。',
  },
}

/** 各画面の看板に出すアイコン */
const PAGE_SIGN_ICON: Record<AppPage, IconName> = {
  home: 'sprout',
  missions: 'flag',
  records: 'chart',
  settings: 'gear',
}

/** ミッション・記録・設定の後ろに敷く、空と草原の絵（絵の指定は src/theme.css） */
function SceneBackdrop() {
  return <div className="scene-backdrop" aria-hidden="true" />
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

const NOT_LOADED_MESSAGE = '記録を読み込めていないため、保存できません。もう一度読み込んでください。'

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
  return `Firebaseから記録を読み込めません。Firestore Database、ルール、プロジェクト設定を確認してください。${code ? `（${code}）` : ''}`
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

export function StepHistory({
  page,
  userId,
  onProfileChange,
}: {
  page: AppPage
  userId: string | null
  /** メニューのアイコン（写真があれば写真）が変わったときに知らせる */
  onProfileChange?: (profile: { icon: ProfileIconId; photo: string | null }) => void
}) {
  const characterFrameRef = useRef<HTMLIFrameElement | null>(null)
  const progressSaveInFlight = useRef(false)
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
  const [photoProcessing, setPhotoProcessing] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [gameSettingsDraft, setGameSettingsDraft] = useState<GameSettings>(
    () => ({ ...DEFAULT_GAME_SETTINGS }),
  )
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
  const [hasUnclaimedLegacyData, setHasUnclaimedLegacyData] = useState(false)
  const [isImportingLegacyData, setIsImportingLegacyData] = useState(false)
  const [dataLoading, setDataLoading] = useState(() => Boolean(userId))
  /** 読み込めなかった理由。null でない間は、初期値でクラウドを上書きしないよう保存させない */
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const canSave = userId !== null && !dataLoading && loadError === null
  const [recordSheet, setRecordSheet] = useState<'steps' | 'weight' | null>(null)
  const [sheetWeightInput, setSheetWeightInput] = useState('')
  const [evolutionStarting, setEvolutionStarting] = useState(false)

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
        setHasUnclaimedLegacyData(loaded.hasUnclaimedLegacyData)
        setStepGoalInput(String(data.dailyStepGoal))
        setWeightGoalInput(data.targetWeightKg === null ? '' : String(data.targetWeightKg))
        setGameSettingsDraft(data.gameSettings)
        setStorageError('')
        setLoadError(null)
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
          setLoadError(getDataLoadErrorMessage(error))
        }
      } finally {
        if (!cancelled) setDataLoading(false)
      }
    }

    void loadData()
    return () => { cancelled = true }
  }, [userId, loadAttempt])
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
  const nextEvolutionPercent = getNextEvolutionPercent(evolution)
  const nextEvolutionRoute = evolution.nextRoute
  const nextEvolutionStage = evolution.nextStage
  const gameSettings = progressData.gameSettings
  const { profileIcon, profilePhoto } = gameSettings
  useEffect(() => {
    onProfileChange?.({ icon: profileIcon, photo: profilePhoto })
  }, [onProfileChange, profileIcon, profilePhoto])
  // 称号の「やせっち」を、設定したキャラクターの名前に置き換える
  const withCharacterName = (label: string) =>
    label.replaceAll('やせっち', gameSettings.characterName)
  const currentStageLabel = withCharacterName(getEvolutionStageLabel(
    currentStage,
    progressData.evolutionRoute,
    evolution.eligibility.masterAchieved,
  ))
  const eligibleCriterionLabel = evolution.achievedCriterionLabel
  const nextEvolutionLabel = evolution.nextStageLabel === null
    ? null
    : withCharacterName(evolution.nextStageLabel)
  const weightGoal = evolution.eligibility.weightGoal
  // 体重の条件が使えないときだけ出す、短い案内
  const weightGoalHint = weightGoal.status === 'no-target'
    ? '目標体重を設定すると挑戦できます'
    : weightGoal.status === 'no-record'
      ? '体重を記録すると挑戦できます'
      : weightGoal.status === 'target-not-below-start'
        ? `目標体重を${weightGoal.startWeightKg?.toLocaleString('ja-JP')}kgより低くすると挑戦できます`
        : null
  const formattedGoal = goal.toLocaleString('ja-JP')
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
  const recordStreakDays = calculateRecordStreakDays(stepRecords, todayDate)
  const weeklyRecordedDays = recordSummary.dailyRecords.filter(
    ({ date }) => date >= weeklySummary.weekStart && date <= todayDate,
  ).length
  const recordStreakCaption = hasStepRecordToday
    ? '今日も記録できています'
    : recordStreakDays > 0
      ? `今日の記録で${recordStreakDays + 1}日目`
      : '今日から始められます'
  const stepProgress = Math.min((todaySteps / goal) * 100, 100)
  const todayWeight = progressData.weightRecords.find((record) => record.date === todayDate)?.weightKg
  const hasWeightRecordToday = todayWeight !== undefined
  const characterMessage = evolution.canEvolve
    ? `進化の準備ができたよ！「${nextEvolutionLabel}」になれるみたい。`
    : !hasStepRecordToday && !hasWeightRecordToday
      ? '今日の歩数と体重を記録して、一緒に冒険しよう！'
      : todaySteps >= goal && !hasWeightRecordToday
        ? '目標達成！体重も記録しておこうね。'
        : todaySteps >= goal
          ? '目標達成！今日はたくさん歩けたね。'
          : !hasWeightRecordToday
            ? '体重も記録しておこう！目標体重に近づくと進化できるよ。'
            : todaySteps > 0
              ? `今日も記録ありがとう。目標まであと${(goal - todaySteps).toLocaleString('ja-JP')}歩。自分のペースでいこう！`
              : '今日は記録できたね。休む日も大切。自分のペースでいこう！'
  const homeMissions = [
    {
      key: 'record',
      title: '今日の歩数を記録する',
      detail: hasStepRecordToday ? '今日の記録は保存済み' : 'ホームの「記録する」から入力しよう',
      progress: hasStepRecordToday ? 100 : 0,
      status: hasStepRecordToday ? '達成' : '未記録',
      complete: hasStepRecordToday,
      href: '#/home',
    },
    {
      key: 'weight',
      title: '今日の体重を記録する',
      detail: hasWeightRecordToday ? '今日の記録は保存済み' : '体重は最終形態への進化に使われます',
      progress: hasWeightRecordToday ? 100 : 0,
      status: hasWeightRecordToday ? '達成' : '未記録',
      complete: hasWeightRecordToday,
      href: '#/home',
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
      href: '#/home',
    },
  ]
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
    if (!canSave) throw new Error(NOT_LOADED_MESSAGE)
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
  }, [canSave, goal, sendCharacterReaction, userId])

  const persistProgressData = useCallback(async (nextData: ProgressData, message: string): Promise<boolean> => {
    if (!userId) {
      setStorageError('プレビュー画面ではFirebase保存を利用できません。')
      setStatusMessage('')
      return false
    }
    if (!canSave) {
      setStorageError(NOT_LOADED_MESSAGE)
      setStatusMessage('')
      return false
    }
    if (progressSaveInFlight.current) {
      setStorageError('前の保存が完了してから、もう一度お試しください。')
      setStatusMessage('')
      return false
    }
    progressSaveInFlight.current = true
    setStorageError('')
    setStatusMessage('Firebaseに保存中…')
    try {
      await saveUserProgressData(userId, nextData)
      setProgressData(nextData)
      setStorageError('')
      setStatusMessage(message)
      return true
    } catch (error: unknown) {
      console.error('データをFirebaseに保存できませんでした。', error)
      setStorageError('Firebaseに保存できませんでした。通信状態とFirestoreルールを確認してください。')
      setStatusMessage('')
      return false
    } finally {
      progressSaveInFlight.current = false
    }
  }, [canSave, userId])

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

      void persistProgressData(
        {
          ...progressData,
          evolutionStage: nextEvolutionStage,
          evolutionRoute: nextEvolutionRoute,
        },
        `${eligibleCriterionLabel}の条件を達成して「${nextEvolutionLabel}」に進化しました！`,
      )
      return true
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
      setEvolutionStarting(false)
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

  function openRecordSheet(tab: 'steps' | 'weight') {
    const latest = [...progressData.weightRecords]
      .sort((left, right) => right.date.localeCompare(left.date))[0]
    setSheetWeightInput(todayWeight !== undefined
      ? String(todayWeight)
      : latest ? String(latest.weightKg) : '')
    setRecordSheet(tab)
  }

  async function handleSaveTodayWeight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const weightKg = Number(sheetWeightInput)
    if (!Number.isFinite(weightKg) || weightKg < 1 || weightKg > 500) {
      setStorageError('体重は1〜500 kgの範囲で入力してください。')
      setStatusMessage('')
      return
    }

    const previous = [...progressData.weightRecords]
      .filter((record) => record.date !== todayDate)
      .sort((left, right) => right.date.localeCompare(left.date))[0]
    const weightRecords = [
      ...progressData.weightRecords.filter((record) => record.date !== todayDate),
      { date: todayDate, weightKg },
    ].sort((left, right) => left.date.localeCompare(right.date))

    const message = todayWeight === undefined
      ? `今日の体重を記録しました（${weightKg.toLocaleString('ja-JP')} kg）。`
      : `今日の体重を直しました（${todayWeight.toLocaleString('ja-JP')} → ${weightKg.toLocaleString('ja-JP')} kg）。`
    if (await persistProgressData({ ...progressData, weightRecords }, message)) {
      // 前回より軽くなっていたら大喜び
      sendCharacterReaction(previous && weightKg < previous.weightKg ? 'jump' : 'happy')
      setRecordSheet(null)
    }
  }

  function handleStartEvolution() {
    const frame = characterFrameRef.current
    if (!canEvolve || !frame?.contentWindow) return
    setEvolutionStarting(true)
    frame.contentWindow.postMessage({ type: 'yasetchi:start-evolution' }, window.location.origin)
    // 進化の演出は約5秒。返事が来なかったときはボタンを戻す
    window.setTimeout(() => setEvolutionStarting(false), 9_000)
  }

  async function handleProfilePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    // 同じファイルを選び直しても反応するように空にしておく
    input.value = ''
    if (!file) return
    setPhotoProcessing(true)
    setPhotoError('')
    try {
      const profilePhoto = await createProfilePhoto(file)
      setGameSettingsDraft((draft) => ({ ...draft, profilePhoto }))
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : '画像を読み込めませんでした。')
    } finally {
      setPhotoProcessing(false)
    }
  }

  async function handleSaveGameSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const settings = { ...gameSettingsDraft, characterName: gameSettingsDraft.characterName.trim() }
    if (!isGameSettings(settings)) {
      setStorageError(`キャラクターの名前は1〜${CHARACTER_NAME_MAX_LENGTH}文字で入力してください。`)
      setStatusMessage('')
      return
    }
    setGameSettingsDraft(settings)
    await persistProgressData({ ...progressData, gameSettings: settings }, 'ゲーム設定を保存しました。')
  }

  async function handleSaveGoals(event: FormEvent<HTMLFormElement>) {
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

    await persistProgressData(
      { ...progressData, dailyStepGoal, targetWeightKg },
      '目標を保存しました。',
    )
  }

  async function handleAddWeightRecord(event: FormEvent<HTMLFormElement>) {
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

    if (await persistProgressData(
      { ...progressData, weightRecords },
      replacesExistingRecord ? '同じ日付の体重記録を更新しました。' : '体重を記録しました。',
    )) {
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

    if (!canSave) {
      setStorageError(NOT_LOADED_MESSAGE)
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

  async function handleDeleteWeightRecord(date: string) {
    const weightRecords = progressData.weightRecords.filter((record) => record.date !== date)
    await persistProgressData({ ...progressData, weightRecords }, '体重記録を削除しました。')
  }

  async function handleImportLegacyData() {
    if (!userId || isImportingLegacyData) return
    setIsImportingLegacyData(true)
    setStorageError('')
    setStatusMessage('このブラウザーの記録をFirebaseへ移行中…')
    try {
      const loaded = await waitForFirestore(loadUserData(userId, true))
      let data = loaded.progressData
      if (data.evolutionStage === null) {
        const previousEvolution = determineEvolution(loaded.stepRecordSummary.dailyRecords, data.dailyStepGoal)
        data = {
          ...data,
          evolutionStage: previousEvolution.stage,
          evolutionRoute: previousEvolution.stage > 1 ? previousEvolution.route : null,
        }
        await waitForFirestore(saveUserProgressData(userId, data))
      }
      setProgressData(data)
      setStepRecordSummary(loaded.stepRecordSummary)
      setStepGoalInput(String(data.dailyStepGoal))
      setWeightGoalInput(data.targetWeightKg === null ? '' : String(data.targetWeightKg))
      setGameSettingsDraft(data.gameSettings)
      setHasUnclaimedLegacyData(false)
      setStorageError('')
      setStatusMessage('記録をFirebaseへ移行しました。')
    } catch (error) {
      console.error('以前の記録を移行できませんでした。', error)
      setStorageError('記録を移行できませんでした。通信状態を確認して、もう一度お試しください。')
      setStatusMessage('')
    } finally {
      setIsImportingLegacyData(false)
    }
  }

  if (dataLoading) {
    return <main className="progress-page">記録を読み込んでいます…</main>
  }

  // 読み込めていないのに画面を出すと、初期値のまま保存して記録を消してしまうため、ここで止める
  if (loadError !== null) {
    return (
      <main className="progress-page load-error-page">
        <SceneBackdrop />
        <section className="panel load-error-panel" role="alert">
          <h1>記録を読み込めませんでした</h1>
          <p>上書きを防ぐため、読み込めるまで入力を止めています。</p>
          <p className="load-error-detail">{loadError}</p>
          <button
            className="primary-button"
            type="button"
            onClick={() => {
              setDataLoading(true)
              setLoadAttempt((attempt) => attempt + 1)
            }}
          >
            もう一度読み込む
          </button>
        </section>
      </main>
    )
  }

  return (
    <main className={`progress-page ${page}-page`}>
      {page !== 'home' && <SceneBackdrop />}
      <header className="progress-header">
        <div>
          <h1 className={`page-sign page-sign-${page}`}>
            <Icon name={PAGE_SIGN_ICON[page]} size={30} className="page-sign-icon" />
            {PAGE_CONTENT[page].title}
          </h1>
          {PAGE_CONTENT[page].description && (
            <p className="header-description">{PAGE_CONTENT[page].description}</p>
          )}
        </div>
      </header>

      {page === 'settings' && (
        <div className="card-perch">
          <Buddy expression="sleepy" width={108} />
        </div>
      )}
      {page === 'settings' && (
        <form className="panel goal-panel" onSubmit={handleSaveGoals}>
          <div className="panel-heading">
            <div>
              <h2><span className="panel-icon" aria-hidden="true"><Icon name="target" size={22} /></span>目標</h2>
            </div>
          </div>
          <div className="goal-fields">
            <label className="goal-field">
              <span className="setting-label"><span className="setting-icon" aria-hidden="true"><Icon name="shoe" size={20} /></span>1日の歩数目標</span>
              <span className="input-with-unit">
                <input
                  type="number"
                  min="1"
                  max="1000000"
                  step="1"
                  value={stepGoalInput}
                  onChange={(event) => setStepGoalInput(event.currentTarget.value)}
                  required
                />
                <span>歩</span>
              </span>
            </label>
            <label className="goal-field">
              <span className="setting-label"><span className="setting-icon" aria-hidden="true"><Icon name="scale" size={20} /></span>目標体重</span>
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
            目標体重は、最終形態への進化の条件になります。
          </p>
        </form>
      )}

      {page === 'settings' && (
        <form className="panel goal-panel game-settings-panel" onSubmit={handleSaveGameSettings}>
          <div className="panel-heading">
            <div>
              <h2><span className="panel-icon" aria-hidden="true"><Icon name="gamepad" size={22} /></span>ゲーム設定</h2>
            </div>
          </div>
          <div className="game-settings-fields">
            <label className="goal-field">
              <span className="setting-label"><span className="setting-icon" aria-hidden="true"><Icon name="tag" size={20} /></span>キャラクターの名前</span>
              <input
                type="text"
                maxLength={CHARACTER_NAME_MAX_LENGTH}
                value={gameSettingsDraft.characterName}
                onChange={(event) => {
                  const characterName = event.currentTarget.value
                  setGameSettingsDraft((draft) => ({ ...draft, characterName }))
                }}
                required
              />
            </label>
            <label className="goal-field">
              <span className="setting-label"><span className="setting-icon" aria-hidden="true"><Icon name="sunCloud" size={20} /></span>草原の時間帯</span>
              <select
                value={gameSettingsDraft.timeOfDay}
                onChange={(event) => {
                  const timeOfDay = event.currentTarget.value as TimeOfDaySetting
                  setGameSettingsDraft((draft) => ({ ...draft, timeOfDay }))
                }}
              >
                <option value="auto">今の時刻に合わせる</option>
                <option value="morning">朝</option>
                <option value="day">昼</option>
                <option value="evening">夕方</option>
                <option value="night">夜</option>
              </select>
            </label>
            <fieldset className="profile-icon-field">
              <legend className="setting-label"><span className="setting-icon" aria-hidden="true"><Icon name="smile" size={20} /></span>メニューのアイコン</legend>
              <div className="profile-icon-options">
                {PROFILE_ICONS.map((icon) => (
                  <button
                    type="button"
                    key={icon.id}
                    className={
                      gameSettingsDraft.profilePhoto === null && gameSettingsDraft.profileIcon === icon.id
                        ? 'profile-icon-option is-selected'
                        : 'profile-icon-option'
                    }
                    aria-pressed={gameSettingsDraft.profilePhoto === null && gameSettingsDraft.profileIcon === icon.id}
                    aria-label={icon.label}
                    title={icon.label}
                    onClick={() => setGameSettingsDraft((draft) => ({
                      ...draft,
                      profileIcon: icon.id,
                      profilePhoto: null,
                    }))}
                  >
                    <img src={PROFILE_ICON_IMAGES[icon.id]} alt="" />
                  </button>
                ))}
              </div>
              <div className="profile-photo-row">
                {gameSettingsDraft.profilePhoto !== null && (
                  <img className="profile-photo-preview" src={gameSettingsDraft.profilePhoto} alt="選んだ写真" />
                )}
                <label className="profile-photo-button">
                  <Icon name="camera" size={18} />
                  {photoProcessing ? '読み込み中…' : gameSettingsDraft.profilePhoto ? '写真を変える' : '自分の写真を使う'}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={photoProcessing}
                    onChange={(event) => void handleProfilePhotoChange(event)}
                  />
                </label>
                {gameSettingsDraft.profilePhoto !== null && (
                  <button
                    type="button"
                    className="profile-photo-remove"
                    onClick={() => setGameSettingsDraft((draft) => ({ ...draft, profilePhoto: null }))}
                  >
                    写真をやめる
                  </button>
                )}
              </div>
              <small className="profile-photo-note">
                写真は真ん中を小さく切り抜いて、自分だけが見られる場所に保存します。
              </small>
              {photoError && <small className="profile-photo-error" role="alert">{photoError}</small>}
            </fieldset>
            <label className="game-settings-toggle">
              <input
                type="checkbox"
                checked={gameSettingsDraft.showSpeech}
                onChange={(event) => {
                  const showSpeech = event.currentTarget.checked
                  setGameSettingsDraft((draft) => ({ ...draft, showSpeech }))
                }}
              />
              <span className="setting-label"><span className="setting-icon" aria-hidden="true"><Icon name="speech" size={20} /></span>ホームでセリフを表示する</span>
            </label>
            <label className="game-settings-toggle">
              <input
                type="checkbox"
                checked={gameSettingsDraft.calmMotion}
                onChange={(event) => {
                  const calmMotion = event.currentTarget.checked
                  setGameSettingsDraft((draft) => ({ ...draft, calmMotion }))
                }}
              />
              <span className="setting-label"><span className="setting-icon" aria-hidden="true"><Icon name="moon" size={20} /></span>動きを控えめにする（歩き回らない）</span>
            </label>
            <button className="primary-button" type="submit">ゲーム設定を保存</button>
          </div>
        </form>
      )}

      {hasUnclaimedLegacyData && (
        <section className="legacy-import-notice" aria-labelledby="legacy-import-title">
          <div>
            <h2 id="legacy-import-title">このブラウザーに以前の記録があります</h2>
            <p>以前のアカウントの記録か確認できないため、自動では取り込みません。自分の記録であることを確認してから移行してください。</p>
          </div>
          <button type="button" onClick={() => void handleImportLegacyData()} disabled={isImportingLegacyData}>
            {isImportingLegacyData ? '移行中…' : '自分の記録として移行する'}
          </button>
        </section>
      )}
      {storageError && <p className="feedback-message error-message" role="alert">{storageError}</p>}
      {statusMessage && <p className="feedback-message" role="status">{statusMessage}</p>}
      {page === 'records' && (
        <p className="data-note records-note">
          歩数は手入力です。記録はアカウントに保存されるので、ほかの端末からも見られます。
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
          <div className="card-perch">
          <Buddy expression="curious" holding="clover" width={108} />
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
        <div className="home-field">
          <iframe
            key={currentStage}
            className="home-field-frame"
            src={`/character/character.html?stage=${currentStage}&field=1&time=${gameSettings.timeOfDay}&calm=${gameSettings.calmMotion ? 1 : 0}`}
            title={`草原を歩く${currentStageLabel}`}
            ref={setCharacterFrameRef}
            onLoad={handleCharacterFrameLoad}
          />

          <div className="home-hud-top">
            <div className="home-hud-growth">
              <a className="home-hud-profile" href="#/missions">
                <img className="home-hud-avatar" src={profilePhoto ?? PROFILE_ICON_IMAGES[profileIcon]} alt="" />
                <span className="home-hud-evolution">
                  <span className="home-hud-evolution-label">
                    {nextEvolutionPercent === null
                      ? 'さいごの姿に到達！'
                      : canEvolve
                        ? '進化できるよ！'
                        : <>次の進化まで <b>{nextEvolutionPercent}%</b></>}
                  </span>
                  <span
                    className={nextEvolutionPercent === null || canEvolve ? 'home-hud-track is-ready' : 'home-hud-track'}
                    role="progressbar"
                    aria-label="次の進化までの進み具合"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={nextEvolutionPercent ?? 100}
                  >
                    <span style={{ width: `${nextEvolutionPercent ?? 100}%` }} />
                  </span>
                </span>
              </a>
              <a className="home-hud-sign" href="#/missions">
                <span>第{currentStage}段階</span>
                <strong>{currentStageLabel}</strong>
              </a>
            </div>

            <div className="home-hud-today">
              <p className="home-hud-row">
                <Icon name="shoe" size={22} />
                今日
                <span className="home-hud-row-value">
                  <strong>{todaySteps.toLocaleString('ja-JP')}</strong> <small>歩</small>
                </span>
              </p>
              <div className="home-hud-goal">
                <span
                  className="home-hud-track"
                  role="progressbar"
                  aria-label="今日の歩数目標"
                  aria-valuemin={0}
                  aria-valuemax={goal}
                  aria-valuenow={Math.min(todaySteps, goal)}
                >
                  <span style={{ width: `${stepProgress}%` }} />
                </span>
                <span className={todaySteps >= goal ? 'home-hud-goal-text is-done' : 'home-hud-goal-text'}>
                  {todaySteps >= goal
                    ? '目標達成！'
                    : `目標まで ${(goal - todaySteps).toLocaleString('ja-JP')}歩`}
                </span>
              </div>
              <hr className="home-hud-divider" />
              <p className="home-hud-row">
                <Icon name="scale" size={22} />
                体重
                <span className="home-hud-row-value">
                  {hasWeightRecordToday
                    ? <><strong>{todayWeight?.toLocaleString('ja-JP')}</strong> <small>kg</small></>
                    : <small>未記録</small>}
                </span>
              </p>
            </div>
          </div>

          <div className="home-message">
            {gameSettings.showSpeech && (
              <p className="home-bubble" role="status">
                <span className="home-bubble-name">{gameSettings.characterName}</span>
                {characterMessage}
              </p>
            )}
            {canEvolve && (
              <button
                type="button"
                className="home-evolve-badge"
                onClick={handleStartEvolution}
                disabled={evolutionStarting}
              >
                {evolutionStarting ? '進化中…' : `「${nextEvolutionLabel}」に進化させる`}
              </button>
            )}
          </div>

          <div className="home-hud-bottom" hidden={recordSheet !== null}>
            <button
              type="button"
              className="home-record-button"
              onClick={() => openRecordSheet(hasStepRecordToday && !hasWeightRecordToday ? 'weight' : 'steps')}
            >
              ＋ 記録する
            </button>
          </div>

          {recordSheet !== null && (
            <div className="home-sheet-backdrop" onClick={() => setRecordSheet(null)}>
              <div className="home-sheet-stack">
              <Buddy expression="smile" width={92} className="sheet-buddy" />
              <section
                className="home-sheet"
                role="dialog"
                aria-modal="true"
                aria-labelledby="home-sheet-title"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="home-sheet-heading">
                  <h2 id="home-sheet-title"><Icon name="sprout" size={22} />今日の記録</h2>
                  <button
                    type="button"
                    className="home-sheet-close"
                    aria-label="閉じる"
                    onClick={() => setRecordSheet(null)}
                  >
                    ×
                  </button>
                </div>
                <div className="home-sheet-tabs" role="tablist" aria-label="記録する項目">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={recordSheet === 'steps'}
                    className={recordSheet === 'steps' ? 'is-active' : ''}
                    onClick={() => setRecordSheet('steps')}
                  >
                    歩数{hasStepRecordToday && ' ✓'}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={recordSheet === 'weight'}
                    className={recordSheet === 'weight' ? 'is-active' : ''}
                    onClick={() => setRecordSheet('weight')}
                  >
                    体重{hasWeightRecordToday && ' ✓'}
                  </button>
                </div>
                {recordSheet === 'steps' ? (
                  <StepTracker
                    dailyGoal={goal}
                    todaySteps={todaySteps}
                    hasRecordToday={hasStepRecordToday}
                    onStepsChange={async (stepData, message) => {
                      await handleStepsChange(stepData)
                      setStatusMessage(message)
                      setRecordSheet(null)
                    }}
                  />
                ) : (
                  <form className="home-weight-form" onSubmit={handleSaveTodayWeight}>
                    <p className="record-current">
                      {todayWeight !== undefined ? (
                        <>
                          今日の記録 <strong>{todayWeight.toLocaleString('ja-JP')} kg</strong>
                          <span>体重は1日1回。測り直したら直せます</span>
                        </>
                      ) : (
                        <>まだ今日の体重は記録していません</>
                      )}
                    </p>
                    <label>
                      <span>{todayWeight !== undefined ? '今日の正しい体重' : '今日の体重'}</span>
                      <span className="input-with-unit">
                        <input
                          type="number"
                          min="1"
                          max="500"
                          step="0.1"
                          inputMode="decimal"
                          value={sheetWeightInput}
                          onChange={(event) => setSheetWeightInput(event.currentTarget.value)}
                          placeholder="例: 60.5"
                          required
                        />
                        <span>kg</span>
                      </span>
                    </label>
                    {todayWeight !== undefined && sheetWeightInput.trim() !== '' &&
                      Number(sheetWeightInput) !== todayWeight && (
                      <p className="record-preview">
                        {todayWeight.toLocaleString('ja-JP')} kg → <strong>{Number(sheetWeightInput).toLocaleString('ja-JP')} kg</strong>
                      </p>
                    )}
                    <button className="primary-button" type="submit">
                      {todayWeight !== undefined ? '直す' : '記録する'}
                    </button>
                    {progressData.targetWeightKg === null && (
                      <p className="home-weight-hint">
                        <a href="#/settings">設定</a>で目標体重を決めると、最終形態をめざせます。
                      </p>
                    )}
                  </form>
                )}
              </section>
              </div>
            </div>
          )}
        </div>
      )}

      {page === 'missions' && (
        <div className="missions-layout">
          <Buddy expression="happy" width={118} className="missions-buddy" />
        <section className="panel home-missions-panel" aria-labelledby="home-missions-title">
            <div className="panel-heading">
              <h2 id="home-missions-title">今日のミッション</h2>
            </div>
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

          <section className="panel evolution-panel" aria-labelledby="evolution-title">
            <div className="panel-heading">
              <h2 id="evolution-title">{currentStageLabel}</h2>
              <span className="history-count">第{currentStage}段階</span>
            </div>
            <section className="evolution-progress" aria-live="polite">
              <p className={evolution.canEvolve ? 'evolution-ready-message' : 'evolution-next-message'}>
                {evolution.canEvolve
                  ? `進化できるよ！${eligibleCriterionLabel}で「${nextEvolutionLabel}」へ`
                  : evolution.nextStage === null
                    ? 'すべての進化を達成しました。'
                    : evolution.nextStage === 2
                      ? '次の進化：どれか1つ達成で進化'
                      : '最終形態：目標体重に届けば進化'}
              </p>
              {evolution.canEvolve && (
                <a className="evolution-go-home" href="#/home">ホームで進化させる →</a>
              )}
              {evolution.requirements.length > 0 && (
                <ul className="evolution-requirements">
                  {evolution.requirements.map((requirement) => {
                    const unit = getRequirementUnit(requirement.criterion)
                    const isWeightCriterion =
                      requirement.criterion === 'weightProgress' || requirement.criterion === 'weightGoal'
                    const done = requirement.remaining === 0
                    const progress = requirement.required === 0
                      ? 100
                      : Math.min((requirement.current / requirement.required) * 100, 100)
                    const remainingKg = weightGoal.bestWeightKg !== null && weightGoal.targetWeightKg !== null
                      ? Math.max(0, weightGoal.bestWeightKg - weightGoal.targetWeightKg)
                      : null
                    const remainingText = done
                      ? '達成！'
                      : requirement.criterion === 'weightGoal' && weightGoal.status === 'ready' && remainingKg !== null
                        ? `あと ${Number(remainingKg.toFixed(1)).toLocaleString('ja-JP')} kg`
                        : `あと ${requirement.remaining.toLocaleString('ja-JP')} ${unit}`
                    const className = [
                      'evolution-requirement',
                      requirement.bonus ? 'is-bonus' : '',
                      done ? 'is-done' : '',
                    ].filter(Boolean).join(' ')

                    return (
                      <li className={className} key={requirement.key}>
                        <div className="evolution-requirement-heading">
                          <span>{requirement.criterionLabel}</span>
                          <strong>
                            {requirement.current.toLocaleString('ja-JP')} / {requirement.required.toLocaleString('ja-JP')} {unit}
                          </strong>
                        </div>
                        <div className="evolution-progress-track" aria-hidden="true">
                          <span style={{ width: `${progress}%` }} />
                        </div>
                        <div className="evolution-requirement-footer">
                          <small>{isWeightCriterion && weightGoalHint ? weightGoalHint : remainingText}</small>
                          <span className="evolution-reward-chip">
                            {requirement.bonus ? '★ ' : '→ '}{withCharacterName(requirement.stageLabel)}
                          </span>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
              {evolution.nextStage !== null && (
                <details className="evolution-help">
                  <summary>進化のしくみ</summary>
                  <ul>
                    <li>
                      <b>第2段階</b>：累計歩数・連続達成・目標体重までの道のりの、どれか1つで進化。達成した条件で称号が決まります。
                    </li>
                    <li>
                      <b>連続達成</b>：1日{formattedGoal}歩以上を続けた日数。今日の分は達成した時点で加わり、届かない日があると0日に戻ります。
                    </li>
                    <li>
                      <b>目標体重までの道のり</b>：最初に記録した体重から目標体重までの差のうち、減らせた割合。50%で進化できます。
                    </li>
                    <li>
                      <b>最終形態</b>：目標体重以下の記録が1回でもあれば進化。称号は第2段階のルートを引き継ぎます。
                    </li>
                    <li>
                      <b>★ {withCharacterName('真・やせっち')}</b>：最終形態のとき、累計20万歩と最長30日連続の両方を達成していると変身します。
                    </li>
                  </ul>
                </details>
              )}
            </section>
          </section>

          <section className="summary-grid missions-summary-grid" aria-label="これまでの記録">
            <article className="summary-card">
              <span className="card-label">累計歩数</span>
              <strong>{recordSummary.totalSteps.toLocaleString('ja-JP')}</strong>
            </article>
            <article className="summary-card">
              <span className="card-label">記録を続けた日</span>
              <strong>{recordStreakDays}<small> 日</small></strong>
              <span className="card-caption">{recordStreakCaption}</span>
            </article>
            <article className="summary-card">
              <span className="card-label">今週の記録</span>
              <strong>{weeklyRecordedDays}<small> 日</small></strong>
              <span className="card-caption">目標達成 {weeklySummary.achievedDays} 日</span>
            </article>
          </section>
        </div>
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
