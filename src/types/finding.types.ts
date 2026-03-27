export type FindingSeverity = 'critical' | 'medium' | 'minor' | 'tech_debt'

export type FindingCategory =
  | 'sharing'
  | 'permissions'
  | 'identity'
  | 'apex'
  | 'flows'
  | 'lwc'
  | 'agentforce'
  | 'techdebt'

export type MetadataType =
  | 'Profile'
  | 'PermissionSet'
  | 'PermissionSetGroup'
  | 'ApexClass'
  | 'ApexTrigger'
  | 'Flow'
  | 'LightningComponentBundle'
  | 'AuraDefinitionBundle'
  | 'SharingRule'
  | 'OrgWideDefault'
  | 'Role'
  | 'ConnectedApp'
  | 'CustomObject'
  | 'CustomField'
  | 'NamedCredential'
  | 'ExternalCredential'
  | 'AIApplication'

export interface Finding {
  id: string
  scanId: string
  orgId: string
  category: FindingCategory
  severity: FindingSeverity
  ruleId: string
  title: string
  description: string
  recommendation: string | null
  metadataType: MetadataType | null
  metadataName: string | null
  metadataPath: string | null
  lineNumber: number | null
  aiInsight: string | null
  isFalsePositive: boolean
  isReviewed: boolean
  reviewedBy: string | null
  reviewedAt: string | null
  createdAt: string
}

export interface FindingFilter {
  severity?: FindingSeverity | 'all'
  category?: FindingCategory | 'all'
  isReviewed?: boolean
  isFalsePositive?: boolean
  search?: string
  limit?: number
  offset?: number
}

export interface FindingStats {
  total: number
  critical: number
  medium: number
  minor: number
  techDebt: number
  reviewed: number
  falsePositives: number
}

export interface RuleDefinition {
  id: string
  name: string
  description: string
  severity: FindingSeverity
  category: FindingCategory
  rationale: string
  recommendation: string
  references?: string[]
  tags?: string[]
  enabled: boolean
}
