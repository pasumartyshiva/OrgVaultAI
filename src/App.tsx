import { HashRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { useEffect, useCallback } from 'react'
import Sidebar from './components/layout/Sidebar'
import TopBar from './components/layout/TopBar'
import Dashboard from './pages/Dashboard'
import Findings from './pages/Findings'
import ScanHistory from './pages/ScanHistory'
import OrgManager from './pages/OrgManager'
import Settings from './pages/Settings'
import Report from './pages/Report'
import ErrorBoundary from './components/common/ErrorBoundary'
import { useOrgStore } from './store/org.store'
import { useScanStore } from './store/scan.store'
import { useUiStore } from './store/ui.store'
import type { SalesforceOrg } from './types/org.types'
import type { ScanProgress } from './types/scan.types'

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

// Inner component that has access to router hooks
function AppInner() {
  const navigate = useNavigate()
  const { setOrgs, addOrg, removeOrg } = useOrgStore()
  const { updateProgress, setScanning } = useScanStore()
  const { setNewScanModalOpen, addToast } = useUiStore()

  // ─── Load orgs on startup ───
  useEffect(() => {
    if (window.orgvault) {
      window.orgvault.org.list().then((result) => {
        const r = result as { success: boolean; orgs?: unknown[] }
        if (r.success && r.orgs) {
          setOrgs(r.orgs as SalesforceOrg[])
        }
      }).catch(console.error)
    }
  }, [setOrgs])

  // ─── IPC event subscriptions ───
  useEffect(() => {
    if (!window.orgvault) return

    const unsubProgress = window.orgvault.on.scanProgress((progress) => {
      updateProgress(progress as ScanProgress)
    })

    const unsubComplete = window.orgvault.on.scanComplete((result) => {
      const r = result as { scanId?: string; riskScore?: number }
      setScanning(false)
      addToast({
        type: 'success',
        title: 'Scan complete',
        message: r.riskScore !== undefined ? `Risk score: ${r.riskScore}/100` : undefined,
      })
      if (r.scanId) navigate(`/findings/${r.scanId}`)
    })

    const unsubError = window.orgvault.on.scanError((error) => {
      setScanning(false)
      addToast({ type: 'error', title: 'Scan failed', message: String(error) })
    })

    const unsubOrgConnected = window.orgvault.on.orgConnected((org) => {
      addOrg(org as SalesforceOrg)
      addToast({ type: 'success', title: 'Org connected', message: (org as SalesforceOrg).name })
    })

    const unsubOrgDisconnected = window.orgvault.on.orgDisconnected((orgId) => {
      removeOrg(orgId as string)
      addToast({ type: 'success', title: 'Org disconnected' })
    })

    return () => {
      unsubProgress()
      unsubComplete()
      unsubError()
      unsubOrgConnected()
      unsubOrgDisconnected()
    }
  }, [navigate, updateProgress, setScanning, addOrg, removeOrg, addToast])

  // ─── Keyboard shortcuts ───
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0
    const mod = isMac ? e.metaKey : e.ctrlKey

    if (!mod) return

    switch (e.key) {
      case 'r':
      case 'R':
        // Cmd+R — Run scan (prevent default browser reload)
        e.preventDefault()
        setNewScanModalOpen(true)
        break
      case ',':
        // Cmd+, — Open settings
        e.preventDefault()
        navigate('/settings')
        break
    }
  }, [navigate, setNewScanModalOpen])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
      <Sidebar />
      <div className="flex flex-col flex-1 min-w-0 transition-all duration-200">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={
              <ErrorBoundary context="Dashboard">
                <Dashboard />
              </ErrorBoundary>
            } />
            <Route path="/findings" element={
              <ErrorBoundary context="Findings">
                <Findings />
              </ErrorBoundary>
            } />
            <Route path="/findings/:scanId" element={
              <ErrorBoundary context="Findings">
                <Findings />
              </ErrorBoundary>
            } />
            <Route path="/scan-history" element={
              <ErrorBoundary context="Scan History">
                <ScanHistory />
              </ErrorBoundary>
            } />
            <Route path="/orgs" element={
              <ErrorBoundary context="Org Manager">
                <OrgManager />
              </ErrorBoundary>
            } />
            <Route path="/report/:scanId?" element={
              <ErrorBoundary context="Report">
                <Report />
              </ErrorBoundary>
            } />
            <Route path="/settings" element={
              <ErrorBoundary context="Settings">
                <Settings />
              </ErrorBoundary>
            } />
          </Routes>
        </main>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <AppInner />
    </HashRouter>
  )
}
