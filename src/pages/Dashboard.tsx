import { useQuery } from '@tanstack/react-query'
import { Shield, AlertTriangle, CheckCircle, TrendingUp, Play, Building2 } from 'lucide-react'
import { useOrgStore } from '../store/org.store'
import { useUiStore } from '../store/ui.store'
import { useScanStore } from '../store/scan.store'
import RiskScoreGauge from '../components/charts/RiskScoreGauge'
import FindingsByCategory from '../components/charts/FindingsByCategory'
import ScanTrendLine from '../components/charts/ScanTrendLine'
import ScanSummaryCard from '../components/scan/ScanSummaryCard'
import EmptyState from '../components/common/EmptyState'
import type { Scan } from '../types/scan.types'

interface ScanHistoryResult {
  success: boolean
  scans?: Scan[]
}

export default function Dashboard() {
  const { selectedOrgId, orgs } = useOrgStore()
  const { setNewScanModalOpen, setConnectOrgModalOpen } = useUiStore()
  const { isScanning } = useScanStore()

  const selectedOrg = orgs.find((o) => o.id === selectedOrgId)

  const { data: historyData } = useQuery<ScanHistoryResult>({
    queryKey: ['scan-history', selectedOrgId],
    queryFn: async () => {
      if (!window.orgvault || !selectedOrgId) return { success: true, scans: [] }
      return window.orgvault.scan.getHistory(selectedOrgId) as Promise<ScanHistoryResult>
    },
    enabled: !!selectedOrgId,
  })

  const scans = historyData?.scans ?? []
  const latestScan = scans[0] ?? null

  if (!selectedOrgId) {
    return (
      <EmptyState
        icon={Building2}
        title="No org connected"
        description="Connect a Salesforce org to start scanning for security issues."
        action={{ label: 'Connect Org', onClick: () => setConnectOrgModalOpen(true) }}
      />
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">{selectedOrg?.name}</h2>
          <p className="text-sm text-muted-foreground">{selectedOrg?.instanceUrl}</p>
        </div>
        <button
          onClick={() => setNewScanModalOpen(true)}
          disabled={isScanning}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          <Play className="w-4 h-4" />
          {isScanning ? 'Scanning...' : 'Run Scan'}
        </button>
      </div>

      {latestScan ? (
        <>
          {/* Stats row */}
          <div className="grid grid-cols-4 gap-4">
            <StatCard
              icon={Shield}
              label="Risk Score"
              value={`${latestScan.riskScore}/100`}
              color={latestScan.riskScore >= 75 ? 'text-red-400' : latestScan.riskScore >= 40 ? 'text-orange-400' : 'text-green-400'}
            />
            <StatCard
              icon={AlertTriangle}
              label="Critical"
              value={String(latestScan.criticalCount)}
              color="text-red-400"
            />
            <StatCard
              icon={AlertTriangle}
              label="Medium"
              value={String(latestScan.mediumCount)}
              color="text-orange-400"
            />
            <StatCard
              icon={CheckCircle}
              label="Total Findings"
              value={String(latestScan.totalFindings)}
              color="text-foreground"
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-card border border-border rounded-lg p-4">
              <h3 className="text-sm font-medium text-muted-foreground mb-4">Risk Score</h3>
              <RiskScoreGauge score={latestScan.riskScore} />
            </div>
            <div className="bg-card border border-border rounded-lg p-4">
              <h3 className="text-sm font-medium text-muted-foreground mb-4">Findings by Category</h3>
              <FindingsByCategory scanId={latestScan.id} />
            </div>
            <div className="bg-card border border-border rounded-lg p-4">
              <h3 className="text-sm font-medium text-muted-foreground mb-4">Risk Trend</h3>
              <ScanTrendLine scans={scans.slice(0, 10).reverse()} />
            </div>
          </div>

          {/* Recent scans */}
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-3">Recent Scans</h3>
            <div className="space-y-2">
              {scans.slice(0, 5).map((scan) => (
                <ScanSummaryCard key={scan.id} scan={scan} />
              ))}
            </div>
          </div>
        </>
      ) : (
        <EmptyState
          icon={TrendingUp}
          title="No scans yet"
          description="Run your first scan to get a security overview of this org."
          action={{ label: 'Start Scan', onClick: () => setNewScanModalOpen(true) }}
        />
      )}
    </div>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ElementType
  label: string
  value: string
  color: string
}) {
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <div className="flex items-center gap-2 text-muted-foreground mb-2">
        <Icon className="w-4 h-4" />
        <span className="text-xs font-medium uppercase tracking-wider">{label}</span>
      </div>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
    </div>
  )
}
