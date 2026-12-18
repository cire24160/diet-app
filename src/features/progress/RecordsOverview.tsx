import { useState } from 'react'
import type { ReactNode } from 'react'
import { Icon } from '../../components/Icon.tsx'
import type { IconName } from '../../components/Icon.tsx'
import { Buddy } from './Buddy.tsx'
import {
  getBestPointIndex,
  getStepsComment,
  getWeightComment,
  getWeightScale,
  summarizeRecords,
} from './records.ts'
import { summarizeTrend } from './trendSummary.ts'
import type { TrendPeriod, TrendPoint } from './trendSummary.ts'
import type { DailyStepRecord, WeightRecord } from './types.ts'
import './records.css'

export type RecordsView = 'steps' | 'weight'

const VIEWS: { value: RecordsView; label: string; icon: IconName }[] = [
  { value: 'steps', label: '歩数', icon: 'shoe' },
  { value: 'weight', label: '体重', icon: 'scale' },
]

const PERIODS: { value: TrendPeriod; label: string; range: string }[] = [
  { value: 'day', label: '日', range: 'この7日間' },
  { value: 'week', label: '週', range: 'この8週間' },
  { value: 'month', label: '月', range: 'この12か月' },
]

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土']

const format = (value: number) => value.toLocaleString('ja-JP')
const shortDate = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`
const weekdayOf = (date: string) => WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]

/** グラフの下に出す短い名前 */
function getAxisLabel({ date }: TrendPoint, period: TrendPeriod): string {
  return period === 'month' ? `${Number(date.slice(5, 7))}月` : shortDate(date)
}

/** 押した日のくわしい名前 */
function getFullLabel({ date, endDate }: TrendPoint, period: TrendPeriod): string {
  if (period === 'month') return `${Number(date.slice(0, 4))}年${Number(date.slice(5, 7))}月`
  if (period === 'week') return `${shortDate(date)}〜${shortDate(endDate)}`
  return `${shortDate(date)}（${weekdayOf(date)}）`
}

function StatTile({ icon, label, children, note }: {
  icon: IconName
  label: string
  children: ReactNode
  note?: string
}) {
  return (
    <div className="record-stat">
      <dt><span className="record-stat-icon"><Icon name={icon} size={32} /></span>{label}</dt>
      <dd>{children}</dd>
      {note && <dd className="record-stat-note">{note}</dd>}
    </div>
  )
}

export function RecordsOverview({
  view,
  onViewChange,
  stepRecords,
  weightRecords,
  goal,
  targetWeightKg,
  today,
}: {
  view: RecordsView
  onViewChange: (view: RecordsView) => void
  stepRecords: readonly DailyStepRecord[]
  weightRecords: readonly WeightRecord[]
  goal: number
  targetWeightKg: number | null
  today: string
}) {
  const [period, setPeriod] = useState<TrendPeriod>('day')
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  const summary = summarizeRecords({ stepRecords, weightRecords, goal, targetWeightKg, today })
  const points = summarizeTrend(period, stepRecords, weightRecords, today)
  const isSteps = view === 'steps'
  const range = PERIODS.find(({ value }) => value === period)?.range
  const valueOf = (point: TrendPoint) => (isSteps ? point.steps : point.weightKg)
  const hasData = points.some((point) => valueOf(point) !== null)
  const lastIndex = points.findLastIndex((point) => valueOf(point) !== null)
  const bestIndex = isSteps ? getBestPointIndex(points) : -1

  const stepMaximum = Math.max(1, ...points.map(({ steps }) => steps ?? 0), ...(period === 'day' ? [goal] : []))
  const weightScale = getWeightScale(points, targetWeightKg)
  const heightOf = (point: TrendPoint): number => {
    const value = valueOf(point)
    if (value === null) return 0
    return isSteps ? (value / stepMaximum) * 100 : weightScale?.toPercent(value) ?? 0
  }
  const guidePercent = isSteps
    ? period === 'day' ? (goal / stepMaximum) * 100 : null
    : weightScale?.showTarget && targetWeightKg !== null ? weightScale.toPercent(targetWeightKg) : null

  // 体重は測らない日もあるので、記録のある日どうしを線でつなぐ
  const linePoints = points
    .map((point, index) => point.weightKg === null
      ? null
      : `${((index + 0.5) / points.length) * 100},${100 - heightOf(point)}`)
    .filter((position) => position !== null)

  const shownIndex = activeIndex ?? lastIndex
  const shown = shownIndex >= 0 ? points[shownIndex] : null

  function describe(point: TrendPoint): string {
    const value = valueOf(point)
    if (value === null) return '記録なし'
    if (!isSteps) return `${format(value)}kg`
    if (period !== 'day') return `${format(value)}歩`
    return value >= goal ? `${format(value)}歩・目標達成！` : `${format(value)}歩・目標まで${format(goal - value)}歩`
  }

  function select(nextView: RecordsView, nextPeriod: TrendPeriod) {
    setActiveIndex(null)
    setPeriod(nextPeriod)
    if (nextView !== view) onViewChange(nextView)
  }

  return (
    <div className="records-layout">
      <div className="records-tabs" role="group" aria-label="表示するデータ">
        {VIEWS.map(({ value, label, icon }) => (
          <button
            key={value}
            type="button"
            className={view === value ? 'records-tab active' : 'records-tab'}
            aria-pressed={view === value}
            onClick={() => select(value, period)}
          >
            <Icon name={icon} size={24} />{label}
          </button>
        ))}
      </div>

      <div className="card-perch records-perch">
        <Buddy expression={isSteps ? 'smile' : 'curious'} holding="clover" width={108} />
        <p className="records-comment" role="status">
          {isSteps ? getStepsComment(summary, stepRecords.length, today) : getWeightComment(summary)}
        </p>
      </div>

      <section className="panel trend-panel" aria-labelledby="records-chart-title">
        <div className="trend-heading">
          <h2 id="records-chart-title">{isSteps ? '歩数のグラフ' : '体重のグラフ'}</h2>
          <div className="trend-periods" role="group" aria-label="グラフの期間">
            {PERIODS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={period === value ? 'records-period-tab active' : 'records-period-tab'}
                aria-pressed={period === value}
                aria-label={`${label}ごと`}
                onClick={() => select(view, value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {hasData ? (
          <>
            <p className="trend-readout" aria-live="polite">
              {shown && <><span>{getFullLabel(shown, period)}</span> <strong>{describe(shown)}</strong></>}
            </p>
            <div
              className={`trend-chart is-${view} is-${period}`}
              role="group"
              aria-label={`${isSteps ? '歩数' : '体重'}のグラフ、${range}`}
              onPointerLeave={(event) => { if (event.pointerType === 'mouse') setActiveIndex(null) }}
            >
              <div className="trend-plot" aria-hidden="true">
                {guidePercent !== null && <span className="trend-guide" style={{ bottom: `${guidePercent}%` }} />}
                {!isSteps && (
                  <svg className="trend-line" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <polyline points={linePoints.join(' ')} vectorEffect="non-scaling-stroke" />
                  </svg>
                )}
              </div>
              {points.map((point, index) => {
                const value = valueOf(point)
                const isBest = index === bestIndex
                // 期間が長いと数字が重なるので、いちばんの日と最新だけに出す
                const showValue = value !== null && (period === 'day' || isBest || index === lastIndex)
                return (
                  <button
                    key={point.date}
                    type="button"
                    className={[
                      'trend-point',
                      index === activeIndex ? 'is-active' : '',
                      point.date <= today && point.endDate >= today ? 'is-now' : '',
                    ].filter(Boolean).join(' ')}
                    aria-label={`${getFullLabel(point, period)} ${describe(point)}${isBest ? '（いちばん）' : ''}`}
                    onClick={() => setActiveIndex(index)}
                    onFocus={() => setActiveIndex(index)}
                    onPointerEnter={(event) => { if (event.pointerType === 'mouse') setActiveIndex(index) }}
                  >
                    <span className="trend-area">
                      {value !== null && (
                        <>
                          <span
                            className={isSteps ? 'trend-bar' : 'trend-dot'}
                            style={isSteps ? { height: `${heightOf(point)}%` } : { bottom: `${heightOf(point)}%` }}
                          />
                          <span className="trend-top" style={{ bottom: `${heightOf(point)}%` }}>
                            {isBest && <Icon name="crown" size={24} />}
                            {showValue && <span className="trend-value">{format(value)}</span>}
                          </span>
                        </>
                      )}
                    </span>
                    <span className="trend-label">{getAxisLabel(point, period)}</span>
                  </button>
                )
              })}
            </div>
            <ul className="trend-legend">
              {guidePercent !== null && (
                <li>
                  <i aria-hidden="true" />
                  {isSteps ? `1日の目標 ${format(goal)}歩` : `目標体重 ${format(targetWeightKg ?? 0)}kg`}
                </li>
              )}
              {bestIndex >= 0 && <li><Icon name="crown" size={20} />{range}でいちばん</li>}
            </ul>
          </>
        ) : (
          <p className="trend-empty">
            {range}の{isSteps ? '歩数' : '体重'}の記録は、まだありません。
          </p>
        )}
      </section>

      <dl className="record-stats">
        {isSteps ? (
          <>
            <StatTile icon="footprints" label="累計"><b>{format(summary.totalSteps)}</b> 歩</StatTile>
            <StatTile icon="calendar" label="今月"><b>{format(summary.monthSteps)}</b> 歩</StatTile>
            <StatTile icon="flag" label="今日の目標まで">
              {summary.stepsToGoal === 0 ? <b>達成！</b> : <><b>{format(summary.stepsToGoal)}</b> 歩</>}
            </StatTile>
          </>
        ) : (
          <>
            <StatTile icon="scale" label="最新">
              {summary.latestWeightKg === null ? <b>—</b> : <><b>{format(summary.latestWeightKg)}</b> kg</>}
            </StatTile>
            <StatTile icon="chart" label="はじめから">
              {summary.weightChangeKg === null
                ? <b>—</b>
                : <><b>{summary.weightChangeKg > 0 ? '+' : ''}{format(summary.weightChangeKg)}</b> kg</>}
            </StatTile>
            <StatTile
              icon="target"
              label="目標まで"
              note={targetWeightKg === null ? '設定で目標を決められます' : undefined}
            >
              {summary.weightToGoalKg === null
                ? <b>—</b>
                : summary.weightToGoalKg === 0 ? <b>達成！</b> : <><b>{format(summary.weightToGoalKg)}</b> kg</>}
            </StatTile>
          </>
        )}
      </dl>
    </div>
  )
}
