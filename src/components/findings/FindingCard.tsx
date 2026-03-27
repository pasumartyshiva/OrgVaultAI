import { useState } from 'react'
import { ChevronDown, ChevronRight, Lightbulb, Code2, CheckCircle2, Circle } from 'lucide-react'
import FindingBadge from './FindingBadge'
import type { Finding } from '../../types/finding.types'

interface FindingCardProps {
  finding: Finding
  selected?: boolean
  onSelect?: () => void
}

export default function FindingCard({ finding, selected, onSelect }: FindingCardProps) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className={`bg-card border rounded-lg overflow-hidden transition-colors ${
      selected ? 'border-primary/50 bg-primary/5' : 'border-border'
    } ${finding.isReviewed ? 'opacity-60' : ''}`}>
      {/* Header */}
      <div className="flex items-center gap-2">
        {onSelect && (
          <button
            onClick={(e) => { e.stopPropagation(); onSelect() }}
            className="pl-3 py-4 shrink-0"
          >
            {selected
              ? <CheckCircle2 className="w-4 h-4 text-primary" />
              : <Circle className="w-4 h-4 text-muted-foreground hover:text-foreground" />
            }
          </button>
        )}
        <button
          className="flex-1 flex items-center gap-3 px-4 py-4 text-left hover:bg-accent/50 transition-colors"
          onClick={() => setExpanded(!expanded)}
        >
          <span className="shrink-0">
            {expanded
              ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
              : <ChevronRight className="w-4 h-4 text-muted-foreground" />
            }
          </span>
          <FindingBadge severity={finding.severity} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground text-sm truncate">{finding.title}</p>
            <p className="text-xs text-muted-foreground truncate">{finding.ruleId}</p>
          </div>
          {finding.metadataName && (
            <div className="flex items-center gap-1 shrink-0 hidden sm:flex">
              <Code2 className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground font-mono max-w-[140px] truncate">{finding.metadataName}</span>
            </div>
          )}
          <span className="text-xs text-muted-foreground shrink-0 capitalize">{finding.category}</span>
          {finding.isReviewed && (
            <span className="text-xs px-1.5 py-0.5 bg-green-500/10 text-green-400 rounded shrink-0">Acknowledged</span>
          )}
        </button>
      </div>

      {/* Expanded content */}
      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-border pt-3 ml-[${onSelect ? '44px' : '0px'}]">
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Description</p>
            <p className="text-sm text-foreground leading-relaxed">{finding.description}</p>
          </div>

          {finding.recommendation && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Recommendation</p>
              <p className="text-sm text-foreground leading-relaxed">{finding.recommendation}</p>
            </div>
          )}

          {finding.aiInsight && (
            <div className="bg-primary/10 border border-primary/20 rounded-md p-3">
              <div className="flex items-center gap-2 mb-2">
                <Lightbulb className="w-3.5 h-3.5 text-primary" />
                <p className="text-xs font-semibold text-primary">AI Insight</p>
              </div>
              <p className="text-sm text-foreground leading-relaxed">{finding.aiInsight}</p>
            </div>
          )}

          <div className="flex gap-4 text-xs text-muted-foreground pt-1 border-t border-border/50 flex-wrap">
            {finding.metadataType && <span>Type: <span className="text-foreground">{finding.metadataType}</span></span>}
            {finding.metadataName && <span>Component: <span className="text-foreground font-mono">{finding.metadataName}</span></span>}
            {finding.lineNumber && <span>Line: <span className="text-foreground">{finding.lineNumber}</span></span>}
            <span>Rule: <span className="text-foreground font-mono">{finding.ruleId}</span></span>
          </div>
        </div>
      )}
    </div>
  )
}
