import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts'
import type { Scan } from '../../types/scan.types'

interface ScanTrendLineProps {
  scans: Scan[]
}

export default function ScanTrendLine({ scans }: ScanTrendLineProps) {
  const data = scans.map((scan) => ({
    date: scan.startedAt ? new Date(scan.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '?',
    risk: scan.riskScore,
    critical: scan.criticalCount,
  }))

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">
        No trend data
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={140}>
      <LineChart data={data} margin={{ top: 4, right: 4, bottom: 4, left: -20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
        <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
        <Tooltip
          contentStyle={{
            backgroundColor: 'hsl(var(--card))',
            border: '1px solid hsl(var(--border))',
            borderRadius: '6px',
            fontSize: 12,
          }}
        />
        <Line type="monotone" dataKey="risk" stroke="#6272f1" strokeWidth={2} dot={{ r: 3, fill: '#6272f1' }} name="Risk Score" />
        <Line type="monotone" dataKey="critical" stroke="#ef4444" strokeWidth={2} dot={{ r: 3, fill: '#ef4444' }} name="Critical" />
      </LineChart>
    </ResponsiveContainer>
  )
}
