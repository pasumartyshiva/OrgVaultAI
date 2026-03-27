import type { Finding } from '../../types/finding.types'
import { v4 as uuidv4 } from 'uuid'
import sharingRules from '../../rules/sharing.rules.json'

export interface SharingAnalysisInput {
  scanId: string
  orgId: string
  orgWideDefaults: OWDEntry[]
  sharingRules: SharingRule[]
  roles: Role[]
  groups: PublicGroup[]
}

export interface OWDEntry {
  objectName: string
  defaultInternalAccess: string
  defaultExternalAccess: string
}

export interface SharingRule {
  fullName: string
  accessLevel: string
  sharedTo: { type: string; name: string }
  sharedFrom?: { type: string; name: string }
}

export interface Role {
  fullName: string
  name: string
  parentRole?: string
}

export interface PublicGroup {
  fullName: string
  name: string
  memberOf?: string[]
}

export class SharingAnalyzer {
  analyze(input: SharingAnalysisInput): Finding[] {
    const findings: Finding[] = []

    findings.push(...this.analyzeOWDs(input))
    findings.push(...this.analyzeSharingRules(input))
    findings.push(...this.analyzeRoleHierarchy(input))

    return findings
  }

  private analyzeOWDs(input: SharingAnalysisInput): Finding[] {
    const findings: Finding[] = []
    const { scanId, orgId, orgWideDefaults } = input

    for (const owd of orgWideDefaults) {
      // SHARE_001: Public Read/Write OWD
      if (
        owd.defaultInternalAccess === 'ReadWrite' ||
        owd.defaultInternalAccess === 'PublicReadWrite'
      ) {
        const rule = sharingRules.rules.find((r) => r.id === 'SHARE_001')
        findings.push(
          this.makeFinding(scanId, orgId, {
            ruleId: 'SHARE_001',
            title: rule?.name ?? `${owd.objectName} OWD is Public Read/Write`,
            description: rule?.description.replace('{object}', owd.objectName) ??
              `${owd.objectName} OWD is set to ${owd.defaultInternalAccess}`,
            recommendation: rule?.recommendation ?? 'Change to Private and use sharing rules',
            severity: 'critical',
            metadataName: owd.objectName,
            metadataType: 'OrgWideDefault',
          })
        )
      }

      // SHARE_002: Public Read OWD on sensitive objects
      const sensitiveObjects = ['Account', 'Contact', 'Opportunity', 'Lead', 'Case', 'Contract']
      if (
        sensitiveObjects.includes(owd.objectName) &&
        owd.defaultInternalAccess === 'Read'
      ) {
        findings.push(
          this.makeFinding(scanId, orgId, {
            ruleId: 'SHARE_002',
            title: `${owd.objectName} OWD is Public Read`,
            description: `Sensitive object ${owd.objectName} has Public Read OWD, allowing all users to read all records`,
            recommendation: 'Consider setting to Private and using role hierarchy or sharing rules',
            severity: 'medium',
            metadataName: owd.objectName,
            metadataType: 'OrgWideDefault',
          })
        )
      }

      // SHARE_003: External access more permissive than internal
      const accessOrder: Record<string, number> = {
        Private: 0, Read: 1, ReadWrite: 2, PublicReadWrite: 2, ControlledByParent: -1,
      }
      const internalLevel = accessOrder[owd.defaultInternalAccess] ?? 0
      const externalLevel = accessOrder[owd.defaultExternalAccess] ?? 0
      if (externalLevel > internalLevel) {
        findings.push(
          this.makeFinding(scanId, orgId, {
            ruleId: 'SHARE_003',
            title: `${owd.objectName} external access exceeds internal`,
            description: `External access (${owd.defaultExternalAccess}) is more permissive than internal (${owd.defaultInternalAccess})`,
            recommendation: 'External OWD should never exceed internal OWD',
            severity: 'critical',
            metadataName: owd.objectName,
            metadataType: 'OrgWideDefault',
          })
        )
      }
    }

    return findings
  }

  private analyzeSharingRules(input: SharingAnalysisInput): Finding[] {
    const findings: Finding[] = []
    const { scanId, orgId } = input

    for (const rule of input.sharingRules) {
      // SHARE_010: Sharing rule grants access to All Internal Users
      if (
        rule.sharedTo.name === 'AllInternalUsers' ||
        rule.sharedTo.name === 'All Internal Users'
      ) {
        findings.push(
          this.makeFinding(scanId, orgId, {
            ruleId: 'SHARE_010',
            title: 'Sharing rule grants access to All Internal Users',
            description: `Sharing rule "${rule.fullName}" grants ${rule.accessLevel} to All Internal Users`,
            recommendation: 'Restrict sharing rules to specific roles, groups, or territories',
            severity: 'medium',
            metadataName: rule.fullName,
            metadataType: 'SharingRule',
          })
        )
      }

      // SHARE_011: Read/Write sharing rule (more permissive than Read-only)
      if (rule.accessLevel === 'Edit' || rule.accessLevel === 'ReadWrite') {
        findings.push(
          this.makeFinding(scanId, orgId, {
            ruleId: 'SHARE_011',
            title: `Sharing rule grants Edit/ReadWrite access`,
            description: `Sharing rule "${rule.fullName}" grants write access. Verify this level is necessary.`,
            recommendation: 'Use Read-Only sharing rules where write access is not required',
            severity: 'minor',
            metadataName: rule.fullName,
            metadataType: 'SharingRule',
          })
        )
      }

      // SHARE_012: Criteria-based sharing without field conditions
      if (
        rule.fullName.includes('Criteria') &&
        !rule.sharedFrom
      ) {
        findings.push(
          this.makeFinding(scanId, orgId, {
            ruleId: 'SHARE_012',
            title: 'Criteria-based sharing rule may lack field conditions',
            description: `Sharing rule "${rule.fullName}" appears to be criteria-based but has no source filter`,
            recommendation: 'Ensure criteria-based sharing rules have appropriate field conditions',
            severity: 'minor',
            metadataName: rule.fullName,
            metadataType: 'SharingRule',
          })
        )
      }
    }

    return findings
  }

  private analyzeRoleHierarchy(input: SharingAnalysisInput): Finding[] {
    const findings: Finding[] = []
    const { scanId, orgId, roles } = input

    // SHARE_020: Flat role hierarchy (all roles at same level)
    const rolesWithParent = roles.filter((r) => r.parentRole)
    if (roles.length > 3 && rolesWithParent.length === 0) {
      findings.push(
        this.makeFinding(scanId, orgId, {
          ruleId: 'SHARE_020',
          title: 'Flat role hierarchy detected',
          description: `${roles.length} roles exist but none have parent roles, creating a flat hierarchy`,
          recommendation: 'Structure roles hierarchically to leverage role-based record access',
          severity: 'medium',
          metadataName: 'RoleHierarchy',
          metadataType: 'Role',
        })
      )
    }

    // SHARE_021: Too many top-level roles
    const topLevelRoles = roles.filter((r) => !r.parentRole)
    if (topLevelRoles.length > 5) {
      findings.push(
        this.makeFinding(scanId, orgId, {
          ruleId: 'SHARE_021',
          title: `${topLevelRoles.length} top-level roles detected`,
          description: 'Having many top-level roles can complicate record access management',
          recommendation: 'Consider consolidating top-level roles under a CEO/Executive role',
          severity: 'minor',
          metadataName: 'RoleHierarchy',
          metadataType: 'Role',
        })
      )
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
      id: uuidv4(),
      scanId,
      orgId,
      category: 'sharing',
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

function uuidv4(): string {
  return require('crypto').randomUUID()
}
