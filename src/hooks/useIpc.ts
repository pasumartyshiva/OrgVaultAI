import { useEffect } from 'react'
import { useScanStore } from '../store/scan.store'
import { useOrgStore } from '../store/org.store'
import type { ScanProgress } from '../types/scan.types'
import type { SalesforceOrg } from '../types/org.types'

/**
 * Registers all IPC event listeners from the Electron preload bridge.
 * Should be called once at app root level.
 */
export function useIpcListeners() {
  const { updateProgress, reset } = useScanStore()
  const { addOrg, removeOrg } = useOrgStore()

  useEffect(() => {
    if (!window.orgvault) return

    const unsubScanProgress = window.orgvault.on.scanProgress((progress) => {
      updateProgress(progress as ScanProgress)
    })

    const unsubScanComplete = window.orgvault.on.scanComplete((result) => {
      const r = result as { riskScore?: number }
      updateProgress({
        scanId: '',
        status: 'completed',
        phase: 'complete',
        progress: 100,
        riskScore: r.riskScore,
      })
    })

    const unsubScanError = window.orgvault.on.scanError((error) => {
      const e = error as { message?: string }
      updateProgress({
        scanId: '',
        status: 'failed',
        phase: 'error',
        progress: 0,
        error: e.message ?? 'Unknown error',
      })
    })

    const unsubOrgConnected = window.orgvault.on.orgConnected((org) => {
      addOrg(org as SalesforceOrg)
    })

    const unsubOrgDisconnected = window.orgvault.on.orgDisconnected((orgId) => {
      removeOrg(orgId as string)
    })

    return () => {
      unsubScanProgress()
      unsubScanComplete()
      unsubScanError()
      unsubOrgConnected()
      unsubOrgDisconnected()
    }
  }, [updateProgress, reset, addOrg, removeOrg])
}
