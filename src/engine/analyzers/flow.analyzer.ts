import type { Finding } from '../../types/finding.types'
import type { ParsedFlow } from '../metadata/parser'

export class FlowAnalyzer {
  analyze(params: { scanId: string; orgId: string; flows: ParsedFlow[] }): Finding[] {
    const findings: Finding[] = []
    for (const flow of params.flows) {
      findings.push(...this.analyzeFlow(params.scanId, params.orgId, flow))
    }
    return findings
  }

  private analyzeFlow(scanId: string, orgId: string, flow: ParsedFlow): Finding[] {
    const findings: Finding[] = []

    // FLOW_001: System mode (no record-level security)
    if (flow.runInMode === 'SystemModeWithoutSharing') {
      findings.push(this.make(scanId, orgId, {
        ruleId: 'FLOW_001',
        title: `Flow runs in System Mode Without Sharing`,
        description: `Flow "${flow.label ?? flow.fullName}" runs in SystemModeWithoutSharing, bypassing all record-level security`,
        recommendation: 'Change to DefaultMode or SystemModeWithSharing unless system context is explicitly required',
        severity: 'critical',
        metadataName: flow.fullName,
      }))
    }

    // FLOW_002: System mode with sharing (medium risk)
    if (flow.runInMode === 'SystemModeWithSharing') {
      findings.push(this.make(scanId, orgId, {
        ruleId: 'FLOW_002',
        title: `Flow runs in System Mode With Sharing`,
        description: `Flow "${flow.label ?? flow.fullName}" runs with elevated permissions`,
        recommendation: 'Use DefaultMode where possible to run flows in user context',
        severity: 'medium',
        metadataName: flow.fullName,
      }))
    }

    // FLOW_003: Deactivated flow still references active records
    if (flow.status === 'Obsolete') {
      findings.push(this.make(scanId, orgId, {
        ruleId: 'FLOW_003',
        title: 'Obsolete flow not deleted',
        description: `Flow "${flow.label ?? flow.fullName}" is marked Obsolete but not deleted`,
        recommendation: 'Delete obsolete flows to reduce maintenance overhead and potential confusion',
        severity: 'tech_debt',
        metadataName: flow.fullName,
      }))
    }

    // FLOW_004: Record-triggered flow with no error handling
    if (
      flow.triggerType === 'RecordBeforeSave' ||
      flow.triggerType === 'RecordAfterSave'
    ) {
      findings.push(this.make(scanId, orgId, {
        ruleId: 'FLOW_004',
        title: 'Record-triggered flow — verify error handling',
        description: `Flow "${flow.label ?? flow.fullName}" is record-triggered. Errors will roll back the DML operation.`,
        recommendation: 'Add fault connectors to handle errors gracefully and avoid cryptic error messages for users',
        severity: 'minor',
        metadataName: flow.fullName,
      }))
    }

    return findings
  }

  private make(scanId: string, orgId: string, data: {
    ruleId: string
    title: string
    description: string
    recommendation: string
    severity: Finding['severity']
    metadataName?: string
  }): Finding {
    return {
      id: require('crypto').randomUUID(),
      scanId, orgId, category: 'flows',
      severity: data.severity,
      ruleId: data.ruleId, title: data.title,
      description: data.description, recommendation: data.recommendation,
      metadataType: 'Flow', metadataName: data.metadataName ?? null,
      metadataPath: null, lineNumber: null, aiInsight: null,
      isFalsePositive: false, isReviewed: false, reviewedBy: null, reviewedAt: null,
      createdAt: new Date().toISOString(),
    }
  }
}
