import type { StepData } from '../types/health';

export const calculateCalories = (steps: number): number => {
  return Math.round(steps * 0.04);
};

const STORAGE_KEY = 'diet_app_step_data';

export function getLocalDateKey(): string {
  const today = new Date()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${today.getFullYear()}-${month}-${day}`
}

function isStepData(value: unknown): value is StepData {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const data = value as Partial<StepData>
  return (
    typeof data.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(data.date) &&
    typeof data.steps === 'number' &&
    Number.isSafeInteger(data.steps) &&
    data.steps >= 0 &&
    (data.source === 'device' || data.source === 'manual')
  )
}

export const getTodaySteps = async (): Promise<StepData | null> => {
  const saved = window.localStorage.getItem(STORAGE_KEY)
  if (saved !== null) {
    let parsedData: unknown
    try {
      parsedData = JSON.parse(saved)
    } catch (error) {
      throw new Error('保存された歩数データを読み込めません。', { cause: error })
    }

    if (!isStepData(parsedData)) {
      throw new Error('保存された歩数データの形式が正しくありません。')
    }

    return parsedData.date === getLocalDateKey() ? parsedData : null
  }

  return null
}

export const updateStepsManually = (newSteps: number): StepData => {
  if (!Number.isSafeInteger(newSteps) || newSteps < 0 || newSteps > 1_000_000) {
    throw new RangeError('歩数は0〜1,000,000の整数で指定してください。')
  }

  const updatedData: StepData = {
    date: getLocalDateKey(),
    steps: newSteps,
    source: 'manual',
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedData))
  return updatedData
}
export function clearLegacyTodaySteps(): void {
  window.localStorage.removeItem(STORAGE_KEY)
}

