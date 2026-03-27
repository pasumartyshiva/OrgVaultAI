import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'
import { riskScoreToLevel, riskScoreToColor } from '../../lib/utils'

interface RiskScoreGaugeProps {
  score: number
  size?: 'sm' | 'md' | 'lg'
}

export default function RiskScoreGauge({ score, size = 'md' }: RiskScoreGaugeProps) {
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

  const dims = { sm: { h: 60, chartH: 96, ir: 24, or: 38, text: 'text-xl', sub: 'text-xs' },
                  md: { h: 72, chartH: 120, ir: 32, or: 48, text: 'text-2xl', sub: 'text-xs' },
                  lg: { h: 96, chartH: 160, ir: 44, or: 64, text: 'text-4xl', sub: 'text-sm' } }
  const d = dims[size]

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full overflow-hidden" style={{ height: d.h }}>
        <ResponsiveContainer width="100%" height={d.chartH}>
          <PieChart>
            <Pie
              data={data}
              startAngle={180}
              endAngle={0}
              innerRadius={d.ir}
              outerRadius={d.or}
              dataKey="value"
              strokeWidth={0}
              paddingAngle={1}
            >
              <Cell fill={fillColor} />
              <Cell fill="hsl(var(--secondary))" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <p className={`font-bold -mt-1 ${d.text} ${colorClass}`}>{clamped}</p>
      <p className={`font-medium ${d.sub} ${colorClass}`}>{level} Risk</p>
    </div>
  )
}
