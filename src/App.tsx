import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import Sidebar from './components/layout/Sidebar'
import TopBar from './components/layout/TopBar'
import Dashboard from './pages/Dashboard'
import Findings from './pages/Findings'
import ScanHistory from './pages/ScanHistory'
import OrgManager from './pages/OrgManager'
import Settings from './pages/Settings'
import Report from './pages/Report'
import { useUiStore } from './store/ui.store'
import { useOrgStore } from './store/org.store'

declare global {
  interface Window {
    orgvault: {
      org: {
        connectOAuth: (params: { instanceUrl?: string }) => Promise<unknown>
        connectJwt: (params: {
          instanceUrl: string
          consumerKey: string
          privateKey: string
          username: string
        }) => Promise<unknown>
        disconnect: (orgId: string) => Promise<unknown>
        list: () => Promise<unknown>
        testConnection: (orgId: string) => Promise<unknown>
        getInfo: (orgId: string) => Promise<unknown>
      }
      scan: {
        start: (params: { orgId: string; scanTypes: string[]; useMockData?: boolean }) => Promise<unknown>
        stop: (scanId: string) => Promise<unknown>
        getStatus: (scanId: string) => Promise<unknown>
        getHistory: (orgId?: string) => Promise<unknown>
        getFindings: (scanId: string, filters?: Record<string, unknown>) => Promise<unknown>
        getSummary: (scanId: string) => Promise<unknown>
      }
      report: {
        generatePdf: (params: { scanId: string; reportType: string; outputPath?: string }) => Promise<unknown>
        exportJson: (params: { scanId: string; outputPath?: string }) => Promise<unknown>
        openFolder: (folderPath: string) => Promise<unknown>
      }
      license: {
        validate: () => Promise<unknown>
        activate: (licenseKey: string) => Promise<unknown>
        deactivate: () => Promise<unknown>
        getStatus: () => Promise<unknown>
        getHardwareId: () => Promise<unknown>
      }
      on: {
        scanProgress: (callback: (progress: unknown) => void) => () => void
        scanComplete: (callback: (result: unknown) => void) => () => void
        scanError: (callback: (error: unknown) => void) => () => void
        orgConnected: (callback: (org: unknown) => void) => () => void
        orgDisconnected: (callback: (orgId: unknown) => void) => () => void
        updateAvailable: (callback: (info: unknown) => void) => () => void
      }
    }
  }
}

export default function App() {
  const sidebar = useUiStore((s) => s.sidebar)
  const { setOrgs } = useOrgStore()

  // Load orgs on startup (if running in Electron)
  useEffect(() => {
    if (window.orgvault) {
      window.orgvault.org.list().then((result) => {
        const r = result as { success: boolean; orgs?: unknown[] }
        if (r.success && r.orgs) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          setOrgs(r.orgs as any[])
        }
      }).catch(console.error)
    }
  }, [setOrgs])

  return (
    <HashRouter>
      <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
        {/* Sidebar */}
        <Sidebar />

        {/* Main content area */}
        <div className={`flex flex-col flex-1 min-w-0 transition-all duration-200`}>
          <TopBar />
          <main className="flex-1 overflow-y-auto p-6">
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/findings" element={<Findings />} />
              <Route path="/findings/:scanId" element={<Findings />} />
              <Route path="/scan-history" element={<ScanHistory />} />
              <Route path="/orgs" element={<OrgManager />} />
              <Route path="/report/:scanId?" element={<Report />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </main>
        </div>
      </div>
    </HashRouter>
  )
}
