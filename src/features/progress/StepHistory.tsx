import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { StepTracker } from '../../components/StepTracker.tsx'
import { determineEvolution, getEvolutionStageLabel, getEvolutionStatus } from './evolution.ts'
import { createDefaultProgressData, loadProgressData, saveProgressData } from './progressStorage.ts'
import { getLocalDateKey, isValidDateKey } from './stepRecords.ts'
import { loadStepRecordSummary, upsertStepRecord } from './stepRecordStorage.ts'
import type { AppPage, ProgressData, StepRecordSummary } from './types.ts'
import type { StepData } from '../../types/health.ts'
import { summarizeWeek } from './weeklySummary.ts'
import { updateStepsManually } from '../../services/healthService.ts'
import './StepHistory.css'
import { summarizeTrend } from './trendSummary.ts'
import type { TrendPeriod, TrendPoint } from './trendSummary.ts'

type CharacterReaction = 'happy' | 'jump'

const PAGE_CONTENT: Record<AppPage, { eyebrow: string; title: string; description: string }> = {
  home: {
    eyebrow: '',
    title: '今日の冒険',
    description: '',
  },
  records: {
    eyebrow: 'YOUR RECORDS',
    title: '記録',
    description: '歩数と体重の変化を振り返りましょう。',
  },
  character: {
    eyebrow: '',
    title: 'キャラクター',
    description: '',
  },
  settings: {
    eyebrow: 'SETTINGS',
    title: '目標設定',
    description: '自分のペースに合わせて目標を設定しましょう。',
  },
}

function formatDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('ja-JP', {
    month: 'numeric',
    day: 'numeric',
  })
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

export function StepHistory({ page }: { page: AppPage }) {
  const characterFrameRef = useRef<HTMLIFrameElement | null>(null)}