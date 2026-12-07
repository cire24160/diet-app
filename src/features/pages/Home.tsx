type StepRecord = {
  date: string
  steps: number
}

type AppData = {
  stepHistory: StepRecord[]
  goalSteps?: number
}

type HomeProps = {
  data: AppData
  onRecordClick: () => void
  onHistoryClick: () => void
  onSettingsClick: () => void
  onTestGrowth: () => void
}

function formatDate(date: Date) {
  const year = date.getFullYear()
  const month = String(
    date.getMonth() + 1
  ).padStart(2, '0')
  const day = String(
    date.getDate()
  ).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function getRecordedDates(
  stepHistory: StepRecord[]
) {
  return new Set(
    stepHistory
      .filter((record) => record.steps > 0)
      .map((record) => record.date)
  )
}

function calculateStreak(
  stepHistory: StepRecord[]
) {
  const recordedDates =
    getRecordedDates(stepHistory)

  const currentDate = new Date()

  if (
    !recordedDates.has(formatDate(currentDate))
  ) {
    currentDate.setDate(
      currentDate.getDate() - 1
    )
  }

  let streak = 0

  while (
    recordedDates.has(formatDate(currentDate))
  ) {
    streak++

    currentDate.setDate(
      currentDate.getDate() - 1
    )
  }

  return streak
}

function calculateLongestStreak(
  stepHistory: StepRecord[]
) {
  const dates = [
    ...getRecordedDates(stepHistory),
  ].sort()

  if (dates.length === 0) return 0

  let longest = 1
  let current = 1

  for (let i = 1; i < dates.length; i++) {
    const previous = new Date(
      `${dates[i - 1]}T12:00:00`
    )

    const next = new Date(
      `${dates[i]}T12:00:00`
    )

    previous.setDate(previous.getDate() + 1)

    if (
      formatDate(previous) === formatDate(next)
    ) {
      current++
    } else {
      current = 1
    }

    longest = Math.max(longest, current)
  }

  return longest
}

function createWeeklyCalendar(
  stepHistory: StepRecord[]
) {
  const recordedDates =
    getRecordedDates(stepHistory)

  const today = new Date()

  const weekdays = [
    '日', '月', '火', '水', '木', '金', '土',
  ]

  return Array.from(
    { length: 7 },
    (_, index) => {
      const date = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - 6 + index
      )

      const dateString = formatDate(date)

      return {
        date: dateString,
        day: date.getDate(),
        weekday: weekdays[date.getDay()],
        recorded: recordedDates.has(dateString),
        isToday: index === 6,
      }
    }
  )
}

function Home({
  data,
  onRecordClick,
  onHistoryClick,
  onSettingsClick,
  onTestGrowth,
}: HomeProps) {
  const stepHistory = data.stepHistory ?? []

  const today = formatDate(new Date())

  const todaySteps =
    stepHistory.find(
      (record) => record.date === today
    )?.steps ?? 0

  const goalSteps =
    data.goalSteps && data.goalSteps > 0
      ? data.goalSteps
      : 7000

  const progress = Math.min(
    Math.round(
      (todaySteps / goalSteps) * 100
    ),
    100
  )

  const streak = calculateStreak(stepHistory)

  const longestStreak =
    calculateLongestStreak(stepHistory)

  const calendar =
    createWeeklyCalendar(stepHistory)

  const totalSteps = stepHistory.reduce(
    (total, record) => total + record.steps,
    0
  )

  const recordedDays =
    getRecordedDates(stepHistory).size

  const cardStyle = {
    backgroundColor: '#ffffff',
    padding: '20px',
    borderRadius: '16px',
    marginBottom: '16px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
  }

  const buttonStyle = {
    padding: '14px',
    border: 'none',
    borderRadius: '10px',
    backgroundColor: '#315b8a',
    color: '#ffffff',
    fontSize: '15px',
    fontWeight: 'bold' as const,
    cursor: 'pointer',
    width: '100%',
  }

  return (
    <div style={{ padding: '16px' }}>
      <h2>🏠 ホーム</h2>

      <div style={cardStyle}>
        <h3>🚶 今日の歩数</h3>

        <h1 style={{ color: '#315b8a' }}>
          {todaySteps.toLocaleString()} 歩
        </h1>

        <p>
          目標：{goalSteps.toLocaleString()} 歩
        </p>

        <div
          style={{
            height: '16px',
            backgroundColor: '#eeeeee',
            borderRadius: '10px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${progress}%`,
              height: '100%',
              backgroundColor: '#f2c75c',
              transition: 'width 0.3s',
            }}
          />
        </div>

        <p>目標達成率：{progress}%</p>

        {todaySteps >= goalSteps ? (
          <p style={{ color: '#2e8b57' }}>
            🎉 今日の目標を達成しました！
          </p>
        ) : (
          <p>
            あと
            {(goalSteps - todaySteps)
              .toLocaleString()}
            歩で目標達成！
          </p>
        )}

        <button
          style={buttonStyle}
          onClick={onRecordClick}
        >
          歩数を記録する
        </button>
      </div>

      <div style={cardStyle}>
        <h3>🔥 継続記録</h3>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px',
          }}
        >
          <div
            style={{
              backgroundColor: '#fff3e4',
              padding: '15px',
              borderRadius: '12px',
              textAlign: 'center',
            }}
          >
            <p>現在の連続記録</p>

            <h1 style={{ color: '#f59b45' }}>
              {streak}日
            </h1>
          </div>

          <div
            style={{
              backgroundColor: '#e8f7e8',
              padding: '15px',
              borderRadius: '12px',
              textAlign: 'center',
            }}
          >
            <p>最高連続記録</p>

            <h1 style={{ color: '#2e8b57' }}>
              {longestStreak}日
            </h1>
          </div>
        </div>
      </div>

      <div style={cardStyle}>
        <h3>📅 直近7日間の記録</h3>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(7, minmax(0, 1fr))',
            gap: '5px',
          }}
        >
          {calendar.map((day) => (
            <div
              key={day.date}
              style={{
                textAlign: 'center',
                padding: '10px 2px',
                borderRadius: '10px',
                backgroundColor: day.recorded
                  ? '#d8f3dc'
                  : '#f2f2f2',
                border: day.isToday
                  ? '2px solid #315b8a'
                  : '2px solid transparent',
              }}
            >
              <small>{day.weekday}</small>

              <p>{day.day}</p>

              <span>
                {day.recorded ? '✅' : '－'}
              </span>
            </div>
          ))}
        </div>

        <p style={{ fontSize: '13px' }}>
          1歩以上記録した日にチェックが付きます。
        </p>
      </div>

      <div style={cardStyle}>
        <h3>🏆 これまでの運動記録</h3>

        <p>累計歩数</p>

        <h1 style={{ color: '#315b8a' }}>
          {totalSteps.toLocaleString()} 歩
        </h1>

        <p>
          記録した日数：{recordedDays}日
        </p>

        <button
          style={buttonStyle}
          onClick={onHistoryClick}
        >
          運動履歴を見る
        </button>
      </div>

      <div style={cardStyle}>
        <h3>⚙️ アプリ設定</h3>

        <button
          style={buttonStyle}
          onClick={onSettingsClick}
        >
          設定画面を開く
        </button>
      </div>

      <div style={cardStyle}>
        <h3>🛠️ 開発用テスト</h3>

        <button
          style={buttonStyle}
          onClick={onTestGrowth}
        >
          キャラクター成長テスト
        </button>
      </div>
    </div>
  )
}

export default Home