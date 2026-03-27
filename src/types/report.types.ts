export type ReportType = 'executive' | 'technical' | 'compliance'
export type ExportFormat = 'pdf' | 'json' | 'html'

export interface ReportConfig {
  scanId: string
  reportType: ReportType
  format: ExportFormat
  outputPath?: string
  options?: ReportOptions
}

export interface ReportOptions {
  includeAiInsights?: boolean
  includeTechDebt?: boolean
  includeRemediation?: boolean
  includeCharts?: boolean
  logoPath?: string
  companyName?: string
  preparedFor?: string
  preparedBy?: string
  confidentiality?: string
}

export interface ReportData {
  metadata: ReportMetadata
  executiveSummary: ExecutiveSummary
  findings: ReportFinding[]
  charts: ChartData[]
  aiSummary?: string
}

export interface ReportMetadata {
  reportId: string
  reportType: ReportType
  generatedAt: string
  scanId: string
  orgName: string
  orgInstanceUrl: string
  scanDate: string
  preparedBy: string
  preparedFor: string
  version: string
}

export interface ExecutiveSummary {
  riskScore: number
  riskLevel: 'Critical' | 'High' | 'Medium' | 'Low'
  totalFindings: number
  criticalCount: number
  mediumCount: number
  minorCount: number
  techDebtCount: number
  topCategories: Array<{ category: string; count: number }>
  keyRecommendations: string[]
}

export interface ReportFinding {
  id: string
  severity: string
  category: string
  title: string
  description: string
  recommendation: string
  metadataName: string | null
  aiInsight: string | null
}

export interface ChartData {
  type: 'gauge' | 'pie' | 'bar' | 'line'
  title: string
  data: unknown
}

export interface GenerateReportResult {
  success: boolean
  outputPath?: string
  error?: string
  message?: string
}
