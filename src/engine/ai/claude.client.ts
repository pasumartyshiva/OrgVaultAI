import Anthropic from '@anthropic-ai/sdk'
import type { Finding } from '../../types/finding.types'

const MODEL = process.env.VITE_CLAUDE_MODEL ?? 'claude-sonnet-4-6'
const MAX_TOKENS = 4096
const BATCH_SIZE = 50 // Max findings per Claude call

export interface AnalysisBatch {
  batchId: string
  scanId: string
  batchType: 'insights' | 'summary' | 'recommendations'
  inputTokens: number
  outputTokens: number
}

export class ClaudeClient {
  private client: Anthropic

  constructor(apiKey?: string) {
    const key = apiKey ?? process.env.VITE_CLAUDE_API_KEY ?? ''
    if (!key) {
      throw new Error('Claude API key not configured. Set VITE_CLAUDE_API_KEY in .env')
    }
    this.client = new Anthropic({ apiKey: key })
  }

  /**
   * Batch-analyzes findings for AI insights.
   * Never called once per finding — always processes in batches.
   */
  async analyzeFindingsBatch(
    findings: Finding[],
    orgContext: { name: string; edition?: string }
  ): Promise<Map<string, string>> {
    const insights = new Map<string, string>()

    // Process in batches to respect token limits and cost
    for (let i = 0; i < findings.length; i += BATCH_SIZE) {
      const batch = findings.slice(i, i + BATCH_SIZE)
      const batchInsights = await this.processBatch(batch, orgContext)

      for (const [id, insight] of batchInsights) {
        insights.set(id, insight)
      }
    }

    return insights
  }

  private async processBatch(
    findings: Finding[],
    orgContext: { name: string; edition?: string }
  ): Promise<Map<string, string>> {
    const findingsJson = findings.map((f) => ({
      id: f.id,
      severity: f.severity,
      category: f.category,
      ruleId: f.ruleId,
      title: f.title,
      description: f.description,
      metadataType: f.metadataType,
      metadataName: f.metadataName,
    }))

    const prompt = `You are a Salesforce security expert analyzing findings from an automated security scan.

Org: ${orgContext.name} (${orgContext.edition ?? 'Unknown'} edition)

Below are ${findings.length} security findings. For each finding, provide a brief (1-2 sentence) contextual insight that goes beyond the finding description — explain the real-world risk or a practical remediation tip specific to this type of org.

Return ONLY a JSON object with finding IDs as keys and insights as values. No other text.

Findings:
${JSON.stringify(findingsJson, null, 2)}`

    const response = await this.client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      messages: [{ role: 'user', content: prompt }],
    })

    const content = response.content[0]
    if (content.type !== 'text') return new Map()

    try {
      const parsed = JSON.parse(content.text) as Record<string, string>
      return new Map(Object.entries(parsed))
    } catch {
      return new Map()
    }
  }

  async generateExecutiveSummary(params: {
    orgName: string
    riskScore: number
    criticalCount: number
    mediumCount: number
    minorCount: number
    topFindings: Finding[]
    edition?: string
  }): Promise<string> {
    const { orgName, riskScore, criticalCount, mediumCount, minorCount, topFindings } = params

    const topFindingsSummary = topFindings.slice(0, 10).map((f) =>
      `- [${f.severity.toUpperCase()}] ${f.title} (${f.category})`
    ).join('\n')

    const prompt = `You are a senior Salesforce security consultant writing an executive summary for a client.

Org: ${orgName}
Risk Score: ${riskScore}/100
Critical: ${criticalCount} | Medium: ${mediumCount} | Minor: ${minorCount}

Top findings:
${topFindingsSummary}

Write a 3-4 paragraph executive summary that:
1. States the overall security posture clearly
2. Highlights the most critical risks and their business impact
3. Provides clear prioritized recommendations
4. Sets realistic expectations for remediation effort

Write in professional business language, not technical jargon. No markdown headers.`

    const response = await this.client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    })

    const content = response.content[0]
    if (content.type !== 'text') return ''
    return content.text
  }
}
