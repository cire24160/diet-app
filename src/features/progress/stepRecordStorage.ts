import { aggregateStepRecords, isValidDateKey } from './stepRecords.ts'
import type { DailyStepRecord, StepRecordSummary } from './types.ts'

const STORAGE_KEY = 'diet-app.step-records.v1'

function isDailyStepRecord(value: unknown): value is DailyStepRecord {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Partial<DailyStepRecord>
  return (
    isValidDateKey(record.date) &&
    typeof record.steps === 'number' &&
    Number.isSafeInteger(record.steps) &&
    record.steps >= 0 &&
    record.steps <= 1_000_000
  )
}

/** Reads the previous browser-only data for one-time migration to Firestore. */
export function loadStepRecords(): DailyStepRecord[] {
  return loadStepRecordSummary().dailyRecords
}

export function loadStepRecordSummary(): StepRecordSummary {
  const storedRecords = window.localStorage.getItem(STORAGE_KEY)
  if (storedRecords === null) return aggregateStepRecords([])

  let parsedRecords: unknown
  try {
    parsedRecords = JSON.parse(storedRecords)
  } catch (error) {
    throw new Error('歩数記録を読み込めません。データ形式を確認してください。', {
      cause: error,
    })
  }

  if (!Array.isArray(parsedRecords)) {
    throw new Error('歩数記録の形式が正しくありません。データを確認してください。')
  }

  return aggregateStepRecords(parsedRecords)
}

export function saveStepRecords(records: readonly DailyStepRecord[]): DailyStepRecord[] {
  if (!records.every(isDailyStepRecord)) throw new Error('歩数記録の形式が正しくありません。')

  const normalizedRecords = aggregateStepRecords(records).dailyRecords
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizedRecords))
  return normalizedRecords
}

export function upsertStepRecord(record: DailyStepRecord): StepRecordSummary {
  const savedSummary = loadStepRecordSummary()
  const records = savedSummary.dailyRecords.filter(({ date }) => date !== record.date)
  const savedRecords = saveStepRecords([...records, record])
  return {
    ...aggregateStepRecords(savedRecords),
    ignoredRecordCount: savedSummary.ignoredRecordCount,
    duplicateDateCount: savedSummary.duplicateDateCount,
  }
}

export function clearLegacyStepRecords(): void {
  window.localStorage.removeItem(STORAGE_KEY)
}
