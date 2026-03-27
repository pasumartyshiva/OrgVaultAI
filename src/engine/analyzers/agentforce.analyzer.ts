import type { Finding } from '../../types/finding.types'

export interface AgentforceAgent {
  fullName: string
  label?: string
  agentType?: string
  topics?: AgentTopic[]
  actions?: AgentAction[]
  channels?: string[]
}

export interface AgentTopic {
  fullName: string
  description?: string
  scope?: string
}

export interface AgentAction {
  fullName: string
  type?: string
  apiName?: string
  requiresConfirmation?: boolean
}

export class AgentforceAnalyzer {
  analyze(params: { scanId: string; orgId: string; agents: AgentforceAgent[] }): Finding[] {
    const findings: Finding[] = []

    for (const agent of params.agents) {
      findings.push(...this.analyzeAgent(params.scanId, params.orgId, agent))
    }

    return findings
  }

  private analyzeAgent(scanId: string, orgId: string, agent: AgentforceAgent): Finding[] {
    const findings: Finding[] = []

    // AGENT_001: Agent with DML actions and no confirmation required
    const dmlActions = (agent.actions ?? []).filter(
      (a) => (a.type === 'CreateRecord' || a.type === 'UpdateRecord' || a.type === 'DeleteRecord') &&
              !a.requiresConfirmation
    )
    if (dmlActions.length > 0) {
      findings.push(this.make(scanId, orgId, {
        ruleId: 'AGENT_001',
        title: `Agentforce agent has unconfirmed write actions`,
        description: `Agent "${agent.label ?? agent.fullName}" has ${dmlActions.length} record-writing actions without confirmation`,
        recommendation: 'Enable requiresConfirmation on DML actions to prevent accidental data modification',
        severity: 'critical',
        metadataName: agent.fullName,
      }))
    }

    // AGENT_002: Agent accessible via external channels
    const externalChannels = (agent.channels ?? []).filter(
      (c) => c.toLowerCase().includes('external') || c.toLowerCase().includes('public') || c.toLowerCase().includes('web')
    )
    if (externalChannels.length > 0) {
      findings.push(this.make(scanId, orgId, {
        ruleId: 'AGENT_002',
        title: 'Agentforce agent exposed on external channel',
        description: `Agent "${agent.label ?? agent.fullName}" is accessible on: ${externalChannels.join(', ')}`,
        recommendation: 'Review data access scope for externally accessible agents. Apply topic-level access restrictions.',
        severity: 'medium',
        metadataName: agent.fullName,
      }))
    }

    // AGENT_003: Agent topics with overly broad scope
    for (const topic of (agent.topics ?? [])) {
      if (!topic.description || topic.description.length < 20) {
        findings.push(this.make(scanId, orgId, {
          ruleId: 'AGENT_003',
          title: `Agent topic "${topic.fullName}" has inadequate description`,
          description: `Topic "${topic.fullName}" lacks a proper description, which may cause the LLM to misinterpret scope`,
          recommendation: 'Provide clear, specific topic descriptions to constrain AI behavior appropriately',
          severity: 'minor',
          metadataName: agent.fullName,
        }))
      }
    }

    // AGENT_004: Agent without channel restrictions
    if (!agent.channels || agent.channels.length === 0) {
      findings.push(this.make(scanId, orgId, {
        ruleId: 'AGENT_004',
        title: 'Agentforce agent has no channel restrictions',
        description: `Agent "${agent.label ?? agent.fullName}" has no channel configuration`,
        recommendation: 'Configure explicit channels to control where the agent can be accessed',
        severity: 'medium',
        metadataName: agent.fullName,
      }))
    }

    return findings
  }

  private make(scanId: string, orgId: string, data: {
    ruleId: string; title: string; description: string;
    recommendation: string; severity: Finding['severity']; metadataName?: string
  }): Finding {
    return {
      id: require('crypto').randomUUID(),
      scanId, orgId, category: 'agentforce', severity: data.severity,
      ruleId: data.ruleId, title: data.title, description: data.description,
      recommendation: data.recommendation,
      metadataType: 'AIApplication', metadataName: data.metadataName ?? null,
      metadataPath: null, lineNumber: null, aiInsight: null,
      isFalsePositive: false, isReviewed: false, reviewedBy: null, reviewedAt: null,
      createdAt: new Date().toISOString(),
    }
  }
}
