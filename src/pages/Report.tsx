import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { FileText, Download, FolderOpen, AlertTriangle } from 'lucide-react'
import { useOrgStore } from '../store/org.store'
import { useUiStore } from '../store/ui.store'
import EmptyState from '../components/common/EmptyState'
import type { ReportType } from '../types/report.types'
import type { Scan } from '../types/scan.types'

interface HistoryResult {
  success: boolean
  scans?: Scan[]
}

interface GenerateResult {
  success: boolean
  outputPath?: string
  error?: string
  message?: string
}

export default function Report() {
  const { scanId: paramScanId } = useParams()
  const { selectedOrgId } = useOrgStore()
  const { addToast } = useUiStore()
  const [selectedScanId, setSelectedScanId] = useState(paramScanId ?? '')
  const [reportType, setReportType] = useState<ReportType>('executive')
  const [lastOutput, setLastOutput] = useState<string | null>(null)

  const { data: historyData } = useQuery<HistoryResult>({
    queryKey: ['scan-history', selectedOrgId],
    queryFn: async () => {
      if (!window.orgvault || !selectedOrgId) return { success: true, scans: [] }
      return window.orgvault.scan.getHistory(selectedOrgId) as Promise<HistoryResult>
    },
    enabled: !!selectedOrgId,
  })

  const scans = historyData?.scans?.filter((s) => s.status === 'completed') ?? []

  const generateMutation = useMutation({
    mutationFn: async () => {
      if (!window.orgvault) throw new Error('Not running in Electron')
      return window.orgvault.report.generatePdf({
        scanId: selectedScanId,
        reportType,
      }) as Promise<GenerateResult>
    },
    onSuccess: (result) => {
      const r = result as GenerateResult
      if (r.success) {
        setLastOutput(r.outputPath ?? null)
        addToast({ type: 'success', title: 'Report generated', message: r.message })
      } else {
        addToast({ type: 'error', title: 'Report generation failed', message: r.error })
      }
    },
    onError: (err: Error) => addToast({ type: 'error', title: 'Error', message: err.message }),
  })

  const exportJsonMutation = useMutation({
    mutationFn: async () => {
      if (!window.orgvault) throw new Error('Not running in Electron')
      return window.orgvault.report.exportJson({ scanId: selectedScanId }) as Promise<GenerateResult>
    },
    onSuccess: (result) => {
      const r = result as GenerateResult
      if (r.success) {
        addToast({ type: 'success', title: 'JSON exported', message: r.outputPath })
      }
    },
  })

  if (!selectedOrgId && !paramScanId) {
    return (
      <EmptyState
        icon={FileText}
        title="No org selected"
        description="Select an org and complete a scan to generate reports."
      />
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <h2 className="text-lg font-semibold text-foreground">Generate Report</h2>

      {/* Scan selection */}
      <div className="bg-card border border-border rounded-lg p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-2">Select Scan</label>
          {scans.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground p-3 bg-secondary rounded-md">
              <AlertTriangle className="w-4 h-4" />
              No completed scans available. Run a scan first.
            </div>
          ) : (
            <select
              value={selectedScanId}
              onChange={(e) => setSelectedScanId(e.target.value)}
              className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="">Select a scan...</option>
              {scans.map((scan) => (
                <option key={scan.id} value={scan.id}>
                  {scan.startedAt ? new Date(scan.startedAt).toLocaleString() : scan.id.slice(0, 8)}
                  {' — '}Risk: {scan.riskScore} | {scan.totalFindings} findings
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Report type */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-2">Report Type</label>
          <div className="grid grid-cols-3 gap-2">
            {(['executive', 'technical', 'compliance'] as ReportType[]).map((type) => (
              <button
                key={type}
                onClick={() => setReportType(type)}
                className={`p-3 rounded-md border text-sm font-medium transition-colors capitalize ${
                  reportType === type
                    ? 'bg-primary/15 border-primary text-primary'
                    : 'bg-secondary border-border text-muted-foreground hover:text-foreground hover:border-primary/50'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            {reportType === 'executive' && 'High-level overview for management and stakeholders.'}
            {reportType === 'technical' && 'Detailed findings with code references and remediation steps.'}
            {reportType === 'compliance' && 'Mapped to compliance frameworks (SOC2, ISO 27001, etc.).'}
          </p>
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <button
            onClick={() => generateMutation.mutate()}
            disabled={!selectedScanId || generateMutation.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {generateMutation.isPending ? (
              <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            Generate PDF Report
          </button>

          <button
            onClick={() => exportJsonMutation.mutate()}
            disabled={!selectedScanId || exportJsonMutation.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-secondary border border-border text-foreground rounded-md text-sm font-medium hover:bg-accent disabled:opacity-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export JSON
          </button>
        </div>

        {/* Output path */}
        {lastOutput && (
          <div className="flex items-center gap-3 p-3 bg-green-500/10 border border-green-500/20 rounded-md">
            <FileText className="w-4 h-4 text-green-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-green-400 font-medium">Report saved</p>
              <p className="text-xs text-muted-foreground truncate font-mono">{lastOutput}</p>
            </div>
            <button
              onClick={() => window.orgvault?.report.openFolder(lastOutput)}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Open
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
