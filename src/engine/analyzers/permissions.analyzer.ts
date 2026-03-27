import type { Finding } from '../../types/finding.types'
import type { ParsedProfile, ParsedPermissionSet } from '../metadata/parser'

const DANGEROUS_PERMISSIONS = [
  'ModifyAllData',
  'ViewAllData',
  'ManageUsers',
  'ResetPasswords',
  'ManageProfiles',
  'ManagePermissionSets',
  'AuthorApex',
  'CustomizeApplication',
  'InstallPackaging',
  'UploadLogFiles',
  'ManageEncryptionKeys',
  'ViewEncryptedData',
  'ViewSetup',
  'ManageDataCategories',
  'BulkApiHardDelete',
  'ManageContentPermissions',
  'ManageExchangeConfig',
]

const RISKY_API_PERMISSIONS = [
  'ApiEnabled',
  'ApiUserOnly',
]

export class PermissionsAnalyzer {
  analyze(params: {
    scanId: string
    orgId: string
    profiles: ParsedProfile[]
    permissionSets: ParsedPermissionSet[]
  }): Finding[] {
    const findings: Finding[] = []
    const { scanId, orgId, profiles, permissionSets } = params

    for (const profile of profiles) {
      findings.push(...this.analyzeProfile(scanId, orgId, profile))
    }

    for (const ps of permissionSets) {
      findings.push(...this.analyzePermissionSet(scanId, orgId, ps))
    }

    return findings
  }

  private analyzeProfile(scanId: string, orgId: string, profile: ParsedProfile): Finding[] {
    const findings: Finding[] = []

    for (const perm of profile.userPermissions) {
      if (!perm.enabled) continue

      // PERM_001: ModifyAllData on non-admin profile
      if (
        perm.name === 'ModifyAllData' &&
        !profile.fullName.toLowerCase().includes('admin') &&
        !profile.fullName.toLowerCase().includes('system')
      ) {
        findings.push(this.makeFinding(scanId, orgId, {
          ruleId: 'PERM_001',
          title: 'ModifyAllData on non-admin profile',
          description: `Profile "${profile.fullName}" has ModifyAllData, granting full edit access to all org data`,
          recommendation: 'Remove ModifyAllData from non-admin profiles. Use Object-level permissions instead.',
          severity: 'critical',
          metadataName: profile.fullName,
          metadataType: 'Profile',
        }))
      }

      // PERM_002: ViewAllData
      if (perm.name === 'ViewAllData' && !profile.fullName.toLowerCase().includes('admin')) {
        findings.push(this.makeFinding(scanId, orgId, {
          ruleId: 'PERM_002',
          title: 'ViewAllData on non-admin profile',
          description: `Profile "${profile.fullName}" has ViewAllData, allowing access to all records regardless of sharing`,
          recommendation: 'Remove ViewAllData and rely on sharing rules for record access',
          severity: 'critical',
          metadataName: profile.fullName,
          metadataType: 'Profile',
        }))
      }

      // PERM_003: AuthorApex — code execution risk
      if (perm.name === 'AuthorApex') {
        findings.push(this.makeFinding(scanId, orgId, {
          ruleId: 'PERM_003',
          title: 'AuthorApex permission granted',
          description: `Profile "${profile.fullName}" can write and deploy Apex code`,
          recommendation: 'Restrict AuthorApex to developers/admins only. Review if this profile requires code deployment.',
          severity: 'medium',
          metadataName: profile.fullName,
          metadataType: 'Profile',
        }))
      }

      // PERM_004: ManageUsers on non-admin profile
      if (perm.name === 'ManageUsers' && !profile.fullName.toLowerCase().includes('admin')) {
        findings.push(this.makeFinding(scanId, orgId, {
          ruleId: 'PERM_004',
          title: 'ManageUsers on non-admin profile',
          description: `Profile "${profile.fullName}" can create/modify users`,
          recommendation: 'Restrict ManageUsers to System Administrator profile',
          severity: 'critical',
          metadataName: profile.fullName,
          metadataType: 'Profile',
        }))
      }

      // PERM_005: ResetPasswords
      if (perm.name === 'ResetPasswords' && !profile.fullName.toLowerCase().includes('admin')) {
        findings.push(this.makeFinding(scanId, orgId, {
          ruleId: 'PERM_005',
          title: 'ResetPasswords permission on non-admin profile',
          description: `Profile "${profile.fullName}" can reset passwords for other users`,
          recommendation: 'Restrict password reset capability to admin profiles',
          severity: 'medium',
          metadataName: profile.fullName,
          metadataType: 'Profile',
        }))
      }

      // PERM_006: ManageEncryptionKeys
      if (perm.name === 'ManageEncryptionKeys') {
        findings.push(this.makeFinding(scanId, orgId, {
          ruleId: 'PERM_006',
          title: 'ManageEncryptionKeys granted',
          description: `Profile "${profile.fullName}" can manage Shield encryption keys`,
          recommendation: 'Restrict encryption key management to a dedicated security role',
          severity: 'critical',
          metadataName: profile.fullName,
          metadataType: 'Profile',
        }))
      }

      // PERM_007: BulkApiHardDelete
      if (perm.name === 'BulkApiHardDelete') {
        findings.push(this.makeFinding(scanId, orgId, {
          ruleId: 'PERM_007',
          title: 'BulkApiHardDelete permission granted',
          description: `Profile "${profile.fullName}" can permanently delete records via Bulk API`,
          recommendation: 'Remove BulkApiHardDelete unless absolutely required for data management processes',
          severity: 'medium',
          metadataName: profile.fullName,
          metadataType: 'Profile',
        }))
      }
    }

    // PERM_010: Profile has ModifyAll on specific objects
    for (const objPerm of profile.objectPermissions) {
      if (objPerm.modifyAllRecords && !profile.fullName.toLowerCase().includes('admin')) {
        findings.push(this.makeFinding(scanId, orgId, {
          ruleId: 'PERM_010',
          title: `ModifyAllRecords on ${objPerm.object}`,
          description: `Profile "${profile.fullName}" has Modify All Records on ${objPerm.object}`,
          recommendation: 'Use sharing rules to manage record access instead of Modify All Records',
          severity: 'medium',
          metadataName: profile.fullName,
          metadataType: 'Profile',
        }))
      }
    }

    return findings
  }

  private analyzePermissionSet(scanId: string, orgId: string, ps: ParsedPermissionSet): Finding[] {
    const findings: Finding[] = []

    // Check for dangerous permissions in perm sets
    for (const perm of ps.userPermissions) {
      if (!perm.enabled) continue

      if (DANGEROUS_PERMISSIONS.includes(perm.name)) {
        const isCritical = ['ModifyAllData', 'ViewAllData', 'ManageUsers', 'ManageEncryptionKeys'].includes(perm.name)

        findings.push(this.makeFinding(scanId, orgId, {
          ruleId: `PERM_PS_${perm.name.slice(0, 8).toUpperCase()}`,
          title: `Permission set grants ${perm.name}`,
          description: `Permission set "${ps.fullName ?? ps.label}" grants ${perm.name}`,
          recommendation: `Review whether ${perm.name} is truly required in this permission set`,
          severity: isCritical ? 'critical' : 'medium',
          metadataName: ps.fullName ?? ps.label,
          metadataType: 'PermissionSet',
        }))
      }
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
      category: 'permissions',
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
