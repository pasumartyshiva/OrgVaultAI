import { useState } from 'react'
import FindingCard from './FindingCard'
import Spinner from '../common/Spinner'
import type { Finding } from '../../types/finding.types'

interface FindingsTableProps {
  findings: Finding[]
  isLoading?: boolean
}

const PAGE_SIZE = 25

export default function FindingsTable({ findings, isLoading }: FindingsTableProps) {
  const [page, setPage] = useState(0)
  const totalPages = Math.ceil(findings.length / PAGE_SIZE)
  const paginated = findings.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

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
      {paginated.map((finding) => (
        <FindingCard key={finding.id} finding={finding} />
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
