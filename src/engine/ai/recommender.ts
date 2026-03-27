import type { Finding } from '../../types/finding.types'
import { ClaudeClient } from './claude.client'

export interface RemediationPlan {
  priority: 'immediate' | 'short-term' | 'medium-term' | 'backlog'
  title: string
  findings: Finding[]
  estimatedEffort: string
  steps: string[]
}

export class AiRecommender {
  async generateRemediationPlan(
    findings: Finding[],
    orgContext: { name: string }
  ): Promise<RemediationPlan[]> {
    if (!process.env.VITE_CLAUDE_API_KEY) {
      return this.generateBasicPlan(findings)
    }

    try {
      const client = new ClaudeClient()
      const criticals = findings.filter((f) => f.severity === 'critical')
      const mediums = findings.filter((f) => f.severity === 'medium')

      const prompt = `You are a Salesforce architect creating a prioritized remediation plan.

Org: ${orgContext.name}
Critical findings: ${criticals.length}
Medium findings: ${mediums.length}

Top critical issues:
${criticals.slice(0, 10).map((f) => `- ${f.title} (${f.ruleId}): ${f.recommendation}`).join('\n')}

Return a JSON array of remediation items with this structure:
[{
  "priority": "immediate|short-term|medium-term|backlog",
  "title": "...",
  "ruleIds": ["PERM_001", ...],
  "estimatedEffort": "...",
  "steps": ["step1", "step2", ...]
}]

Group related findings. Return only JSON, no other text.`

      const response = await client['client'].messages.create({
        model: process.env.VITE_CLAUDE_MODEL ?? 'claude-sonnet-4-6',
        max_tokens: 2048,
        messages: [{ role: 'user', content: prompt }],
      })

      const content = response.content[0]
      if (content.type !== 'text') return this.generateBasicPlan(findings)

      const parsed = JSON.parse(content.text) as Array<{
        priority: RemediationPlan['priority']
        title: string
        ruleIds: string[]
        estimatedEffort: string
        steps: string[]
      }>

      return parsed.map((item) => ({
        priority: item.priority,
        title: item.title,
        findings: findings.filter((f) => item.ruleIds.includes(f.ruleId)),
        estimatedEffort: item.estimatedEffort,
        steps: item.steps,
      }))
    } catch {
      return this.generateBasicPlan(findings)
    }
  }

  private generateBasicPlan(findings: Finding[]): RemediationPlan[] {
    const criticals = findings.filter((f) => f.severity === 'critical')
    const mediums = findings.filter((f) => f.severity === 'medium')
    const minors = findings.filter((f) => f.severity === 'minor')
    const techDebt = findings.filter((f) => f.severity === 'tech_debt')

    return [
      {
        priority: 'immediate' as const,
        title: 'Address Critical Security Issues',
        findings: criticals,
        estimatedEffort: `${Math.ceil(criticals.length * 0.5)} hours`,
        steps: criticals.slice(0, 5).map((f) => f.recommendation ?? f.title),
      },
      {
        priority: 'short-term' as const,
        title: 'Remediate Medium Risk Issues',
        findings: mediums,
        estimatedEffort: `${Math.ceil(mediums.length * 0.25)} hours`,
        steps: mediums.slice(0, 5).map((f) => f.recommendation ?? f.title),
      },
      {
        priority: 'medium-term' as const,
        title: 'Address Minor Issues',
        findings: minors,
        estimatedEffort: `${Math.ceil(minors.length * 0.1)} hours`,
        steps: minors.slice(0, 5).map((f) => f.recommendation ?? f.title),
      },
      {
        priority: 'backlog' as const,
        title: 'Technical Debt Reduction',
        findings: techDebt,
        estimatedEffort: `${Math.ceil(techDebt.length * 0.05)} hours`,
        steps: ['Review and prioritize tech debt items in next sprint planning'],
      },
    ].filter((plan) => plan.findings.length > 0)
  }
}
