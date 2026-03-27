import { cn } from '../../lib/utils'
import type { FindingSeverity } from '../../types/finding.types'

const severityConfig: Record<FindingSeverity, { label: string; className: string }> = {
  critical: { label: 'Critical', className: 'bg-red-500/15 text-red-400 border border-red-500/30' },
  medium: { label: 'Medium', className: 'bg-orange-500/15 text-orange-400 border border-orange-500/30' },
  minor: { label: 'Minor', className: 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/30' },
  tech_debt: { label: 'Tech Debt', className: 'bg-gray-500/15 text-gray-400 border border-gray-500/30' },
}

export default function FindingBadge({
  severity,
  className,
}: {
  severity: FindingSeverity
  className?: string
}) {
  const config = severityConfig[severity]
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold', config.className, className)}>
      {config.label}
    </span>
  )
}
