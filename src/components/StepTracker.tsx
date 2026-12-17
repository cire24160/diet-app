import { useState } from 'react'
import type { FormEvent } from 'react'
import type { StepData } from '../types/health.ts'
import { getLocalDateKey } from '../services/healthService.ts'
import './StepTracker.css'

const MAX_STEPS = 1_000_000

/**
 * set: 今日の合計を入れ直す（2回目以降の初期値。今の合計が入った状態から書き換える）
 * add: 今日の歩数に足す（あとから歩いた分だけを入れる）
 */
type StepEntryMode = 'add' | 'set'

interface StepTrackerProps {
  dailyGoal: number
  todaySteps: number
  /** 今日の歩数をすでに記録しているか（0歩の記録も含む） */
  hasRecordToday: boolean
  /** 保存する。message は保存後に画面に出す文 */
  onStepsChange?: (stepData: StepData, message: string) => Promise<void>
}

function formatSteps(steps: number): string {
  return steps.toLocaleString('ja-JP')
}

export function StepTracker({ dailyGoal, todaySteps, hasRecordToday, onStepsChange }: StepTrackerProps) {
  const [mode, setMode] = useState<StepEntryMode>('set')
  // 2回目以降は今の合計を入れておき、そのまま書き換えられるようにする
  const [inputSteps, setInputSteps] = useState(hasRecordToday ? String(todaySteps) : '')
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  // 初めての記録は「合計を入れる」だけ。2回目以降は足すか直すかを選ぶ
  const effectiveMode: StepEntryMode = hasRecordToday ? mode : 'set'
  const enteredSteps = inputSteps.trim() === '' ? null : Number(inputSteps)
  const isValidInput = enteredSteps !== null &&
    Number.isSafeInteger(enteredSteps) && enteredSteps >= 0 && enteredSteps <= MAX_STEPS
  const nextTotal = !isValidInput
    ? null
    : effectiveMode === 'add' ? todaySteps + enteredSteps : enteredSteps

  function changeMode(nextMode: StepEntryMode) {
    setMode(nextMode)
    setErrorMessage('')
    // 直すときは今の合計から書き換えられるようにする
    setInputSteps(nextMode === 'set' ? String(todaySteps) : '')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isValidInput || nextTotal === null) {
      setErrorMessage('歩数は0〜1,000,000の整数で入力してください。')
      return
    }
    if (effectiveMode === 'add' && enteredSteps === 0) {
      setErrorMessage('足す歩数を1歩以上で入力してください。')
      return
    }
    if (nextTotal > MAX_STEPS) {
      setErrorMessage('1日の合計は1,000,000歩までです。')
      return
    }

    const message = !hasRecordToday
      ? `今日の歩数を記録しました（${formatSteps(nextTotal)}歩）。`
      : effectiveMode === 'add'
        ? `${formatSteps(enteredSteps)}歩を足しました（今日の合計 ${formatSteps(nextTotal)}歩）。`
        : `今日の合計を${formatSteps(nextTotal)}歩にしました。`

    setIsSaving(true)
    setErrorMessage('')
    try {
      await onStepsChange?.({ date: getLocalDateKey(), steps: nextTotal, source: 'manual' }, message)
      setInputSteps(effectiveMode === 'set' ? String(nextTotal) : '')
    } catch (error) {
      console.error('今日の歩数をFirebaseに保存できませんでした。', error)
      setErrorMessage('歩数をFirebaseに保存できませんでした。通信状態とFirestoreルールを確認してください。')
    } finally {
      setIsSaving(false)
    }
  }

  const remaining = Math.max(0, dailyGoal - todaySteps)

  return (
    <div className="step-tracker">
      <p className="record-current">
        {hasRecordToday ? (
          <>
            今日の記録 <strong>{formatSteps(todaySteps)}歩</strong>
            <span>{remaining === 0 ? '目標達成！' : `目標まであと${formatSteps(remaining)}歩`}</span>
          </>
        ) : (
          <>まだ今日の歩数は記録していません</>
        )}
      </p>

      {hasRecordToday && (
        <div className="record-mode" role="radiogroup" aria-label="2回目の記録のしかた">
          <button
            type="button"
            role="radio"
            aria-checked={effectiveMode === 'set'}
            className={effectiveMode === 'set' ? 'is-active' : ''}
            onClick={() => changeMode('set')}
          >
            <b>合計を入れる</b>
            <small>今日の合計歩数で上書き</small>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={effectiveMode === 'add'}
            className={effectiveMode === 'add' ? 'is-active' : ''}
            onClick={() => changeMode('add')}
          >
            <b>＋ 足す</b>
            <small>あとから歩いた分だけ入力</small>
          </button>
        </div>
      )}

      <form className="step-tracker-form" onSubmit={handleSubmit}>
        <label>
          <span>
            {effectiveMode === 'add' ? '足す歩数' : hasRecordToday ? '今日の合計歩数' : '今日の歩数'}
          </span>
          <span className="input-with-unit">
            <input
              type="number"
              min="0"
              max={MAX_STEPS}
              step="1"
              inputMode="numeric"
              value={inputSteps}
              onChange={(event) => {
                setInputSteps(event.currentTarget.value)
                setErrorMessage('')
              }}
              placeholder={effectiveMode === 'add' ? '例: 1500' : '例: 7000'}
              required
            />
            <span>歩</span>
          </span>
        </label>
        {hasRecordToday && nextTotal !== null && nextTotal !== todaySteps && (
          <p className="record-preview">
            {formatSteps(todaySteps)}歩 → <strong>{formatSteps(nextTotal)}歩</strong>
          </p>
        )}
        <button className="primary-button" type="submit" disabled={isSaving}>
          {isSaving
            ? '保存中…'
            : !hasRecordToday
              ? '記録する'
              : effectiveMode === 'add' ? '足す' : '合計を保存'}
        </button>
      </form>
      {errorMessage && <p className="step-tracker-message error-message" role="alert">{errorMessage}</p>}
    </div>
  )
}
