import type { Finding } from '../../types/finding.types'
import type { ParsedApexClass } from '../metadata/parser'

export class TechDebtAnalyzer {
  analyze(params: {
    scanId: string
    orgId: string
    classes: ParsedApexClass[]
    apiVersionThreshold?: number
  }): Finding[] {
    const findings: Finding[] = []
    const threshold = params.apiVersionThreshold ?? 55.0 // API v55 = Summer '22

    for (const cls of params.classes) {
      // TD_001: Old API version
      const apiVersion = parseFloat(cls.apiVersion ?? '60')
      if (apiVersion < threshold) {
        findings.push(this.make(params.scanId, params.orgId, {
          ruleId: 'TD_001',
          title: `Old API version: ${cls.fullName} (v${cls.apiVersion})`,
          description: `Class "${cls.fullName}" uses API v${cls.apiVersion}, which is below recommended v${threshold}`,
          recommendation: `Update to current API version (v60.0). Old API versions miss security patches and new features.`,
          severity: 'tech_debt',
          metadataName: cls.fullName,
        }))
      }

      // TD_002: Class too large (> 1000 lines)
      const lineCount = (cls.body?.split('\n').length ?? 0)
      if (lineCount > 1000) {
        findings.push(this.make(params.scanId, params.orgId, {
          ruleId: 'TD_002',
          title: `Large class: ${cls.fullName} (${lineCount} lines)`,
          description: `Class "${cls.fullName}" has ${lineCount} lines. Large classes are harder to maintain and test.`,
          recommendation: 'Refactor into smaller, single-responsibility classes',
          severity: 'tech_debt',
          metadataName: cls.fullName,
        }))
      }

      // TD_003: No test class (class > 50 lines without @isTest coverage class)
      if (
        lineCount > 50 &&
        !cls.fullName.includes('Test') &&
        !cls.fullName.includes('test') &&
        cls.body &&
        !cls.body.includes('@isTest') &&
        !cls.body.includes('@IsTest')
      ) {
        // Check it's not a test class itself
        if (!cls.body.includes('testMethod') && !cls.body.includes('@isTest')) {
          findings.push(this.make(params.scanId, params.orgId, {
            ruleId: 'TD_003',
            title: `No test coverage detected for ${cls.fullName}`,
            description: `Class "${cls.fullName}" appears to have no associated test class`,
            recommendation: 'Create a test class with ≥75% coverage. Salesforce requires 75% overall coverage for deployment.',
            severity: 'tech_debt',
            metadataName: cls.fullName,
          }))
        }
      }
    }

    return findings
  }

  private make(scanId: string, orgId: string, data: {
    ruleId: string; title: string; description: string;
    recommendation: string; severity: Finding['severity']; metadataName?: string
  }): Finding {
    return {
      id: require('crypto').randomUUID(),
      scanId, orgId, category: 'techdebt', severity: data.severity,
      ruleId: data.ruleId, title: data.title, description: data.description,
      recommendation: data.recommendation,
      metadataType: 'ApexClass', metadataName: data.metadataName ?? null,
      metadataPath: null, lineNumber: null, aiInsight: null,
      isFalsePositive: false, isReviewed: false, reviewedBy: null, reviewedAt: null,
      createdAt: new Date().toISOString(),
    }
  }
}
