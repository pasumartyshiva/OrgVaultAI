export type OrgType = 'production' | 'sandbox' | 'scratch' | 'developer' | 'trial'
export type AuthType = 'oauth' | 'jwt'
export type OrgEdition =
  | 'Enterprise'
  | 'Unlimited'
  | 'Professional'
  | 'Developer'
  | 'Group'
  | 'Contact Manager'

export interface SalesforceOrg {
  id: string
  name: string
  instanceUrl: string
  orgType: OrgType
  username: string | null
  orgId: string | null
  edition: OrgEdition | null
  connectedAt: string
  lastSeenAt: string | null
  authType: AuthType
  isActive: boolean
  metadata: OrgMetadata | null
}

export interface OrgMetadata {
  apiVersion?: string
  namespace?: string
  isSandbox?: boolean
  organizationId?: string
  instanceName?: string
}

export interface OrgConnectionStatus {
  orgId: string
  isConnected: boolean
  lastChecked: string
  error?: string
}

export interface OrgStats {
  totalScans: number
  lastScanAt: string | null
  lastRiskScore: number | null
  totalFindings: number
  criticalFindings: number
}

// OAuth connect params
export interface OAuthConnectParams {
  instanceUrl?: string
}

// JWT connect params
export interface JwtConnectParams {
  instanceUrl: string
  consumerKey: string
  privateKey: string
  username: string
}

export type ConnectOrgParams = OAuthConnectParams | JwtConnectParams

export interface ConnectOrgResult {
  success: boolean
  org?: SalesforceOrg
  error?: string
}

// IPC response wrapper
export interface IpcResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
}
