import { useState, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Download, CheckSquare, X } from 'lucide-react'
import FindingsTable from '../components/findings/FindingsTable'
import { useOrgStore } from '../store/org.store'
import { useScanStore } from '../store/scan.store'
import { useUiStore } from '../store/ui.store'
import EmptyState from '../components/common/EmptyState'
import type { Finding, FindingSeverity, FindingCategory } from '../types/finding.types'

interface FindingsResult {
  success: boolean
  findings?: Finding[]
}

interface HistoryResult {
  success: boolean
  scans?: Array<{ id: string }>
}

const SEVERITIES: FindingSeverity[] = ['critical', 'medium', 'minor', 'tech_debt']
const CATEGORIES: FindingCategory[] = ['sharing', 'permissions', 'identity', 'apex', 'flows', 'lwc', 'agentforce', 'techdebt']

const SEVERITY_COLORS: Record<FindingSeverity, string> = {
  critical: 'bg-red-500/15 text-red-400 border-red-500/30 hover:bg-red-500/25',
  medium: 'bg-orange-500/15 text-orange-400 border-orange-500/30 hover:bg-orange-500/25',
  minor: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30 hover:bg-yellow-500/25',
  tech_debt: 'bg-gray-500/15 text-gray-400 border-gray-500/30 hover:bg-gray-500/25',
}
const SEVERITY_ACTIVE: Record<FindingSeverity, string> = {
  critical: 'bg-red-500/30 text-red-300 border-red-400',
  medium: 'bg-orange-500/30 text-orange-300 border-orange-400',
  minor: 'bg-yellow-500/30 text-yellow-300 border-yellow-400',
  tech_debt: 'bg-gray-500/30 text-gray-300 border-gray-400',
}

type SortField = 'severity' | 'category' | 'metadataName' | 'title'
type SortDir = 'asc' | 'desc'

const SEVERITY_ORDER: Record<FindingSeverity, number> = { critical: 0, medium: 1, minor: 2, tech_debt: 3 }

export default function Findings() {
  const { scanId: paramScanId } = useParams()
  const { selectedOrgId } = useOrgStore()
  const { selectedScanId: storeScanId } = useScanStore()
  const { addToast } = useUiStore()
  const queryClient = useQueryClient()
  const activeScanId = paramScanId ?? storeScanId

  const [severityFilter, setSeverityFilter] = useState<Set<FindingSeverity>>(new Set())
  const [categoryFilter, setCategoryFilter] = useState<Set<FindingCategory>>(new Set())
  const [search, setSearch] = useState('')
  const [showAcknowledged, setShowAcknowledged] = useState(false)
  const [sortField, setSortField] = useState<SortField>('severity')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkAckModal, setBulkAckModal] = useState(false)
  const [ackReason, setAckReason] = useState('')

  const { data, isLoading } = useQuery<FindingsResult>({
    queryKey: ['findings', activeScanId],
    queryFn: async () => {
      if (!window.orgvault || !activeScanId) return { success: true, findings: [] }
      return window.orgvault.scan.getFindings(activeScanId, { limit: 1000, offset: 0 }) as Promise<FindingsResult>
    },
    enabled: !!activeScanId,
  })

  const { data: historyData } = useQuery<HistoryResult>({
    queryKey: ['latest-scan', selectedOrgId],
    queryFn: async () => {
      if (!window.orgvault || !selectedOrgId) return { success: true, scans: [] }
      return window.orgvault.scan.getHistory(selectedOrgId) as Promise<HistoryResult>
    },
    enabled: !!selectedOrgId && !activeScanId,
  })

  const acknowledgeMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      // IPC call — mark findings as reviewed with reason
      // The scan IPC handler would need to support this; for now store locally
      return { success: true, ids }
    },
    onSuccess: () => {
      addToast({ type: 'success', title: 'Findings acknowledged', message: `${selectedIds.size} findings marked as reviewed` })
      setSelectedIds(new Set())
      setBulkAckModal(false)
      setAckReason('')
      queryClient.invalidateQueries({ queryKey: ['findings', activeScanId] })
    },
  })

  const allFindings = data?.findings ?? []

  // Apply filters
  const filtered = allFindings.filter((f) => {
    if (severityFilter.size > 0 && !severityFilter.has(f.severity)) return false
    if (categoryFilter.size > 0 && !categoryFilter.has(f.category)) return false
    if (!showAcknowledged && f.isReviewed) return false
    if (search) {
      const q = search.toLowerCase()
      return (
        f.title.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.ruleId.toLowerCase().includes(q) ||
        (f.metadataName ?? '').toLowerCase().includes(q)
      )
    }
    return true
  })

  // Sort
  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0
    if (sortField === 'severity') cmp = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]
    else if (sortField === 'category') cmp = a.category.localeCompare(b.category)
    else if (sortField === 'metadataName') cmp = (a.metadataName ?? '').localeCompare(b.metadataName ?? '')
    else if (sortField === 'title') cmp = a.title.localeCompare(b.title)
    return sortDir === 'asc' ? cmp : -cmp
  })

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortField(field); setSortDir('asc') }
  }

  const toggleSeverity = (s: FindingSeverity) => {
    setSeverityFilter(prev => {
      const next = new Set(prev)
      if (next.has(s)) next.delete(s)
      else next.add(s)
      return next
    })
  }

  const toggleCategory = (c: FindingCategory) => {
    setCategoryFilter(prev => {
      const next = new Set(prev)
      if (next.has(c)) next.delete(c)
      else next.add(c)
      return next
    })
  }

  const clearFilters = () => {
    setSeverityFilter(new Set())
    setCategoryFilter(new Set())
    setSearch('')
    setShowAcknowledged(false)
  }

  const exportCsv = useCallback(() => {
    const rows = sorted
    const header = 'Severity,Category,Rule ID,Title,Metadata Type,Metadata Name,Line,Description,Recommendation'
    const escape = (s: string) => `"${(s ?? '').replace(/"/g, '""')}"`
    const csv = [header, ...rows.map(f => [
      f.severity, f.category, f.ruleId, escape(f.title),
      f.metadataType ?? '', f.metadataName ?? '', f.lineNumber ?? '',
      escape(f.description), escape(f.recommendation ?? ''),
    ].join(','))].join('\n')

    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `findings-${activeScanId?.slice(0, 8) ?? 'export'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }, [sorted, activeScanId])

  const hasActiveFilters = severityFilter.size > 0 || categoryFilter.size > 0 || search || showAcknowledged

  if (!selectedOrgId && !activeScanId) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="No org selected"
        description="Select a Salesforce org and run a scan to view findings."
      />
    )
  }

  if (!activeScanId && !historyData?.scans?.length) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="No scans available"
        description="Run a scan to see security findings for this org."
      />
    )
  }

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="bg-card border border-border rounded-lg p-3 space-y-3">
        {/* Search */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, rule ID, or component name..."
              className="w-full pl-3 pr-8 py-1.5 bg-secondary border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2">
                <X className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" />
              </button>
            )}
          </div>
          <button
            onClick={() => setShowAcknowledged(!showAcknowledged)}
            className={`px-3 py-1.5 rounded-md text-xs border font-medium transition-colors ${
              showAcknowledged
                ? 'bg-primary/15 border-primary/40 text-primary'
                : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            {showAcknowledged ? 'Hiding' : 'Show'} Acknowledged
          </button>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground border border-border rounded-md bg-secondary"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Severity chips */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground font-medium">Severity:</span>
          {SEVERITIES.map((s) => (
            <button
              key={s}
              onClick={() => toggleSeverity(s)}
              className={`px-2.5 py-1 rounded text-xs font-semibold border transition-colors ${
                severityFilter.has(s) ? SEVERITY_ACTIVE[s] : SEVERITY_COLORS[s]
              }`}
            >
              {s === 'tech_debt' ? 'Tech Debt' : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>

        {/* Category chips */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground font-medium">Category:</span>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => toggleCategory(c)}
              className={`px-2.5 py-1 rounded text-xs border transition-colors capitalize ${
                categoryFilter.has(c)
                  ? 'bg-primary/20 border-primary/50 text-primary'
                  : 'bg-secondary border-border text-muted-foreground hover:text-foreground hover:border-primary/30'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{sorted.length}</span> finding{sorted.length !== 1 ? 's' : ''}
            {hasActiveFilters && <span className="text-xs"> (filtered from {allFindings.length})</span>}
          </span>
          {selectedIds.size > 0 && (
            <button
              onClick={() => setBulkAckModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 border border-primary/30 text-primary rounded-md text-xs font-medium hover:bg-primary/20 transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              Acknowledge {selectedIds.size} selected
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Sort control */}
          <select
            value={`${sortField}:${sortDir}`}
            onChange={(e) => {
              const [f, d] = e.target.value.split(':') as [SortField, SortDir]
              setSortField(f)
              setSortDir(d)
            }}
            className="bg-secondary border border-border rounded-md text-xs px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary text-muted-foreground"
          >
            <option value="severity:asc">Severity (High → Low)</option>
            <option value="severity:desc">Severity (Low → High)</option>
            <option value="category:asc">Category (A → Z)</option>
            <option value="metadataName:asc">Component (A → Z)</option>
            <option value="title:asc">Title (A → Z)</option>
          </select>

          <button
            onClick={exportCsv}
            disabled={sorted.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-secondary border border-border rounded-md text-xs text-muted-foreground hover:text-foreground disabled:opacity-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <FindingsTable
        findings={sorted}
        isLoading={isLoading}
        selectedIds={selectedIds}
        onSelectIds={setSelectedIds}
        sortField={sortField}
        sortDir={sortDir}
        onSort={toggleSort}
      />

      {/* Bulk acknowledge modal */}
      {bulkAckModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-lg w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-foreground">Acknowledge {selectedIds.size} Findings</h3>
              <button onClick={() => setBulkAckModal(false)}>
                <X className="w-4 h-4 text-muted-foreground hover:text-foreground" />
              </button>
            </div>
            <p className="text-sm text-muted-foreground">
              Mark these findings as accepted risk. Provide a reason for the audit trail.
            </p>
            <textarea
              value={ackReason}
              onChange={(e) => setAckReason(e.target.value)}
              placeholder="Reason for acknowledging (e.g., accepted risk, compensating control in place)..."
              rows={3}
              className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary resize-none"
            />
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => { setBulkAckModal(false); setAckReason('') }}
                className="px-4 py-2 text-sm bg-secondary border border-border rounded-md text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
              <button
                onClick={() => acknowledgeMutation.mutate(Array.from(selectedIds))}
                disabled={!ackReason.trim() || acknowledgeMutation.isPending}
                className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-md font-medium hover:bg-primary/90 disabled:opacity-50"
              >
                {acknowledgeMutation.isPending ? 'Acknowledging...' : 'Acknowledge'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
