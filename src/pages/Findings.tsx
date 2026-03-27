import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Filter, Search } from 'lucide-react'
import FindingsTable from '../components/findings/FindingsTable'
import { useOrgStore } from '../store/org.store'
import { useScanStore } from '../store/scan.store'
import EmptyState from '../components/common/EmptyState'
import type { Finding, FindingFilter, FindingSeverity, FindingCategory } from '../types/finding.types'

interface FindingsResult {
  success: boolean
  findings?: Finding[]
}

interface HistoryResult {
  success: boolean
  scans?: Array<{ id: string }>
}

export default function Findings() {
  const { scanId: paramScanId } = useParams()
  const { selectedOrgId } = useOrgStore()
  const { selectedScanId: storeScanId } = useScanStore()
  const activeScanId = paramScanId ?? storeScanId

  const [filter, setFilter] = useState<FindingFilter>({
    severity: 'all',
    category: 'all',
    limit: 200,
    offset: 0,
  })
  const [search, setSearch] = useState('')

  const { data, isLoading } = useQuery<FindingsResult>({
    queryKey: ['findings', activeScanId, filter],
    queryFn: async () => {
      if (!window.orgvault || !activeScanId) return { success: true, findings: [] }
      const f: Record<string, unknown> = {}
      if (filter.severity !== 'all') f.severity = filter.severity
      if (filter.category !== 'all') f.category = filter.category
      f.limit = filter.limit
      f.offset = filter.offset
      return window.orgvault.scan.getFindings(activeScanId, f) as Promise<FindingsResult>
    },
    enabled: !!activeScanId,
  })

  // If no scan selected, get the latest scan for selected org
  const { data: historyData } = useQuery<HistoryResult>({
    queryKey: ['latest-scan', selectedOrgId],
    queryFn: async () => {
      if (!window.orgvault || !selectedOrgId) return { success: true, scans: [] }
      return window.orgvault.scan.getHistory(selectedOrgId) as Promise<HistoryResult>
    },
    enabled: !!selectedOrgId && !activeScanId,
  })

  const findings = data?.findings ?? []
  const filtered = search
    ? findings.filter(
        (f) =>
          f.title.toLowerCase().includes(search.toLowerCase()) ||
          f.description.toLowerCase().includes(search.toLowerCase()) ||
          f.ruleId.toLowerCase().includes(search.toLowerCase())
      )
    : findings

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
      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search findings..."
            className="w-full pl-9 pr-3 py-2 bg-secondary border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <select
            value={filter.severity}
            onChange={(e) => setFilter({ ...filter, severity: e.target.value as FindingSeverity | 'all' })}
            className="bg-secondary border border-border rounded-md text-sm px-2 py-2 focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="medium">Medium</option>
            <option value="minor">Minor</option>
            <option value="tech_debt">Tech Debt</option>
          </select>

          <select
            value={filter.category}
            onChange={(e) => setFilter({ ...filter, category: e.target.value as FindingCategory | 'all' })}
            className="bg-secondary border border-border rounded-md text-sm px-2 py-2 focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Categories</option>
            <option value="sharing">Sharing</option>
            <option value="permissions">Permissions</option>
            <option value="identity">Identity</option>
            <option value="apex">Apex</option>
            <option value="flows">Flows</option>
            <option value="lwc">LWC</option>
            <option value="agentforce">Agentforce</option>
            <option value="techdebt">Tech Debt</option>
          </select>
        </div>

        <span className="text-sm text-muted-foreground ml-auto">
          {filtered.length} finding{filtered.length !== 1 ? 's' : ''}
        </span>
      </div>

      <FindingsTable findings={filtered} isLoading={isLoading} />
    </div>
  )
}
