import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  AlertTriangle,
  History,
  Building2,
  FileText,
  Settings,
  Shield,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { useUiStore } from '../../store/ui.store'
import { useScanStore } from '../../store/scan.store'
import { cn } from '../../lib/utils'

const navItems = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    label: 'Findings',
    to: '/findings',
    icon: AlertTriangle,
  },
  {
    label: 'Scan History',
    to: '/scan-history',
    icon: History,
  },
  {
    label: 'Org Manager',
    to: '/orgs',
    icon: Building2,
  },
  {
    label: 'Reports',
    to: '/report',
    icon: FileText,
  },
  {
    label: 'Settings',
    to: '/settings',
    icon: Settings,
  },
]

export default function Sidebar() {
  const { sidebar, toggleSidebar } = useUiStore()
  const { isScanning, currentProgress } = useScanStore()
  const location = useLocation()
  const collapsed = sidebar === 'collapsed'

  return (
    <aside
      className={cn(
        'flex flex-col h-full bg-card border-r border-border transition-all duration-200 shrink-0 select-none',
        collapsed ? 'w-16' : 'w-56'
      )}
    >
      {/* Logo / Brand */}
      <div className={cn(
        'flex items-center h-14 px-4 border-b border-border titlebar-drag',
        collapsed ? 'justify-center' : 'justify-between'
      )}>
        {!collapsed && (
          <div className="flex items-center gap-2 titlebar-no-drag">
            <Shield className="w-6 h-6 text-primary shrink-0" />
            <span className="font-bold text-sm tracking-tight text-foreground">OrgVault AI</span>
          </div>
        )}
        {collapsed && <Shield className="w-6 h-6 text-primary" />}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-3 px-2 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = location.pathname.startsWith(item.to)

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors group',
                isActive
                  ? 'bg-primary/15 text-primary'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent',
                collapsed && 'justify-center px-0'
              )}
              title={collapsed ? item.label : undefined}
            >
              <Icon className={cn('shrink-0', collapsed ? 'w-5 h-5' : 'w-4 h-4')} />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          )
        })}
      </nav>

      {/* Scan status indicator */}
      {isScanning && (
        <div className={cn(
          'mx-2 mb-2 p-3 rounded-md bg-primary/10 border border-primary/20',
          collapsed && 'px-1 text-center'
        )}>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse shrink-0" />
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-medium text-primary">Scanning...</p>
                {currentProgress && (
                  <p className="text-xs text-muted-foreground truncate capitalize">
                    {currentProgress.phase}
                  </p>
                )}
              </div>
            )}
          </div>
          {!collapsed && currentProgress && (
            <div className="mt-2 h-1 bg-primary/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-300"
                style={{ width: `${currentProgress.progress}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Collapse toggle */}
      <button
        onClick={toggleSidebar}
        className="flex items-center justify-center h-10 border-t border-border text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>
    </aside>
  )
}
