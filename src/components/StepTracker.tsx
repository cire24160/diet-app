import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { StepData } from '../types/health.ts'
import {
  calculateCalories,
  getLocalDateKey,
  getTodaySteps,
  updateStepsManually,
} from '../services/healthService.ts'
import './StepTracker.css'

interface StepTrackerProps {
  dailyGoal: number
  onStepsChange?: (stepData: StepData, wasRecorded?: boolean) => void
}

export function StepTracker({ dailyGoal, onStepsChange }: StepTrackerProps) {
  const [stepData, setStepData] = useState<StepData>({
    date: getLocalDateKey(),
    steps: 0,
    source: 'manual',
  })
  const [isLoading, setIsLoading] = useState(true)
  const [inputSteps, setInputSteps] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  useEffect(() => {
    let active = true

    getTodaySteps()
      .then((data) => {
        if (active) {
          const currentData = data ?? {
            date: getLocalDateKey(),
            steps: 0,
            source: 'manual' as const,
          }
          setStepData(currentData)
          setInputSteps(data ? String(data.steps) : '')
          if (data) {
            onStepsChange?.(data, false)
          }
          setIsLoading(false)
        }
      })
      .catch((error: unknown) => {
        console.error('今日の歩数を読み込めませんでした。', error)
        if (active) {
          setErrorMessage('歩数データを読み込めませんでした。ブラウザーの保存データを確認してください。')
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [onStepsChange])

  function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const steps = Number(inputSteps)

    if (!Number.isSafeInteger(steps) || steps < 0 || steps > 1_000_000) {
      setErrorMessage('歩数は0〜1,000,000の整数で入力してください。')
      setStatusMessage('')
      return
    }

    try {
      const updatedData = updateStepsManually(steps)
      setStepData(updatedData)
      onStepsChange?.(updatedData, true)
      setErrorMessage('')
      setStatusMessage('今日の歩数を保存しました。')
    } catch (error) {
      console.error('今日の歩数を保存できませんでした。', error)
      setErrorMessage('歩数を保存できませんでした。ブラウザーの保存設定を確認してください。')
      setStatusMessage('')
    }
  }

  if (isLoading) {
    return <p className="step-tracker-message" aria-live="polite">歩数を読み込み中...</p>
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
        <button className="primary-button" type="submit">歩数を保存</button>
      </form>
      {errorMessage && <p className="step-tracker-message error-message" role="alert">{errorMessage}</p>}
      {statusMessage && <p className="step-tracker-message" role="status">{statusMessage}</p>}
      <p className="step-tracker-source">
        {stepData.source === 'device' ? 'デバイスから取得' : '手入力・このブラウザーに保存'}
      </p>
    </div>
  )
}
