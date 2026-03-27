import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'
import { riskScoreToLevel, riskScoreToColor } from '../../lib/utils'

interface RiskScoreGaugeProps {
  score: number
}

export default function RiskScoreGauge({ score }: RiskScoreGaugeProps) {
  const clamped = Math.max(0, Math.min(100, score))
  const data = [
    { value: clamped },
    { value: 100 - clamped },
  ]

  const level = riskScoreToLevel(clamped)
  const colorClass = riskScoreToColor(clamped)

  const fillColor =
    clamped >= 75 ? '#ef4444' :
    clamped >= 50 ? '#f97316' :
    clamped >= 25 ? '#eab308' :
    '#22c55e'

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-32 h-16 overflow-hidden">
        <ResponsiveContainer width="100%" height={128}>
          <PieChart>
            <Pie
              data={data}
              startAngle={180}
              endAngle={0}
              innerRadius={40}
              outerRadius={60}
              dataKey="value"
              strokeWidth={0}
            >
              <Cell fill={fillColor} />
              <Cell fill="hsl(var(--secondary))" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <p className={`text-3xl font-bold mt-1 ${colorClass}`}>{clamped}</p>
      <p className={`text-sm font-medium ${colorClass}`}>{level} Risk</p>
    </div>
  )
}
