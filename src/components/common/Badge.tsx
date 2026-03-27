import { cn } from '../../lib/utils'
import type { FindingSeverity } from '../../types/finding.types'

interface BadgeProps {
  children: React.ReactNode
  variant?: 'default' | 'severity' | 'outline'
  severity?: FindingSeverity
  className?: string
}

const severityStyles: Record<FindingSeverity, string> = {
  critical: 'bg-red-500/15 text-red-400 border border-red-500/30',
  medium: 'bg-orange-500/15 text-orange-400 border border-orange-500/30',
  minor: 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/30',
  tech_debt: 'bg-gray-500/15 text-gray-400 border border-gray-500/30',
}

export default function Badge({ children, variant = 'default', severity, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium',
        variant === 'default' && 'bg-secondary text-muted-foreground',
        variant === 'outline' && 'border border-border text-muted-foreground',
        variant === 'severity' && severity && severityStyles[severity],
        className
      )}
    >
      {children}
    </span>
  )
}
