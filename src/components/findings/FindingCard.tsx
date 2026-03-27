import { useState } from 'react'
import { ChevronDown, ChevronRight, Lightbulb, Code2 } from 'lucide-react'
import FindingBadge from './FindingBadge'
import type { Finding } from '../../types/finding.types'
import { cn } from '../../lib/utils'

export default function FindingCard({ finding }: { finding: Finding }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      {/* Header */}
      <button
        className="w-full flex items-center gap-3 p-4 text-left hover:bg-accent/50 transition-colors"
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
          <div className="flex items-center gap-1 shrink-0">
            <Code2 className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground font-mono">{finding.metadataName}</span>
          </div>
        )}
        <span className="text-xs text-muted-foreground shrink-0 capitalize">{finding.category}</span>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-border pt-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Description</p>
            <p className="text-sm text-foreground">{finding.description}</p>
          </div>

          {finding.recommendation && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Recommendation</p>
              <p className="text-sm text-foreground">{finding.recommendation}</p>
            </div>
          )}

          {finding.aiInsight && (
            <div className="bg-primary/10 border border-primary/20 rounded-md p-3">
              <div className="flex items-center gap-2 mb-1">
                <Lightbulb className="w-3.5 h-3.5 text-primary" />
                <p className="text-xs font-medium text-primary">AI Insight</p>
              </div>
              <p className="text-sm text-foreground">{finding.aiInsight}</p>
            </div>
          )}

          <div className="flex gap-4 text-xs text-muted-foreground">
            {finding.metadataType && <span>Type: {finding.metadataType}</span>}
            {finding.lineNumber && <span>Line: {finding.lineNumber}</span>}
            <span>Rule: {finding.ruleId}</span>
          </div>
        </div>
      )}
    </div>
  )
}
