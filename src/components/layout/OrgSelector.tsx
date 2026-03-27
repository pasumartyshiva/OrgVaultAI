import { ChevronDown, Building2, CheckCircle2, Circle } from 'lucide-react'
import { useOrgStore } from '../../store/org.store'
import { useUiStore } from '../../store/ui.store'
import { useState, useRef, useEffect } from 'react'
import { cn } from '../../lib/utils'

export default function OrgSelector() {
  const { orgs, selectedOrgId, selectOrg } = useOrgStore()
  const { setConnectOrgModalOpen } = useUiStore()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const selectedOrg = orgs.find((o) => o.id === selectedOrgId)

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  if (orgs.length === 0) {
    return (
      <button
        onClick={() => setConnectOrgModalOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm text-muted-foreground bg-secondary hover:bg-accent border border-border transition-colors"
      >
        <Building2 className="w-3.5 h-3.5" />
        <span>No orgs connected</span>
      </button>
    )
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm bg-secondary hover:bg-accent border border-border transition-colors max-w-[220px]"
      >
        <Building2 className="w-3.5 h-3.5 text-primary shrink-0" />
        <span className="truncate text-foreground">
          {selectedOrg?.name ?? 'Select org'}
        </span>
        <ChevronDown className={cn('w-3.5 h-3.5 text-muted-foreground shrink-0 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-64 bg-popover border border-border rounded-md shadow-xl z-50 py-1">
          <div className="px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider border-b border-border">
            Connected Orgs
          </div>
          <div className="max-h-64 overflow-y-auto">
            {orgs.map((org) => (
              <button
                key={org.id}
                onClick={() => { selectOrg(org.id); setOpen(false) }}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-accent transition-colors text-left"
              >
                {org.id === selectedOrgId
                  ? <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                  : <Circle className="w-4 h-4 text-muted-foreground shrink-0" />
                }
                <div className="min-w-0">
                  <p className="font-medium text-foreground truncate">{org.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{org.instanceUrl}</p>
                </div>
              </button>
            ))}
          </div>
          <div className="border-t border-border pt-1">
            <button
              onClick={() => { setConnectOrgModalOpen(true); setOpen(false) }}
              className="w-full px-3 py-2 text-sm text-primary hover:bg-accent transition-colors text-left"
            >
              + Connect new org
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
