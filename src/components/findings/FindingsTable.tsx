import { useState } from 'react'
import { ChevronUp, ChevronDown } from 'lucide-react'
import FindingCard from './FindingCard'
import Spinner from '../common/Spinner'
import type { Finding } from '../../types/finding.types'

type SortField = 'severity' | 'category' | 'metadataName' | 'title'
type SortDir = 'asc' | 'desc'

interface FindingsTableProps {
  findings: Finding[]
  isLoading?: boolean
  selectedIds?: Set<string>
  onSelectIds?: (ids: Set<string>) => void
  sortField?: SortField
  sortDir?: SortDir
  onSort?: (field: SortField) => void
}

const PAGE_SIZE = 25

export default function FindingsTable({
  findings,
  isLoading,
  selectedIds = new Set(),
  onSelectIds,
  sortField,
  sortDir,
  onSort,
}: FindingsTableProps) {
  const [page, setPage] = useState(0)
  const totalPages = Math.ceil(findings.length / PAGE_SIZE)
  const paginated = findings.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  const allPageSelected = paginated.length > 0 && paginated.every((f) => selectedIds.has(f.id))
  const somePageSelected = paginated.some((f) => selectedIds.has(f.id)) && !allPageSelected

  const toggleAll = () => {
    if (!onSelectIds) return
    if (allPageSelected) {
      const next = new Set(selectedIds)
      paginated.forEach((f) => next.delete(f.id))
      onSelectIds(next)
    } else {
      const next = new Set(selectedIds)
      paginated.forEach((f) => next.add(f.id))
      onSelectIds(next)
    }
  }

  const toggleOne = (id: string) => {
    if (!onSelectIds) return
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onSelectIds(next)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  if (findings.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground text-sm">
        No findings match the current filters.
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {/* Column headers */}
      {onSort && (
        <div className="flex items-center gap-3 px-4 py-1.5 text-xs text-muted-foreground border-b border-border">
          {onSelectIds && (
            <div className="w-4 shrink-0">
              <input
                type="checkbox"
                checked={allPageSelected}
                ref={(el) => { if (el) el.indeterminate = somePageSelected }}
                onChange={toggleAll}
                className="rounded border-border bg-secondary"
              />
            </div>
          )}
          <SortHeader label="Severity" field="severity" sortField={sortField} sortDir={sortDir} onSort={onSort} className="w-24" />
          <SortHeader label="Title" field="title" sortField={sortField} sortDir={sortDir} onSort={onSort} className="flex-1" />
          <SortHeader label="Category" field="category" sortField={sortField} sortDir={sortDir} onSort={onSort} className="w-28" />
          <SortHeader label="Component" field="metadataName" sortField={sortField} sortDir={sortDir} onSort={onSort} className="w-40" />
          <div className="w-4" />
        </div>
      )}

      {paginated.map((finding) => (
        <FindingCard
          key={finding.id}
          finding={finding}
          selected={selectedIds.has(finding.id)}
          onSelect={onSelectIds ? () => toggleOne(finding.id) : undefined}
        />
      ))}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-sm text-muted-foreground">
            Page {page + 1} of {totalPages} ({findings.length} total)
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(Math.max(0, page - 1))}
              disabled={page === 0}
              className="px-3 py-1.5 text-sm bg-secondary border border-border rounded-md disabled:opacity-50 hover:bg-accent transition-colors"
            >
              Previous
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
              disabled={page === totalPages - 1}
              className="px-3 py-1.5 text-sm bg-secondary border border-border rounded-md disabled:opacity-50 hover:bg-accent transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function SortHeader({
  label, field, sortField, sortDir, onSort, className,
}: {
  label: string
  field: SortField
  sortField?: SortField
  sortDir?: SortDir
  onSort: (field: SortField) => void
  className?: string
}) {
  const active = sortField === field
  return (
    <button
      onClick={() => onSort(field)}
      className={`flex items-center gap-1 hover:text-foreground transition-colors ${active ? 'text-foreground' : ''} ${className ?? ''}`}
    >
      {label}
      {active ? (
        sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
      ) : (
        <ChevronDown className="w-3 h-3 opacity-30" />
      )}
    </button>
  )
}
