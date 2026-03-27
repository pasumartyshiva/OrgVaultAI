import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useScanStore } from '../store/scan.store'
import { useUiStore } from '../store/ui.store'
import type { ScanConfig } from '../types/scan.types'

interface StartScanResult {
  success: boolean
  scanId?: string
  error?: string
}

export function useStartScan() {
  const queryClient = useQueryClient()
  const { setCurrentScan, setError } = useScanStore()
  const { addToast } = useUiStore()

  return useMutation({
    mutationFn: async (config: ScanConfig) => {
      if (!window.orgvault) throw new Error('Not running in Electron')
      return window.orgvault.scan.start({
        orgId: config.orgId,
        scanTypes: config.scanTypes,
        useMockData: config.useMockData,
      }) as Promise<StartScanResult>
    },
    onSuccess: (result) => {
      if (result.success && result.scanId) {
        setCurrentScan(result.scanId)
        queryClient.invalidateQueries({ queryKey: ['scan-history'] })
        addToast({ type: 'info', title: 'Scan started', message: `Scan ID: ${result.scanId.slice(0, 8)}` })
      } else {
        setError(result.error ?? 'Failed to start scan')
        addToast({ type: 'error', title: 'Scan failed to start', message: result.error })
      }
    },
    onError: (err: Error) => {
      setError(err.message)
      addToast({ type: 'error', title: 'Error', message: err.message })
    },
  })
}

export function useStopScan() {
  const { reset } = useScanStore()
  const { addToast } = useUiStore()

  return useMutation({
    mutationFn: async (scanId: string) => {
      if (!window.orgvault) throw new Error('Not running in Electron')
      return window.orgvault.scan.stop(scanId) as Promise<{ success: boolean }>
    },
    onSuccess: () => {
      reset()
      addToast({ type: 'info', title: 'Scan stopped' })
    },
  })
}
