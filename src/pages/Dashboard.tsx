import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Play, Shield, AlertTriangle, Wrench, Building2, TrendingUp, Clock, FileText } from 'lucide-react'
import { useOrgStore } from '../store/org.store'
import { useUiStore } from '../store/ui.store'
import { useScanStore } from '../store/scan.store'
import RiskScoreGauge from '../components/charts/RiskScoreGauge'
import FindingsByCategory from '../components/charts/FindingsByCategory'
import ScanTrendLine from '../components/charts/ScanTrendLine'
import ScanProgress from '../components/scan/ScanProgress'
import EmptyState from '../components/common/EmptyState'
import FindingBadge from '../components/findings/FindingBadge'
import type { Scan } from '../types/scan.types'
import type { Finding } from '../types/finding.types'

interface ScanHistoryResult {
  success: boolean
  scans?: Scan[]
}

interface FindingsResult {
  success: boolean
  findings?: Finding[]
}

function gradeFromScore(score: number): { grade: string; color: string } {
  if (score <= 10) return { grade: 'A', color: 'text-green-400' }
  if (score <= 25) return { grade: 'B', color: 'text-green-400' }
  if (score <= 50) return { grade: 'C', color: 'text-yellow-400' }
  if (score <= 75) return { grade: 'D', color: 'text-orange-400' }
  return { grade: 'F', color: 'text-red-400' }
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { selectedOrgId, orgs } = useOrgStore()
  const { setNewScanModalOpen, setConnectOrgModalOpen } = useUiStore()
  const { isScanning, currentProgress } = useScanStore()

  const selectedOrg = orgs.find((o) => o.id === selectedOrgId)

  const { data: historyData } = useQuery<ScanHistoryResult>({
    queryKey: ['scan-history', selectedOrgId],
    queryFn: async () => {
      if (!window.orgvault || !selectedOrgId) return { success: true, scans: [] }
      return window.orgvault.scan.getHistory(selectedOrgId) as Promise<ScanHistoryResult>
    },
    enabled: !!selectedOrgId,
    refetchInterval: isScanning ? 5000 : false,
  })

  const scans = historyData?.scans ?? []
  const latestScan = scans[0] ?? null

  const { data: findingsData } = useQuery<FindingsResult>({
    queryKey: ['top-critical-findings', latestScan?.id],
    queryFn: async () => {
      if (!window.orgvault || !latestScan?.id) return { success: true, findings: [] }
      return window.orgvault.scan.getFindings(latestScan.id, {
        severity: 'critical',
        limit: 5,
        offset: 0,
      }) as Promise<FindingsResult>
    },
    enabled: !!latestScan?.id,
  })

  const topCritical = findingsData?.findings ?? []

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

  const score = latestScan?.riskScore ?? 0
  const { grade, color: gradeColor } = gradeFromScore(score)

  return (
    <div className="space-y-5">
      {/* Active scan progress banner */}
      {isScanning && currentProgress && (
        <div className="bg-primary/10 border border-primary/30 rounded-lg p-4">
          <ScanProgress progress={currentProgress} />
        </div>
      )}

      {/* 3-column grid */}
      <div className="grid grid-cols-[280px_1fr_280px] gap-5 items-start">
        {/* ─── LEFT COLUMN: Org info + Risk gauge ─── */}
        <div className="space-y-4">
          {/* Org card */}
          <div className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center gap-2 mb-1">
              <Building2 className="w-4 h-4 text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Connected Org</span>
            </div>
            <p className="font-semibold text-foreground text-sm truncate">{selectedOrg?.name ?? 'Unknown'}</p>
            <p className="text-xs text-muted-foreground truncate mt-0.5">{selectedOrg?.instanceUrl}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs px-2 py-0.5 bg-secondary rounded-full text-muted-foreground capitalize">
                {selectedOrg?.orgType ?? 'unknown'}
              </span>
              <span className="text-xs px-2 py-0.5 bg-green-500/10 text-green-400 rounded-full">Connected</span>
            </div>
          </div>

          {/* Risk score gauge */}
          <div className="bg-card border border-border rounded-lg p-5">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-4">Risk Score</p>
            {latestScan ? (
              <>
                <RiskScoreGauge score={score} size="lg" />
                <div className="flex items-center justify-between mt-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Grade</p>
                    <p className={`text-2xl font-bold ${gradeColor}`}>{grade}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Last Scan</p>
                    <p className="text-xs text-foreground">
                      {latestScan.startedAt
                        ? new Date(latestScan.startedAt).toLocaleDateString()
                        : '—'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {latestScan.startedAt
                        ? new Date(latestScan.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : ''}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center py-6 text-muted-foreground">
                <Shield className="w-10 h-10 mb-2 opacity-30" />
                <p className="text-sm">No scan data</p>
              </div>
            )}
          </div>

          {/* Run scan button */}
          <button
            onClick={() => setNewScanModalOpen(true)}
            disabled={isScanning}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {isScanning ? (
              <>
                <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                Scanning...
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Run Security Scan
              </>
            )}
          </button>

          {latestScan && (
            <button
              onClick={() => navigate(`/report/${latestScan.id}`)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-secondary border border-border text-foreground rounded-lg text-sm font-medium hover:bg-accent transition-colors"
            >
              <FileText className="w-4 h-4" />
              Generate Report
            </button>
          )}
        </div>

        {/* ─── CENTER COLUMN: Stats + Charts ─── */}
        <div className="space-y-4">
          {latestScan ? (
            <>
              {/* Severity stat cards */}
              <div className="grid grid-cols-4 gap-3">
                <StatCard
                  label="Critical"
                  value={latestScan.criticalCount}
                  color="text-red-400"
                  bg="bg-red-500/10 border-red-500/20"
                  icon={<div className="w-2 h-2 rounded-full bg-red-400" />}
                />
                <StatCard
                  label="Medium"
                  value={latestScan.mediumCount}
                  color="text-orange-400"
                  bg="bg-orange-500/10 border-orange-500/20"
                  icon={<div className="w-2 h-2 rounded-full bg-orange-400" />}
                />
                <StatCard
                  label="Minor"
                  value={latestScan.minorCount}
                  color="text-yellow-400"
                  bg="bg-yellow-500/10 border-yellow-500/20"
                  icon={<div className="w-2 h-2 rounded-full bg-yellow-400" />}
                />
                <StatCard
                  label="Tech Debt"
                  value={latestScan.techDebtCount}
                  color="text-gray-400"
                  bg="bg-gray-500/10 border-gray-500/20"
                  icon={<Wrench className="w-3 h-3 text-gray-400" />}
                />
              </div>

              {/* Findings by category */}
              <div className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-medium text-foreground">Findings by Category</h3>
                  <button
                    onClick={() => navigate(`/findings/${latestScan.id}`)}
                    className="text-xs text-primary hover:underline"
                  >
                    View all →
                  </button>
                </div>
                <FindingsByCategory scanId={latestScan.id} />
              </div>

              {/* Scan trend */}
              <div className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-medium text-foreground">Risk Score Trend</h3>
                  <span className="text-xs text-muted-foreground">{scans.length} scans</span>
                </div>
                <ScanTrendLine scans={scans.slice(0, 12).reverse()} />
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

        {/* ─── RIGHT COLUMN: Top findings + Debt score ─── */}
        <div className="space-y-4">
          {/* Top 5 critical findings */}
          <div className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-foreground">Top Critical Findings</h3>
              {topCritical.length > 0 && (
                <button
                  onClick={() => navigate(`/findings/${latestScan?.id}`)}
                  className="text-xs text-primary hover:underline"
                >
                  All →
                </button>
              )}
            </div>

            {topCritical.length === 0 ? (
              <div className="flex flex-col items-center py-6 text-muted-foreground">
                <Shield className="w-8 h-8 mb-2 opacity-30 text-green-400" />
                <p className="text-xs text-green-400 font-medium">No critical findings</p>
              </div>
            ) : (
              <div className="space-y-2">
                {topCritical.map((finding) => (
                  <div
                    key={finding.id}
                    onClick={() => navigate(`/findings/${latestScan?.id}`)}
                    className="p-2.5 rounded-md bg-red-500/5 border border-red-500/20 cursor-pointer hover:bg-red-500/10 transition-colors"
                  >
                    <p className="text-xs font-medium text-foreground truncate">{finding.title}</p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {finding.metadataName ?? finding.category}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Technical debt score */}
          {latestScan && (
            <div className="bg-card border border-border rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <Wrench className="w-4 h-4 text-muted-foreground" />
                <h3 className="text-sm font-medium text-foreground">Technical Debt</h3>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-2xl font-bold text-gray-400">{latestScan.techDebtCount}</p>
                  <p className="text-xs text-muted-foreground">debt items</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-foreground">{latestScan.totalFindings}</p>
                  <p className="text-xs text-muted-foreground">total findings</p>
                </div>
              </div>
              {latestScan.totalFindings > 0 && (
                <div className="mt-3 h-1.5 bg-secondary rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gray-500 rounded-full"
                    style={{ width: `${Math.min(100, (latestScan.techDebtCount / latestScan.totalFindings) * 100)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Recent scan history */}
          <div className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-foreground">Recent Scans</h3>
              <button onClick={() => navigate('/scan-history')} className="text-xs text-primary hover:underline">
                All →
              </button>
            </div>
            {scans.length === 0 ? (
              <div className="flex items-center gap-2 py-3 text-muted-foreground">
                <Clock className="w-4 h-4" />
                <span className="text-xs">No scan history</span>
              </div>
            ) : (
              <div className="space-y-2">
                {scans.slice(0, 4).map((scan) => (
                  <div
                    key={scan.id}
                    onClick={() => navigate(`/findings/${scan.id}`)}
                    className="flex items-center justify-between p-2 rounded-md hover:bg-accent cursor-pointer transition-colors"
                  >
                    <div>
                      <p className="text-xs text-foreground">
                        {scan.startedAt ? new Date(scan.startedAt).toLocaleDateString() : 'Unknown'}
                      </p>
                      <p className="text-xs text-muted-foreground">{scan.totalFindings} findings</p>
                    </div>
                    {scan.status === 'completed' && (
                      <FindingBadge
                        severity={scan.criticalCount > 0 ? 'critical' : scan.mediumCount > 0 ? 'medium' : 'minor'}
                        className="text-xs"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Total findings summary bar */}
      {latestScan && latestScan.totalFindings > 0 && (
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground">Finding Distribution</span>
            </div>
            <span className="text-sm font-bold text-foreground">{latestScan.totalFindings} total</span>
          </div>
          <div className="flex h-2 rounded-full overflow-hidden gap-0.5">
            {latestScan.criticalCount > 0 && (
              <div
                className="bg-red-500 rounded-l-full transition-all"
                style={{ width: `${(latestScan.criticalCount / latestScan.totalFindings) * 100}%` }}
                title={`${latestScan.criticalCount} critical`}
              />
            )}
            {latestScan.mediumCount > 0 && (
              <div
                className="bg-orange-500 transition-all"
                style={{ width: `${(latestScan.mediumCount / latestScan.totalFindings) * 100}%` }}
                title={`${latestScan.mediumCount} medium`}
              />
            )}
            {latestScan.minorCount > 0 && (
              <div
                className="bg-yellow-500 transition-all"
                style={{ width: `${(latestScan.minorCount / latestScan.totalFindings) * 100}%` }}
                title={`${latestScan.minorCount} minor`}
              />
            )}
            {latestScan.techDebtCount > 0 && (
              <div
                className="bg-gray-500 rounded-r-full transition-all"
                style={{ width: `${(latestScan.techDebtCount / latestScan.totalFindings) * 100}%` }}
                title={`${latestScan.techDebtCount} tech debt`}
              />
            )}
          </div>
          <div className="flex items-center gap-4 mt-2">
            <LegendItem color="bg-red-500" label="Critical" count={latestScan.criticalCount} />
            <LegendItem color="bg-orange-500" label="Medium" count={latestScan.mediumCount} />
            <LegendItem color="bg-yellow-500" label="Minor" count={latestScan.minorCount} />
            <LegendItem color="bg-gray-500" label="Tech Debt" count={latestScan.techDebtCount} />
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({
  label, value, color, bg, icon,
}: {
  label: string
  value: number
  color: string
  bg: string
  icon: React.ReactNode
}) {
  return (
    <div className={`rounded-lg border p-3 ${bg}`}>
      <div className="flex items-center gap-1.5 mb-2">
        {icon}
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
    </div>
  )
}

function LegendItem({ color, label, count }: { color: string; label: string; count: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className={`w-2.5 h-2.5 rounded-sm ${color}`} />
      <span className="text-xs text-muted-foreground">{label}: <span className="text-foreground font-medium">{count}</span></span>
    </div>
  )
}
