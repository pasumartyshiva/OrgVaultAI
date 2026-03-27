import { cn } from '../../lib/utils'
import type { ScanProgress as ScanProgressType } from '../../types/scan.types'

export default function ScanProgress({ progress }: { progress: ScanProgressType }) {
  const isComplete = progress.status === 'completed'
  const isFailed = progress.status === 'failed'

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {!isComplete && !isFailed && (
            <div className="w-3 h-3 rounded-full bg-primary animate-pulse" />
          )}
          <span className="text-sm font-medium text-foreground capitalize">
            {progress.phase.replace(/-/g, ' ')}
          </span>
        </div>
        <span className="text-sm text-muted-foreground">{progress.progress}%</span>
      </div>

      <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500',
            isComplete ? 'bg-green-400' : isFailed ? 'bg-red-400' : 'bg-primary'
          )}
          style={{ width: `${progress.progress}%` }}
        />
      </div>

      {progress.currentItem && (
        <p className="text-xs text-muted-foreground truncate font-mono">{progress.currentItem}</p>
      )}

      {progress.processedItems !== undefined && progress.totalItems !== undefined && (
        <p className="text-xs text-muted-foreground">
          {progress.processedItems} / {progress.totalItems} items
        </p>
      )}

      {isFailed && progress.error && (
        <p className="text-xs text-red-400">{progress.error}</p>
      )}
    </div>
  )
}
