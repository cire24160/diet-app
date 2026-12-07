import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'

type StepRecord = {
  date: string
  steps: number
}

type HistoryProps = {
  stepHistory: StepRecord[]
  goalSteps: number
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

function History({
  stepHistory,
  goalSteps,
}: HistoryProps) {
  const sortedHistory = [...stepHistory].sort(
    (a, b) => b.date.localeCompare(a.date)
  )

  const today = new Date()

  const dates = Array.from(
    { length: 7 },
    (_, i) =>
      formatDate(
        new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate() - 6 + i
        )
      )
  )

  const recentHistory = sortedHistory.filter(
    (record) => dates.includes(record.date)
  )

  const chartData = dates.map((date) => ({
    date: date.slice(5).replace('-', '/'),
    steps:
      recentHistory.find(
        (record) => record.date === date
      )?.steps ?? null,
  }))

  const totalSteps = recentHistory.reduce(
    (total, record) => total + record.steps,
    0
  )

  const averageSteps =
    recentHistory.length > 0
      ? Math.round(
          totalSteps / recentHistory.length
        )
      : 0

  const achievedDays = recentHistory.filter(
    (record) => record.steps >= goalSteps
  ).length

  const summaryStyle = {
    flex: 1,
    backgroundColor: '#fff3e4',
    padding: '15px',
    borderRadius: '12px',
    textAlign: 'center' as const,
  }

  return (
    <div className="card">
      <h2>📊 運動履歴</h2>
      <p>これまでの歩数記録</p>

      <div
        style={{
          display: 'flex',
          gap: '10px',
          marginBottom: '20px',
        }}
      >
        <div style={summaryStyle}>
          <p>🚶 平均歩数</p>
          <h2 style={{ color: '#f59b45' }}>
            {averageSteps.toLocaleString()}歩
          </h2>
          <small>直近7日間の記録がある日</small>
        </div>

        <div style={summaryStyle}>
          <p>🏆 目標達成日数</p>
          <h2 style={{ color: '#f59b45' }}>
            {achievedDays}日
          </h2>
          <small>直近7日間</small>
        </div>
      </div>

      <p>
        🎯 現在の目標：
        {goalSteps.toLocaleString()}歩
      </p>

      <h3>📈 直近7日間の歩数グラフ</h3>

      {recentHistory.length === 0 && (
        <p>直近7日間の運動記録がありません。</p>
      )}

      <div
        style={{
          width: '100%',
          height: '300px',
        }}
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
        >
          <BarChart data={chartData}>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis dataKey="date" />

            <YAxis allowDecimals={false} />

            <Tooltip cursor={false} />

            <ReferenceLine
              y={goalSteps}
              stroke="#2e8b57"
              strokeDasharray="5 4"
              ifOverflow="extendDomain"
            />

            <Bar
              dataKey="steps"
              fill="#f59b45"
              name="歩数"
              maxBarSize={45}
              radius={[5, 5, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p style={{ color: '#2e8b57' }}>
        緑の点線：目標歩数
      </p>

      <h3>📅 日付ごとの記録</h3>

      {sortedHistory.length === 0 ? (
        <p>まだ運動記録がありません。</p>
      ) : (
        sortedHistory.map((record) => {
          const isAchieved =
            record.steps >= goalSteps

          return (
            <div
              key={record.date}
              style={{
                backgroundColor: isAchieved
                  ? '#e8f7e8'
                  : '#fff3e4',
                padding: '15px',
                marginBottom: '10px',
                borderRadius: '10px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <span>📅 {record.date}</span>

              <div>
                <strong>
                  🚶 {record.steps.toLocaleString()}歩
                </strong>

                {isAchieved && (
                  <span
                    style={{
                      color: '#2e8b57',
                      marginLeft: '10px',
                      fontWeight: 'bold',
                    }}
                  >
                    🏆 達成！
                  </span>
                )}
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}

export default History