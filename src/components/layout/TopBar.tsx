import { useLocation, useNavigate } from 'react-router-dom'
import { Play, Plus, Bell, RefreshCw } from 'lucide-react'
import OrgSelector from './OrgSelector'
import { useUiStore } from '../../store/ui.store'
import { useOrgStore } from '../../store/org.store'
import { useScanStore } from '../../store/scan.store'
import { cn } from '../../lib/utils'

const pageTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/findings': 'Findings',
  '/scan-history': 'Scan History',
  '/orgs': 'Org Manager',
  '/report': 'Reports',
  '/settings': 'Settings',
}

export default function TopBar() {
  const location = useLocation()
  const navigate = useNavigate()
  const { setNewScanModalOpen, setConnectOrgModalOpen, licenseStatus } = useUiStore()
  const { selectedOrgId } = useOrgStore()
  const { isScanning } = useScanStore()

  const title = Object.entries(pageTitles).find(([path]) =>
    location.pathname.startsWith(path)
  )?.[1] ?? 'OrgVault AI'

  const canScan = !!selectedOrgId && !isScanning

  return (
    <header className="h-14 flex items-center px-6 border-b border-border bg-card/50 backdrop-blur-sm shrink-0 titlebar-drag">
      {/* Page title */}
      <h1 className="text-sm font-semibold text-foreground titlebar-no-drag mr-4">{title}</h1>

      <div className="flex-1" />

      {/* Actions — titlebar-no-drag to allow interaction */}
      <div className="flex items-center gap-2 titlebar-no-drag">
        {/* Org selector */}
        <OrgSelector />

        {/* Scan button */}
        <button
          onClick={() => {
            if (!selectedOrgId) {
              setConnectOrgModalOpen(true)
            } else {
              setNewScanModalOpen(true)
            }
          }}
          disabled={isScanning}
          className={cn(
            'flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
            canScan
              ? 'bg-primary text-primary-foreground hover:bg-primary/90'
              : 'bg-primary/40 text-primary-foreground/60 cursor-not-allowed'
          )}
          title={!selectedOrgId ? 'Connect an org first' : isScanning ? 'Scan in progress' : 'Start new scan'}
        >
          {isScanning ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3.5 h-3.5" />
          )}
          <span>{isScanning ? 'Scanning...' : 'New Scan'}</span>
        </button>

        {/* Connect org button (shown when no org connected) */}
        {!selectedOrgId && (
          <button
            onClick={() => setConnectOrgModalOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-secondary text-foreground hover:bg-accent transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Connect Org</span>
          </button>
        )}

        {/* License warning */}
        {licenseStatus === 'inactive' && (
          <button
            onClick={() => navigate('/settings')}
            className="flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium bg-yellow-500/15 text-yellow-400 border border-yellow-500/20 hover:bg-yellow-500/25 transition-colors"
            title="License not activated"
          >
            <Bell className="w-3 h-3" />
            <span>Activate License</span>
          </button>
        )}
      </div>
    </header>
  )
}
