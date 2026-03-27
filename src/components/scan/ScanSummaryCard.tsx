import { useNavigate } from 'react-router-dom'
import { CheckCircle2, XCircle, Clock, ChevronRight } from 'lucide-react'
import { useScanStore } from '../../store/scan.store'
import { riskScoreToColor } from '../../lib/utils'
import type { Scan } from '../../types/scan.types'

const statusIcons = {
  completed: CheckCircle2,
  failed: XCircle,
  running: Clock,
  pending: Clock,
  cancelled: XCircle,
}

const statusColors = {
  completed: 'text-green-400',
  failed: 'text-red-400',
  running: 'text-blue-400',
  pending: 'text-yellow-400',
  cancelled: 'text-gray-400',
}

export default function ScanSummaryCard({ scan }: { scan: Scan }) {
  const navigate = useNavigate()
  const { selectScan } = useScanStore()

  const Icon = statusIcons[scan.status] ?? Clock
  const color = statusColors[scan.status] ?? 'text-muted-foreground'

  const handleClick = () => {
    selectScan(scan.id)
    navigate(`/findings/${scan.id}`)
  }

  return (
    <button
      onClick={handleClick}
      className="w-full flex items-center gap-4 p-3 bg-card border border-border rounded-lg hover:border-primary/50 transition-colors text-left"
    >
      <Icon className={`w-4 h-4 ${color} shrink-0`} />

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground">
          {scan.startedAt ? new Date(scan.startedAt).toLocaleString() : `Scan ${scan.id.slice(0, 8)}`}
        </p>
        <p className="text-xs text-muted-foreground">
          {scan.totalFindings} finding{scan.totalFindings !== 1 ? 's' : ''}
          {scan.criticalCount > 0 && ` · ${scan.criticalCount} critical`}
        </p>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {scan.status === 'completed' && (
          <div className="text-right">
            <p className={`text-sm font-bold ${riskScoreToColor(scan.riskScore)}`}>
              {scan.riskScore}
            </p>
            <p className="text-xs text-muted-foreground">risk</p>
          </div>
        )}
        <ChevronRight className="w-4 h-4 text-muted-foreground" />
      </div>
    </button>
  )
}
