import type { ReactNode } from 'react'
import { Icon } from '../../components/Icon.tsx'
import type { IconName } from '../../components/Icon.tsx'
import { Buddy } from './Buddy.tsx'
import type { Mission, WeekDay } from './missions.ts'
import type { EvolutionCriterion, EvolutionRequirementProgress, EvolutionStatus } from './types.ts'
import './missions.css'

export type MissionsTab = 'today' | 'week' | 'evolution'

const TABS: { value: MissionsTab; label: string }[] = [
  { value: 'today', label: '今日' },
  { value: 'week', label: '今週' },
  { value: 'evolution', label: '進化' },
]

const MISSION_ICONS: Record<Mission['kind'], IconName> = {
  steps: 'shoe',
  weight: 'scale',
  goal: 'target',
  total: 'chart',
}

const CRITERION_ICONS: Record<EvolutionCriterion, IconName> = {
  totalSteps: 'shoe',
  streakDays: 'flag',
  longestStreakDays: 'flag',
  weightProgress: 'scale',
  weightGoal: 'scale',
}

const DAY_STATE_LABELS: Record<WeekDay['state'], string> = {
  achieved: '目標達成',
  recorded: '記録あり',
  empty: '記録なし',
  future: 'これから',
}

const STAGE_ICONS: IconName[] = ['sprout', 'leaf', 'crown']

const format = (value: number) => value.toLocaleString('ja-JP')

function getCriterionUnit(criterion: EvolutionCriterion): string {
  if (criterion === 'totalSteps') return '歩'
  if (criterion === 'weightProgress' || criterion === 'weightGoal') return '%'
  return '日'
}

/** お花の形の達成スタンプ */
function Stamp({ size, label }: { size: number; label?: string }) {
  return (
    <svg className="mission-stamp" width={size} height={size} viewBox="0 0 80 80" aria-hidden="true" focusable="false">
      <g fill="#ef8d7f">
        {Array.from({ length: 12 }, (_, index) => {
          const angle = (index * Math.PI) / 6
          return <circle key={index} cx={40 + Math.cos(angle) * 29} cy={40 + Math.sin(angle) * 29} r="9.5" />
        })}
        <circle cx="40" cy="40" r="31" />
      </g>
      <circle cx="40" cy="40" r="27" fill="none" stroke="#fff" strokeWidth="2.4" strokeDasharray="4 4.5" strokeLinecap="round" />
      {label
        ? <text x="40" y="48.5" fill="#fff" fontSize="24" fontWeight="700" textAnchor="middle">{label}</text>
        : <path d="M27 41l9 9 18-20" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
}

/** 絵・題名・進み具合・スタンプ（またはボタン）をならべたカード */
function MissionCard({
  icon,
  tone,
  title,
  detail,
  current,
  required,
  unit,
  complete,
  reward,
  action,
}: {
  icon: IconName
  tone: string
  title: string
  detail: string
  current: number
  required: number
  unit: string
  complete: boolean
  reward?: string
  action?: ReactNode
}) {
  const percent = required === 0 ? 100 : Math.min(100, (current / required) * 100)
  return (
    <li className={complete ? 'mission-card is-complete' : 'mission-card'}>
      <span className={`mission-picture is-${tone}`} aria-hidden="true">
        <Icon name={icon} size={40} />
      </span>
      <div className="mission-body">
        <h3>{title}</h3>
        <p className="mission-detail">
          <span>{detail}</span>
          {required > 1 && (
            <span className="mission-count"><b>{format(current)}</b> / {format(required)}{unit}</span>
          )}
        </p>
        {/* 1回で終わるミッションは、スタンプだけで分かるのでバーを出さない */}
        {required > 1 && (
          <span
            className="mission-track"
            role="progressbar"
            aria-label={`${title}の進み具合`}
            aria-valuemin={0}
            aria-valuemax={required}
            aria-valuenow={Math.min(current, required)}
          >
            <span style={{ width: `${percent}%` }} />
          </span>
        )}
        {reward && <span className="mission-reward">{reward}</span>}
      </div>
      {complete ? (
        <span className="mission-side">
          <Stamp size={68} label="達成" />
          <span className="visually-hidden">達成しました</span>
        </span>
      ) : action && <span className="mission-side">{action}</span>}
    </li>
  )
}

function MissionList({
  missions,
  onRecord,
}: {
  missions: Mission[]
  onRecord: (tab: 'steps' | 'weight') => void
}) {
  return (
    <ul className="mission-list">
      {missions.map(({ key, kind, action, ...mission }) => (
        <MissionCard
          key={key}
          icon={MISSION_ICONS[kind]}
          tone={kind}
          {...mission}
          action={action && (
            <button type="button" className="mission-button" onClick={() => onRecord(action.tab)}>
              {action.label}
            </button>
          )}
        />
      ))}
    </ul>
  )
}

function getCheer(missions: Mission[], period: string): string {
  const left = missions.filter(({ complete }) => !complete).length
  if (left === 0) return `${period}のミッション、ぜんぶ達成！`
  if (left === missions.length) return 'できるものから、ひとつずつ。'
  return `あと${left}つで、${period}はコンプリート！`
}

export function MissionsPage({
  tab,
  onTabChange,
  onRecord,
  dailyMissions,
  weeklyMissions,
  weekDays,
  evolution,
  currentStage,
  currentStageLabel,
  nextEvolutionLabel,
  weightGoalHint,
  goal,
  totalSteps,
  recordStreakDays,
  recordStreakCaption,
  withCharacterName,
}: {
  tab: MissionsTab
  onTabChange: (tab: MissionsTab) => void
  onRecord: (tab: 'steps' | 'weight') => void
  dailyMissions: Mission[]
  weeklyMissions: Mission[]
  weekDays: WeekDay[]
  evolution: EvolutionStatus
  currentStage: number
  currentStageLabel: string
  nextEvolutionLabel: string | null
  weightGoalHint: string | null
  goal: number
  totalSteps: number
  recordStreakDays: number
  recordStreakCaption: string
  withCharacterName: (label: string) => string
}) {
  const missions = tab === 'week' ? weeklyMissions : dailyMissions
  const doneCount = missions.filter(({ complete }) => complete).length
  const allDone = doneCount === missions.length
  const daysLeft = weekDays.filter(({ state }) => state === 'future').length
  const { weightGoal } = evolution.eligibility

  function renderRequirement(requirement: EvolutionRequirementProgress) {
    const unit = getCriterionUnit(requirement.criterion)
    const isWeight = requirement.criterion === 'weightProgress' || requirement.criterion === 'weightGoal'
    const complete = requirement.remaining === 0
    const remainingKg = weightGoal.bestWeightKg !== null && weightGoal.targetWeightKg !== null
      ? Math.max(0, weightGoal.bestWeightKg - weightGoal.targetWeightKg)
      : null
    const detail = isWeight && weightGoalHint
      ? weightGoalHint
      : complete
        ? '達成！'
        : requirement.criterion === 'weightGoal' && weightGoal.status === 'ready' && remainingKg !== null
          ? `あと${format(Number(remainingKg.toFixed(1)))}kg`
          : `あと${format(requirement.remaining)}${unit}`

    return (
      <MissionCard
        key={requirement.key}
        icon={CRITERION_ICONS[requirement.criterion]}
        tone={isWeight ? 'weight' : requirement.criterion === 'totalSteps' ? 'steps' : 'goal'}
        title={requirement.criterionLabel}
        detail={detail}
        current={requirement.current}
        required={requirement.required}
        unit={unit}
        complete={complete}
        reward={`${requirement.bonus ? '★' : '→'} ${withCharacterName(requirement.stageLabel)}`}
      />
    )
  }

  const mainRequirements = evolution.requirements.filter(({ bonus }) => !bonus)
  const bonusRequirements = evolution.requirements.filter(({ bonus }) => bonus)

  return (
    <div className="missions-layout">
      <div className="records-tabs missions-tabs" role="group" aria-label="ミッションの種類">
        {TABS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={tab === value ? 'records-tab active' : 'records-tab'}
            aria-pressed={tab === value}
            onClick={() => onTabChange(value)}
          >
            {label}
            {value === 'evolution' && evolution.canEvolve && (
              <span className="missions-tab-mark"><span aria-hidden="true">!</span><span className="visually-hidden">進化できます</span></span>
            )}
          </button>
        ))}
      </div>

      <Buddy
        expression={tab === 'evolution' ? 'curious' : allDone ? 'happy' : 'smile'}
        width={118}
        className="missions-buddy"
      />

      {tab !== 'evolution' && (
        <section className="panel missions-panel" aria-labelledby="missions-title">
          <div className="missions-heading">
            <div>
              <h2 id="missions-title">{tab === 'today' ? '今日のミッション' : '今週のミッション'}</h2>
              <p>{getCheer(missions, tab === 'today' ? '今日' : '今週')}</p>
            </div>
            <span className={allDone ? 'missions-count is-done' : 'missions-count'}>
              <b>{doneCount}</b> / {missions.length} 達成
            </span>
          </div>

          {tab === 'week' && (
            <div className="week-card">
              <ol className="week-days">
                {weekDays.map((day) => (
                  <li key={day.date} className={`week-day is-${day.state}${day.isToday ? ' is-today' : ''}`}>
                    <span className="week-day-name">{day.weekday}</span>
                    <span className="week-day-mark" aria-hidden="true">
                      {day.state === 'achieved' && <Stamp size={42} />}
                      {day.state === 'recorded' && <Icon name="shoe" size={24} />}
                    </span>
                    <span className="visually-hidden">
                      {DAY_STATE_LABELS[day.state]}
                      {day.state !== 'future' && day.state !== 'empty' && ` ${format(day.steps)}歩`}
                    </span>
                  </li>
                ))}
              </ol>
              <p>
                {format(goal)}歩あるいた日にスタンプがつくよ。
                {daysLeft === 0 ? '今週は今日まで！' : `今週は今日を入れてあと${daysLeft + 1}日。`}
              </p>
            </div>
          )}

          <MissionList missions={missions} onRecord={onRecord} />
        </section>
      )}

      {tab === 'evolution' && (
        <section className="panel missions-panel" aria-labelledby="evolution-title">
          <div className="missions-heading">
            <div>
              <h2 id="evolution-title">{currentStageLabel}</h2>
              <p>いまは第{currentStage}段階</p>
            </div>
          </div>

          <ol className="stage-path" aria-hidden="true">
            {STAGE_ICONS.map((icon, index) => (
              <li
                key={icon}
                className={index + 1 === currentStage ? 'is-current' : index + 1 < currentStage ? 'is-passed' : ''}
              >
                <span className="stage-node"><Icon name={icon} size={30} /></span>
                <span>{index === 2 ? '最終形態' : `第${index + 1}段階`}</span>
              </li>
            ))}
          </ol>

          <div className={evolution.canEvolve ? 'evolution-next is-ready' : 'evolution-next'} role="status">
            <p>
              {evolution.canEvolve
                ? `${evolution.achievedCriterionLabel}を達成！「${nextEvolutionLabel}」に進化できるよ。`
                : evolution.nextStage === null
                  ? 'すべての進化を達成しました。おめでとう！'
                  : evolution.nextStage === 2
                    ? 'どれか1つ達成すると進化！'
                    : '目標体重に届くと、最終形態に進化！'}
            </p>
            {evolution.canEvolve && <a className="mission-button" href="#/home">ホームで進化させる</a>}
          </div>

          {mainRequirements.length > 0 && <ul className="mission-list">{mainRequirements.map(renderRequirement)}</ul>}
          {bonusRequirements.length > 0 && (
            <>
              <h3 className="missions-subheading">特別な称号をめざす</h3>
              <ul className="mission-list">{bonusRequirements.map(renderRequirement)}</ul>
            </>
          )}

          <dl className="missions-facts">
            <div>
              <dt>累計歩数</dt>
              <dd><b>{format(totalSteps)}</b> 歩</dd>
            </div>
            <div>
              <dt>記録を続けた日</dt>
              <dd><b>{recordStreakDays}</b> 日</dd>
              <dd className="missions-fact-note">{recordStreakCaption}</dd>
            </div>
          </dl>

          {evolution.nextStage !== null && (
            <details className="evolution-help">
              <summary>進化のしくみ</summary>
              <ul>
                <li>
                  <b>第2段階</b>：累計歩数・連続達成・目標体重までの道のりの、どれか1つで進化。達成した条件で称号が決まります。
                </li>
                <li>
                  <b>連続達成</b>：1日{format(goal)}歩以上を続けた日数。今日の分は達成した時点で加わり、届かない日があると0日に戻ります。
                </li>
                <li>
                  <b>目標体重までの道のり</b>：最初に記録した体重から目標体重までの差のうち、減らせた割合。50%で進化できます。
                </li>
                <li>
                  <b>最終形態</b>：目標体重以下の記録が1回でもあれば進化。称号は第2段階のルートを引き継ぎます。
                </li>
                <li>
                  <b>★ {withCharacterName('真・やせっち')}</b>：最終形態のとき、累計20万歩と最長30日連続の両方を達成していると変身します。
                </li>
              </ul>
            </details>
          )}
        </section>
      )}
    </div>
  )
}
