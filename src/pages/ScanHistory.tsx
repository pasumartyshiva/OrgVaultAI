import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { History, CheckCircle2, XCircle, Clock, AlertTriangle } from 'lucide-react'
import { useOrgStore } from '../store/org.store'
import { useScanStore } from '../store/scan.store'
import EmptyState from '../components/common/EmptyState'
import ScanProgress from '../components/scan/ScanProgress'
import type { Scan } from '../types/scan.types'

interface HistoryResult {
  success: boolean
  scans?: Scan[]
}

const statusIcon: Record<string, React.ElementType> = {
  completed: CheckCircle2,
  failed: XCircle,
  running: Clock,
  pending: Clock,
  cancelled: XCircle,
}

const statusColor: Record<string, string> = {
  completed: 'text-green-400',
  failed: 'text-red-400',
  running: 'text-blue-400',
  pending: 'text-yellow-400',
  cancelled: 'text-gray-400',
}

export default function ScanHistory() {
  const navigate = useNavigate()
  const { selectedOrgId } = useOrgStore()
  const { isScanning, currentProgress, selectScan } = useScanStore()

  const { data, isLoading } = useQuery<HistoryResult>({
    queryKey: ['scan-history', selectedOrgId],
    queryFn: async () => {
      if (!window.orgvault) return { success: true, scans: [] }
      return window.orgvault.scan.getHistory(selectedOrgId ?? undefined) as Promise<HistoryResult>
    },
    refetchInterval: isScanning ? 5000 : false,
  })

  const scans = data?.scans ?? []

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Scan History</h2>
        <span className="text-sm text-muted-foreground">{scans.length} scans</span>
      </div>

      {isScanning && currentProgress && (
        <div className="bg-card border border-primary/30 rounded-lg p-4">
          <ScanProgress progress={currentProgress} />
        </div>
      )}

      {scans.length === 0 ? (
        <EmptyState
          icon={History}
          title="No scan history"
          description="Your completed scans will appear here."
        />
      ) : (
        <div className="space-y-2">
          {scans.map((scan) => {
            const StatusIcon = statusIcon[scan.status] ?? Clock

            return (
              <div
                key={scan.id}
                onClick={() => {
                  selectScan(scan.id)
                  navigate(`/findings/${scan.id}`)
                }}
                className="bg-card border border-border rounded-lg p-4 hover:border-primary/50 cursor-pointer transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <StatusIcon className={`w-4 h-4 shrink-0 ${statusColor[scan.status] ?? 'text-muted-foreground'}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        Scan {scan.id.slice(0, 8)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {scan.startedAt ? new Date(scan.startedAt).toLocaleString() : 'Not started'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 shrink-0">
                    {scan.status === 'completed' && (
                      <>
                        <div className="text-center">
                          <p className="text-lg font-bold text-red-400">{scan.criticalCount}</p>
                          <p className="text-xs text-muted-foreground">Critical</p>
                        </div>
                        <div className="text-center">
                          <p className="text-lg font-bold text-orange-400">{scan.mediumCount}</p>
                          <p className="text-xs text-muted-foreground">Medium</p>
                        </div>
                        <div className="text-center">
                          <p className="text-lg font-bold text-foreground">{scan.totalFindings}</p>
                          <p className="text-xs text-muted-foreground">Total</p>
                        </div>
                        <div className="text-center">
                          <p className={`text-lg font-bold ${scan.riskScore >= 75 ? 'text-red-400' : scan.riskScore >= 40 ? 'text-orange-400' : 'text-green-400'}`}>
                            {scan.riskScore}
                          </p>
                          <p className="text-xs text-muted-foreground">Risk</p>
                        </div>
                      </>
                    )}
                    {scan.status === 'running' && currentProgress && (
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full transition-all"
                            style={{ width: `${currentProgress.progress}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground">{currentProgress.progress}%</span>
                      </div>
                    )}
                    {scan.status === 'failed' && (
                      <div className="flex items-center gap-1 text-red-400">
                        <AlertTriangle className="w-4 h-4" />
                        <span className="text-xs">Failed</span>
                      </div>
                    )}
                  </div>
                </div>

                {scan.scanTypes && (
                  <div className="flex gap-1 mt-3 flex-wrap">
                    {(typeof scan.scanTypes === 'string'
                      ? JSON.parse(scan.scanTypes)
                      : scan.scanTypes
                    ).map((t: string) => (
                      <span key={t} className="text-xs px-2 py-0.5 bg-secondary rounded-full text-muted-foreground capitalize">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
