import { DEFAULT_DAILY_STEP_GOAL, MAX_EVOLUTION_STAGE } from './evolutionConfig.ts'
import { DEFAULT_PROFILE_ICON, isProfileIconId, isProfilePhoto, migrateProfileIcon } from './profileIcon.ts'
import { isValidDateKey } from './stepRecords.ts'
import type {
  EvolutionRoute,
  GameSettings,
  ProgressData,
  TimeOfDaySetting,
  WeightRecord,
} from './types.ts'

const STORAGE_KEY = 'diet-app.progress.v1'

export const CHARACTER_NAME_MAX_LENGTH = 10

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  characterName: 'やせっち',
  timeOfDay: 'auto',
  showSpeech: true,
  calmMotion: false,
  profileIcon: DEFAULT_PROFILE_ICON,
  profilePhoto: null,
}

export function createDefaultProgressData(): ProgressData {
  return {
    dailyStepGoal: DEFAULT_DAILY_STEP_GOAL,
    targetWeightKg: null,
    weightRecords: [],
    evolutionStage: 1,
    evolutionRoute: null,
    gameSettings: { ...DEFAULT_GAME_SETTINGS },
  }
}

function isTimeOfDaySetting(value: unknown): value is TimeOfDaySetting {
  return value === 'auto' || value === 'morning' || value === 'day' ||
    value === 'evening' || value === 'night'
}

export function isGameSettings(value: unknown): value is GameSettings {
  if (typeof value !== 'object' || value === null) return false
  const settings = value as Partial<GameSettings>
  return (
    typeof settings.characterName === 'string' &&
    settings.characterName.trim().length >= 1 &&
    settings.characterName.length <= CHARACTER_NAME_MAX_LENGTH &&
    isTimeOfDaySetting(settings.timeOfDay) &&
    typeof settings.showSpeech === 'boolean' &&
    typeof settings.calmMotion === 'boolean' &&
    isProfileIconId(settings.profileIcon) &&
    (settings.profilePhoto === null || isProfilePhoto(settings.profilePhoto))
  )
}

/** 保存済みのゲーム設定。アイコンと写真は後から足したので、無くても受け付ける */
function isStoredGameSettings(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false
  const settings = value as Partial<GameSettings>
  return isGameSettings({
    ...settings,
    profileIcon: migrateProfileIcon(settings.profileIcon ?? DEFAULT_PROFILE_ICON),
    profilePhoto: settings.profilePhoto ?? null,
  })
}

function isEvolutionRoute(value: unknown): value is EvolutionRoute {
  return value === 'distance' || value === 'consistency' || value === 'weight'
}

function isWeightRecord(value: unknown): value is WeightRecord {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Partial<WeightRecord>
  return (
    isValidDateKey(record.date) &&
    typeof record.weightKg === 'number' &&
    Number.isFinite(record.weightKg) &&
    record.weightKg >= 1 &&
    record.weightKg <= 500
  )
}

function isProgressData(value: unknown): value is ProgressData {
  if (typeof value !== 'object' || value === null) return false
  const data = value as Partial<ProgressData>
  const hasLegacyEvolutionState =
    data.evolutionStage === undefined && data.evolutionRoute === undefined
  const hasValidEvolutionState =
    data.evolutionStage === null && data.evolutionRoute === null ||
    typeof data.evolutionStage === 'number' &&
      Number.isSafeInteger(data.evolutionStage) &&
      data.evolutionStage >= 1 &&
      data.evolutionStage <= MAX_EVOLUTION_STAGE &&
      (data.evolutionRoute === null || isEvolutionRoute(data.evolutionRoute))

  return (
    typeof data.dailyStepGoal === 'number' &&
    Number.isSafeInteger(data.dailyStepGoal) &&
    data.dailyStepGoal >= 1 &&
    data.dailyStepGoal <= 1_000_000 &&
    (data.targetWeightKg === null ||
      (typeof data.targetWeightKg === 'number' &&
        Number.isFinite(data.targetWeightKg) &&
        data.targetWeightKg >= 1 &&
        data.targetWeightKg <= 500)) &&
    Array.isArray(data.weightRecords) &&
    data.weightRecords.every(isWeightRecord) &&
    (hasLegacyEvolutionState || hasValidEvolutionState) &&
    // ゲーム設定は後から追加したので、無い古いデータも受け付ける
    (data.gameSettings === undefined || isStoredGameSettings(data.gameSettings))
  )
}

export function normalizeProgressData(value: unknown): ProgressData {
  if (!isProgressData(value)) {
    throw new Error('保存データの形式が正しくありません。データを確認してください。')
  }

  return {
    ...value,
    evolutionStage: value.evolutionStage ?? null,
    evolutionRoute: value.evolutionRoute ?? null,
    gameSettings: {
      ...DEFAULT_GAME_SETTINGS,
      ...value.gameSettings,
      profileIcon: migrateProfileIcon(value.gameSettings?.profileIcon ?? DEFAULT_PROFILE_ICON) as GameSettings['profileIcon'],
    },
  }
}

/** Reads the previous browser-only data for one-time migration to Firestore. */
export function loadProgressData(): ProgressData {
  const storedData = window.localStorage.getItem(STORAGE_KEY)
  if (storedData === null) return createDefaultProgressData()

  let parsedData: unknown
  try {
    parsedData = JSON.parse(storedData)
  } catch (error) {
    throw new Error('保存データを読み込めません。データ形式を確認してください。', {
      cause: error,
    })
  }

  return normalizeProgressData(parsedData)
}

export function saveProgressData(data: ProgressData): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function clearLegacyProgressData(): void {
  window.localStorage.removeItem(STORAGE_KEY)
}
