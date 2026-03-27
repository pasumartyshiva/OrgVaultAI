export type ScanStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'

export type ScanType =
  | 'sharing'
  | 'permissions'
  | 'identity'
  | 'apex'
  | 'flows'
  | 'lwc'
  | 'agentforce'
  | 'techdebt'

export interface ScanConfig {
  orgId: string
  scanTypes: ScanType[]
  useMockData?: boolean
  options?: ScanOptions
}

export interface ScanOptions {
  includeManaged?: boolean
  maxMetadataItems?: number
  aiAnalysis?: boolean
}

export interface Scan {
  id: string
  orgId: string
  status: ScanStatus
  scanTypes: ScanType[]
  startedAt: string | null
  completedAt: string | null
  error: string | null
  totalFindings: number
  criticalCount: number
  mediumCount: number
  minorCount: number
  techDebtCount: number
  riskScore: number
  metadataCount: number
  createdAt: string
}

export interface ScanProgress {
  scanId: string
  status: ScanStatus
  phase: string
  progress: number
  currentItem?: string
  processedItems?: number
  totalItems?: number
  riskScore?: number
  error?: string
}

export interface ScanSummary {
  scan: Scan
  categoryBreakdown: CategoryBreakdown[]
  aiSummary?: string
}

export interface CategoryBreakdown {
  category: ScanType
  severity: string
  count: number
}
