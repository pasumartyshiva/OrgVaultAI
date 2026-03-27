import type { Finding } from '../../types/finding.types'

export interface ConnectedApp {
  fullName: string
  label?: string
  oauthConfig?: {
    callbackUrl?: string
    consumerKey?: string
    scopes?: string[]
    isAdminApproved?: boolean
    allowedUsers?: string
  }
  sessionPolicy?: {
    sessionTimeout?: string
    sessionLevel?: string
  }
}

export interface NamedCredential {
  fullName: string
  label?: string
  endpoint?: string
  principalType?: string
  protocol?: string
  allowMergeFieldsInBody?: boolean
  allowMergeFieldsInHeader?: boolean
}

export class IdentityAnalyzer {
  analyze(params: {
    scanId: string
    orgId: string
    connectedApps: ConnectedApp[]
    namedCredentials: NamedCredential[]
  }): Finding[] {
    const findings: Finding[] = []

    for (const app of params.connectedApps) {
      findings.push(...this.analyzeConnectedApp(params.scanId, params.orgId, app))
    }

    for (const nc of params.namedCredentials) {
      findings.push(...this.analyzeNamedCredential(params.scanId, params.orgId, nc))
    }

    return findings
  }

  private analyzeConnectedApp(scanId: string, orgId: string, app: ConnectedApp): Finding[] {
    const findings: Finding[] = []

    // IDENT_001: Wildcard callback URL
    const callback = app.oauthConfig?.callbackUrl ?? ''
    if (callback.includes('*') || callback === 'oob' || callback.toLowerCase().includes('localhost')) {
      findings.push(this.makeFinding(scanId, orgId, {
        ruleId: 'IDENT_001',
        title: `Connected App has unsafe callback URL`,
        description: `Connected App "${app.label ?? app.fullName}" has callback URL: ${callback}`,
        recommendation: 'Use specific HTTPS callback URLs. Avoid wildcards, localhost, or out-of-band (oob) in production.',
        severity: 'critical',
        metadataName: app.fullName,
        metadataType: 'ConnectedApp',
      }))
    }

    // IDENT_002: All users allowed (no admin approval)
    if (
      app.oauthConfig?.allowedUsers === 'AllUsers' &&
      !app.oauthConfig?.isAdminApproved
    ) {
      findings.push(this.makeFinding(scanId, orgId, {
        ruleId: 'IDENT_002',
        title: 'Connected App allows all users without admin approval',
        description: `"${app.label ?? app.fullName}" is accessible to all users and does not require admin approval`,
        recommendation: 'Enable Admin Approved Users or restrict to specific profiles/permission sets',
        severity: 'medium',
        metadataName: app.fullName,
        metadataType: 'ConnectedApp',
      }))
    }

    // IDENT_003: Full access scope
    const scopes = app.oauthConfig?.scopes ?? []
    if (scopes.includes('full') || scopes.includes('api')) {
      findings.push(this.makeFinding(scanId, orgId, {
        ruleId: 'IDENT_003',
        title: 'Connected App requests Full or API scope',
        description: `"${app.label ?? app.fullName}" requests broad OAuth scopes: ${scopes.join(', ')}`,
        recommendation: 'Use minimum required OAuth scopes (e.g., refresh_token, profile, email)',
        severity: 'medium',
        metadataName: app.fullName,
        metadataType: 'ConnectedApp',
      }))
    }

    return findings
  }

  private analyzeNamedCredential(scanId: string, orgId: string, nc: NamedCredential): Finding[] {
    const findings: Finding[] = []

    // IDENT_010: Named credential allows merge fields in body/header (SSRF risk)
    if (nc.allowMergeFieldsInBody || nc.allowMergeFieldsInHeader) {
      findings.push(this.makeFinding(scanId, orgId, {
        ruleId: 'IDENT_010',
        title: 'Named Credential allows merge fields',
        description: `Named Credential "${nc.label ?? nc.fullName}" allows merge fields in ${nc.allowMergeFieldsInBody ? 'body' : 'header'}`,
        recommendation: 'Disable merge fields in Named Credentials unless required — SSRF and injection risk',
        severity: 'medium',
        metadataName: nc.fullName,
        metadataType: 'NamedCredential',
      }))
    }

    // IDENT_011: Anonymous authentication
    if (nc.protocol === 'Anonymous' || nc.principalType === 'Anonymous') {
      findings.push(this.makeFinding(scanId, orgId, {
        ruleId: 'IDENT_011',
        title: 'Named Credential uses anonymous authentication',
        description: `Named Credential "${nc.label ?? nc.fullName}" uses no authentication`,
        recommendation: 'Use Named Principal or Per User principal with proper credentials',
        severity: 'critical',
        metadataName: nc.fullName,
        metadataType: 'NamedCredential',
      }))
    }

    // IDENT_012: HTTP endpoint (non-TLS)
    if (nc.endpoint?.startsWith('http://')) {
      findings.push(this.makeFinding(scanId, orgId, {
        ruleId: 'IDENT_012',
        title: 'Named Credential uses insecure HTTP',
        description: `Named Credential "${nc.label ?? nc.fullName}" points to: ${nc.endpoint}`,
        recommendation: 'Use HTTPS endpoints only. HTTP transmits credentials and data in plaintext.',
        severity: 'critical',
        metadataName: nc.fullName,
        metadataType: 'NamedCredential',
      }))
    }

    return findings
  }

  private makeFinding(
    scanId: string,
    orgId: string,
    data: {
      ruleId: string
      title: string
      description: string
      recommendation: string
      severity: Finding['severity']
      metadataName?: string
      metadataType?: Finding['metadataType']
    }
  ): Finding {
    return {
      id: require('crypto').randomUUID(),
      scanId,
      orgId,
      category: 'identity',
      severity: data.severity,
      ruleId: data.ruleId,
      title: data.title,
      description: data.description,
      recommendation: data.recommendation,
      metadataType: data.metadataType ?? null,
      metadataName: data.metadataName ?? null,
      metadataPath: null,
      lineNumber: null,
      aiInsight: null,
      isFalsePositive: false,
      isReviewed: false,
      reviewedBy: null,
      reviewedAt: null,
      createdAt: new Date().toISOString(),
    }
  }
}
