import { useState } from 'react'
import type { FormEvent } from 'react'
import type { StepData } from '../types/health.ts'
import { calculateCalories, getLocalDateKey } from '../services/healthService.ts'
import './StepTracker.css'

interface StepTrackerProps {
  dailyGoal: number
  todaySteps: number
  onStepsChange?: (stepData: StepData) => Promise<void>
}

export function StepTracker({ dailyGoal, todaySteps, onStepsChange }: StepTrackerProps) {
  const [stepData, setStepData] = useState<StepData>(() => ({
    date: getLocalDateKey(),
    steps: todaySteps,
    source: 'manual',
  }))
  const [inputSteps, setInputSteps] = useState(todaySteps > 0 ? String(todaySteps) : '')
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  const [previousTodaySteps, setPreviousTodaySteps] = useState(todaySteps)
  if (todaySteps !== previousTodaySteps) {
    setPreviousTodaySteps(todaySteps)
    setStepData({ date: getLocalDateKey(), steps: todaySteps, source: 'manual' })
    setInputSteps(todaySteps > 0 ? String(todaySteps) : '')
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const steps = Number(inputSteps)

    if (!Number.isSafeInteger(steps) || steps < 0 || steps > 1_000_000) {
      setErrorMessage('歩数は0〜1,000,000の整数で入力してください。')
      setStatusMessage('')
      return
    }

    const updatedData: StepData = {
      date: getLocalDateKey(),
      steps,
      source: 'manual',
    }
    setIsSaving(true)
    setErrorMessage('')
    setStatusMessage('')
    try {
      await onStepsChange?.(updatedData)
      setStepData(updatedData)
      setStatusMessage('歩数をFirebaseに保存しました。')
    } catch (error) {
      console.error('今日の歩数をFirebaseに保存できませんでした。', error)
      setErrorMessage('歩数をFirebaseに保存できませんでした。通信状態とFirestoreルールを確認してください。')
    } finally {
      setIsSaving(false)
    }
  }

  const achieved = stepData.steps >= dailyGoal

  return (
    <div className="step-tracker">
      <div className="step-tracker-summary">
        <div>
          <span className="card-label">今日の歩数</span>
          <strong>{stepData.steps.toLocaleString('ja-JP')} 歩</strong>
          <span className="card-caption">
            {achieved ? '今日の目標を達成しました' : `目標まで ${(dailyGoal - stepData.steps).toLocaleString('ja-JP')} 歩`}
          </span>
        </div>
        <div className="step-tracker-calories">
          <span className="card-label">推定消費カロリー</span>
          <strong>{calculateCalories(stepData.steps).toLocaleString('ja-JP')} kcal</strong>
          <span className="card-caption">一律の目安（個人差あり）</span>
        </div>
      </div>
      <form className="step-tracker-form" onSubmit={handleUpdate}>
        <label>
          <span>今日の歩数を入力</span>
          <input
            type="number"
            min="0"
            max="1000000"
            step="1"
            value={inputSteps}
            onChange={(event) => setInputSteps(event.currentTarget.value)}
            required
          />
        </label>
        <button className="primary-button" type="submit" disabled={isSaving}>
          {isSaving ? '保存中…' : '歩数を保存'}
        </button>
      </form>
      {errorMessage && <p className="step-tracker-message error-message" role="alert">{errorMessage}</p>}
      {statusMessage && <p className="step-tracker-message" role="status">{statusMessage}</p>}
      <p className="step-tracker-source">Firebaseに保存</p>
    </div>
  )
}
