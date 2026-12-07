import { DEFAULT_DAILY_STEP_GOAL, MAX_EVOLUTION_STAGE } from './evolutionConfig.ts'
import { isValidDateKey } from './stepRecords.ts'
import type { EvolutionRoute, ProgressData, WeightRecord } from './types.ts'
const STORAGE_KEY = 'diet-app.progress.v1'
export function createDefaultProgressData(): ProgressData {
  return { dailyStepGoal: DEFAULT_DAILY_STEP_GOAL, targetWeightKg: null, weightRecords: [], evolutionStage: 1, evolutionRoute: null }
}
function isEvolutionRoute(value: unknown): value is EvolutionRoute { return value === 'distance' || value === 'consistency' }
function isWeightRecord(value: unknown): value is WeightRecord {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Partial<WeightRecord>
  return isValidDateKey(record.date) && typeof record.weightKg === 'number' && Number.isFinite(record.weightKg) && record.weightKg >= 1 && record.weightKg <= 500
}
function isProgressData(value: unknown): value is ProgressData {
  if (typeof value !== 'object' || value === null) return false
  const data = value as Partial<ProgressData>
  const legacy = data.evolutionStage === undefined && data.evolutionRoute === undefined
  const valid = (data.evolutionStage === null && data.evolutionRoute === null) || (typeof data.evolutionStage === 'number' && Number.isSafeInteger(data.evolutionStage) && data.evolutionStage >= 1 && data.evolutionStage <= MAX_EVOLUTION_STAGE && (data.evolutionRoute === null || isEvolutionRoute(data.evolutionRoute)))
  return typeof data.dailyStepGoal === 'number' && Number.isSafeInteger(data.dailyStepGoal) && data.dailyStepGoal >= 1 && data.dailyStepGoal <= 1_000_000 && (data.targetWeightKg === null || (typeof data.targetWeightKg === 'number' && Number.isFinite(data.targetWeightKg) && data.targetWeightKg >= 1 && data.targetWeightKg <= 500)) && Array.isArray(data.weightRecords) && data.weightRecords.every(isWeightRecord) && (legacy || valid)
}
export function loadProgressData(): ProgressData {
  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (stored === null) return createDefaultProgressData()
  let parsed: unknown
  try { parsed = JSON.parse(stored) } catch (error) { throw new Error('保存データを読み込めません。データ形式を確認してください。', { cause: error }) }
  if (!isProgressData(parsed)) throw new Error('保存データの形式が正しくありません。データを確認してください。')
  return { ...parsed, evolutionStage: parsed.evolutionStage ?? null, evolutionRoute: parsed.evolutionRoute ?? null }
}
export function saveProgressData(data: ProgressData): void { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data)) }
