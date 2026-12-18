import { summarizeWeek } from './weeklySummary.ts'
import type { DailyStepRecord, WeightRecord } from './types.ts'

/**
 * 今日と今週のミッション。
 * どれも歩数と体重の記録から計算するだけで、ミッション用のデータは保存しない。
 */
export interface Mission {
  key: string
  kind: 'steps' | 'weight' | 'goal' | 'total'
  title: string
  detail: string
  current: number
  required: number
  unit: string
  complete: boolean
  /** カードのボタンから開く記録。ボタンを出さないときは null */
  action: { tab: 'steps' | 'weight'; label: string } | null
}

/** 今週のミッションに必要な数 */
export const WEEKLY_MISSION_TARGETS = {
  recordDays: 5,
  goalDays: 3,
  /** 今週の合計歩数 = 1日の目標 × この日数 */
  totalStepGoalDays: 5,
  weightDays: 2,
} as const

export type WeekDayState = 'achieved' | 'recorded' | 'empty' | 'future'

export interface WeekDay {
  date: string
  weekday: string
  steps: number
  state: WeekDayState
  isToday: boolean
}

export interface MissionInput {
  stepRecords: readonly DailyStepRecord[]
  weightRecords: readonly WeightRecord[]
  goal: number
  today: string
}

const format = (value: number) => value.toLocaleString('ja-JP')

export function getDailyMissions({ stepRecords, weightRecords, goal, today }: MissionInput): Mission[] {
  const stepRecord = stepRecords.find(({ date }) => date === today)
  const steps = stepRecord?.steps ?? 0
  const hasSteps = stepRecord !== undefined
  const hasWeight = weightRecords.some(({ date }) => date === today)
  const reachedGoal = steps >= goal

  return [
    {
      key: 'record',
      kind: 'steps',
      title: '今日の歩数を記録する',
      detail: hasSteps ? '記録できました！' : '歩いた数を入力しよう',
      current: hasSteps ? 1 : 0,
      required: 1,
      unit: '回',
      complete: hasSteps,
      action: hasSteps ? null : { tab: 'steps', label: '記録する' },
    },
    {
      key: 'weight',
      kind: 'weight',
      title: '今日の体重を記録する',
      detail: hasWeight ? '記録できました！' : '最終形態への進化に使われるよ',
      current: hasWeight ? 1 : 0,
      required: 1,
      unit: '回',
      complete: hasWeight,
      action: hasWeight ? null : { tab: 'weight', label: '記録する' },
    },
    {
      key: 'goal',
      kind: 'goal',
      title: `今日${format(goal)}歩あるく`,
      detail: reachedGoal ? '目標達成！' : `あと${format(goal - steps)}歩`,
      current: Math.min(steps, goal),
      required: goal,
      unit: '歩',
      complete: reachedGoal,
      // まだ記録がない日は、上の「歩数を記録する」と同じボタンになるので出さない
      action: hasSteps && !reachedGoal ? { tab: 'steps', label: '歩数を更新' } : null,
    },
  ]
}

export function getWeekDays({ stepRecords, goal, today }: Omit<MissionInput, 'weightRecords'>): WeekDay[] {
  const recordedDates = new Set(stepRecords.map(({ date }) => date))
  return summarizeWeek(stepRecords, goal, today).days.map(({ date, weekday, steps, achieved }) => ({
    date,
    weekday,
    steps,
    isToday: date === today,
    state: date > today
      ? 'future'
      : achieved
        ? 'achieved'
        : recordedDates.has(date) ? 'recorded' : 'empty',
  }))
}

export function getWeeklyMissions(input: MissionInput): Mission[] {
  const days = getWeekDays(input).filter(({ state }) => state !== 'future')
  const weekStart = days[0].date
  const targets = WEEKLY_MISSION_TARGETS

  const build = (
    key: string,
    kind: Mission['kind'],
    title: string,
    current: number,
    required: number,
    unit: string,
  ): Mission => {
    const complete = current >= required
    return {
      key,
      kind,
      title,
      detail: complete ? '達成！' : `あと${format(required - current)}${unit}`,
      current: Math.min(current, required),
      required,
      unit,
      complete,
      action: null,
    }
  }

  const totalTarget = input.goal * targets.totalStepGoalDays
  return [
    build('week-record', 'steps', `歩数を${targets.recordDays}日記録する`,
      days.filter(({ state }) => state !== 'empty').length, targets.recordDays, '日'),
    build('week-goal', 'goal', `1日の目標を${targets.goalDays}日達成する`,
      days.filter(({ state }) => state === 'achieved').length, targets.goalDays, '日'),
    build('week-total', 'total', `今週あわせて${format(totalTarget)}歩あるく`,
      days.reduce((total, { steps }) => total + steps, 0), totalTarget, '歩'),
    build('week-weight', 'weight', `体重を${targets.weightDays}日記録する`,
      new Set(input.weightRecords
        .map(({ date }) => date)
        .filter((date) => date >= weekStart && date <= input.today)).size,
      targets.weightDays, '日'),
  ]
}

export type CelebrationKind = 'goal' | 'all'

/** 記録の前と後をくらべて、今日はじめて達成したときだけお祝いする */
export function getCelebration(before: MissionInput, after: MissionInput): CelebrationKind | null {
  const was = getDailyMissions(before)
  const now = getDailyMissions(after)
  if (now.every(({ complete }) => complete) && !was.every(({ complete }) => complete)) return 'all'
  const isGoalDone = (missions: Mission[]) => missions.some(({ kind, complete }) => kind === 'goal' && complete)
  return isGoalDone(now) && !isGoalDone(was) ? 'goal' : null
}
