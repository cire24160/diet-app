import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../../firebase.ts'
import { getTodaySteps, clearLegacyTodaySteps } from '../../services/healthService.ts'
import { aggregateStepRecords } from './stepRecords.ts'
import {
  clearLegacyProgressData,
  createDefaultProgressData,
  loadProgressData as loadLegacyProgressData,
  normalizeProgressData,
} from './progressStorage.ts'
import {
  clearLegacyStepRecords,
  loadStepRecordSummary as loadLegacyStepRecordSummary,
} from './stepRecordStorage.ts'
import type { DailyStepRecord, ProgressData, StepRecordSummary } from './types.ts'

const LEGACY_OWNER_KEY = 'diet-app.data-owner.v1'

function requireDb() {
  if (!db) throw new Error('Firebaseの設定がありません。.env.localを確認してください。')
  return db
}

function progressDocument(uid: string) {
  return doc(requireDb(), 'users', uid, 'appData', 'progress')
}

function stepCollection(uid: string) {
  return collection(requireDb(), 'users', uid, 'stepRecords')
}

function mergeProgressData(cloudData: ProgressData | null, localData: ProgressData): ProgressData {
  const base = cloudData ?? localData
  const weightByDate = new Map(localData.weightRecords.map((record) => [record.date, record]))
  for (const record of cloudData?.weightRecords ?? []) weightByDate.set(record.date, record)
  return {
    ...base,
    weightRecords: [...weightByDate.values()].sort((left, right) =>
      left.date.localeCompare(right.date),
    ),
  }
}

function mergeStepRecords(
  cloudRecords: readonly DailyStepRecord[],
  localRecords: readonly DailyStepRecord[],
): StepRecordSummary {
  const recordsByDate = new Map(localRecords.map((record) => [record.date, record]))
  for (const record of cloudRecords) recordsByDate.set(record.date, record)
  return aggregateStepRecords([...recordsByDate.values()])
}

async function writeStepRecords(uid: string, records: readonly DailyStepRecord[]): Promise<void> {
  const firestore = requireDb()
  for (let offset = 0; offset < records.length; offset += 450) {
    const batch = writeBatch(firestore)
    for (const record of records.slice(offset, offset + 450)) {
      batch.set(doc(firestore, 'users', uid, 'stepRecords', record.date), record)
    }
    await batch.commit()
  }
}

/** Loads this user's Firestore records and migrates browser-only data once. */
export async function loadUserData(uid: string, allowUnclaimedLegacyImport = false): Promise<{
  progressData: ProgressData
  stepRecordSummary: StepRecordSummary
  hasUnclaimedLegacyData: boolean
}> {
  const ownerUid = window.localStorage.getItem(LEGACY_OWNER_KEY)
  const hasLegacyProgress = window.localStorage.getItem('diet-app.progress.v1') !== null
  const hasLegacySteps = window.localStorage.getItem('diet-app.step-records.v1') !== null
  const hasLegacyTodaySteps = window.localStorage.getItem('diet_app_step_data') !== null
  const hasAnyLegacyData = hasLegacyProgress || hasLegacySteps || hasLegacyTodaySteps
  const hasUnclaimedLegacyData = ownerUid === null && hasAnyLegacyData
  const mayImportLegacyData = ownerUid === uid ||
    (hasUnclaimedLegacyData && allowUnclaimedLegacyImport)
  const mayReadLegacyTodaySteps = mayImportLegacyData && hasLegacyTodaySteps
  const shouldMigrate = mayImportLegacyData && hasAnyLegacyData

  const [progressSnapshot, stepSnapshots, legacyTodaySteps] = await Promise.all([
    getDoc(progressDocument(uid)),
    getDocs(stepCollection(uid)),
    mayReadLegacyTodaySteps ? getTodaySteps() : Promise.resolve(null),
  ])
  const cloudProgress = progressSnapshot.exists()
    ? normalizeProgressData(progressSnapshot.data())
    : null
  const cloudSummary = aggregateStepRecords(stepSnapshots.docs.map((snapshot) => ({
    date: snapshot.id,
    steps: snapshot.data().steps,
  })))
  const localProgress = mayImportLegacyData ? loadLegacyProgressData() : createDefaultProgressData()
  const localSummary = mayImportLegacyData
    ? loadLegacyStepRecordSummary()
    : aggregateStepRecords([])
  const localStepRecords = legacyTodaySteps
    ? [...localSummary.dailyRecords, { date: legacyTodaySteps.date, steps: legacyTodaySteps.steps }]
    : localSummary.dailyRecords
  const progressData = mergeProgressData(cloudProgress, localProgress)
  const stepRecordSummary = mergeStepRecords(cloudSummary.dailyRecords, localStepRecords)

  if ((!cloudProgress && !hasUnclaimedLegacyData) || shouldMigrate) {
    await setDoc(progressDocument(uid), progressData)
  }
  if (shouldMigrate) {
    await writeStepRecords(uid, stepRecordSummary.dailyRecords)
    clearLegacyProgressData()
    clearLegacyStepRecords()
    clearLegacyTodaySteps()
  }
  if (mayImportLegacyData) window.localStorage.setItem(LEGACY_OWNER_KEY, uid)

  return {
    progressData,
    stepRecordSummary,
    hasUnclaimedLegacyData: hasUnclaimedLegacyData && !allowUnclaimedLegacyImport,
  }
}

export async function saveUserProgressData(uid: string, data: ProgressData): Promise<void> {
  await setDoc(progressDocument(uid), normalizeProgressData(data))
}

export async function upsertUserStepRecord(
  uid: string,
  record: DailyStepRecord,
): Promise<StepRecordSummary> {
  const normalized = aggregateStepRecords([record])
  if (normalized.ignoredRecordCount > 0) throw new Error('歩数記録の形式が正しくありません。')
  await setDoc(doc(requireDb(), 'users', uid, 'stepRecords', record.date), record)
  return loadUserStepRecordSummary(uid)
}

async function loadUserStepRecordSummary(uid: string): Promise<StepRecordSummary> {
  const snapshot = await getDocs(stepCollection(uid))
  return aggregateStepRecords(snapshot.docs.map((item) => ({
    date: item.id,
    steps: item.data().steps,
  })))
}
