import { useQuery } from '@tanstack/react-query'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts'

const CATEGORY_COLORS: Record<string, string> = {
  sharing: '#6272f1',
  permissions: '#ef4444',
  identity: '#f97316',
  apex: '#eab308',
  flows: '#22c55e',
  lwc: '#06b6d4',
  agentforce: '#a855f7',
  techdebt: '#6b7280',
}

interface CategoryCount {
  category: string
  count: number
}

interface SummaryResult {
  success: boolean
  categoryBreakdown?: Array<{ category: string; severity: string; count: number }>
}

export default function FindingsByCategory({ scanId }: { scanId: string }) {
  const { data } = useQuery<SummaryResult>({
    queryKey: ['scan-summary', scanId],
    queryFn: async () => {
      if (!window.orgvault) return { success: true, categoryBreakdown: [] }
      return window.orgvault.scan.getSummary(scanId) as Promise<SummaryResult>
    },
    enabled: !!scanId,
  })

  const categoryTotals = (data?.categoryBreakdown ?? []).reduce<Record<string, number>>(
    (acc, row) => {
      acc[row.category] = (acc[row.category] ?? 0) + row.count
      return acc
    },
    {}
  )

  const chartData: CategoryCount[] = Object.entries(categoryTotals).map(([category, count]) => ({
    category,
    count,
  }))

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">
        No data
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={160}>
      <PieChart>
        <Pie data={chartData} dataKey="count" nameKey="category" cx="50%" cy="50%" outerRadius={60} strokeWidth={0}>
          {chartData.map((entry) => (
            <Cell key={entry.category} fill={CATEGORY_COLORS[entry.category] ?? '#6b7280'} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '6px', fontSize: 12 }}
          formatter={(value: number, name: string) => [value, name]}
        />
      </PieChart>
    </ResponsiveContainer>
  )
}
