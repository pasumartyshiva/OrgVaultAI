import { create } from 'zustand'
import type { Scan, ScanProgress, ScanStatus } from '../types/scan.types'
import type { Finding } from '../types/finding.types'

interface ScanState {
  currentScanId: string | null
  currentProgress: ScanProgress | null
  scanHistory: Scan[]
  findings: Finding[]
  selectedScanId: string | null
  isScanning: boolean
  error: string | null

  // Actions
  setCurrentScan: (scanId: string | null) => void
  updateProgress: (progress: ScanProgress) => void
  setScanHistory: (scans: Scan[]) => void
  addScan: (scan: Scan) => void
  updateScan: (scanId: string, updates: Partial<Scan>) => void
  setFindings: (findings: Finding[]) => void
  appendFindings: (findings: Finding[]) => void
  selectScan: (scanId: string | null) => void
  setScanning: (scanning: boolean) => void
  setError: (error: string | null) => void
  reset: () => void
}

export const useScanStore = create<ScanState>()((set, get) => ({
  currentScanId: null,
  currentProgress: null,
  scanHistory: [],
  findings: [],
  selectedScanId: null,
  isScanning: false,
  error: null,

  setCurrentScan: (scanId) =>
    set({ currentScanId: scanId, isScanning: scanId !== null }),

  updateProgress: (progress) => {
    set({ currentProgress: progress })
    if (progress.status === 'completed' || progress.status === 'failed' || progress.status === 'cancelled') {
      set({ isScanning: false })
    }
  },

  setScanHistory: (scans) => set({ scanHistory: scans }),

  addScan: (scan) =>
    set((state) => ({ scanHistory: [scan, ...state.scanHistory] })),

  updateScan: (scanId, updates) =>
    set((state) => ({
      scanHistory: state.scanHistory.map((s) =>
        s.id === scanId ? { ...s, ...updates } : s
      ),
    })),

  setFindings: (findings) => set({ findings }),

  appendFindings: (newFindings) =>
    set((state) => ({ findings: [...state.findings, ...newFindings] })),

  selectScan: (scanId) => set({ selectedScanId: scanId }),

  setScanning: (isScanning) => set({ isScanning }),

  setError: (error) => set({ error, isScanning: false }),

  reset: () =>
    set({
      currentScanId: null,
      currentProgress: null,
      isScanning: false,
      error: null,
    }),
}))
