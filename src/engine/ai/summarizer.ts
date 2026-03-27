import type { Finding } from '../../types/finding.types'
import { ClaudeClient } from './claude.client'

export class AiSummarizer {
  private client: ClaudeClient | null = null

  private getClient(): ClaudeClient {
    if (!this.client) {
      this.client = new ClaudeClient()
    }
    return this.client
  }

  async enrichFindingsWithInsights(
    findings: Finding[],
    orgContext: { name: string; edition?: string }
  ): Promise<Finding[]> {
    if (!process.env.VITE_CLAUDE_API_KEY) {
      console.warn('Claude API key not configured — skipping AI insights')
      return findings
    }

    try {
      const client = this.getClient()
      // Only enrich critical and medium findings to control costs
      const toEnrich = findings.filter(
        (f) => f.severity === 'critical' || f.severity === 'medium'
      )

      const insights = await client.analyzeFindingsBatch(toEnrich, orgContext)

      return findings.map((f) => ({
        ...f,
        aiInsight: insights.get(f.id) ?? null,
      }))
    } catch (err) {
      console.error('AI enrichment failed:', err)
      return findings
    }
  }

  async generateSummary(params: {
    orgName: string
    riskScore: number
    findings: Finding[]
    edition?: string
  }): Promise<string | null> {
    if (!process.env.VITE_CLAUDE_API_KEY) return null

    try {
      const client = this.getClient()
      return client.generateExecutiveSummary({
        orgName: params.orgName,
        riskScore: params.riskScore,
        criticalCount: params.findings.filter((f) => f.severity === 'critical').length,
        mediumCount: params.findings.filter((f) => f.severity === 'medium').length,
        minorCount: params.findings.filter((f) => f.severity === 'minor').length,
        topFindings: params.findings
          .filter((f) => f.severity === 'critical' || f.severity === 'medium')
          .slice(0, 10),
        edition: params.edition,
      })
    } catch (err) {
      console.error('Summary generation failed:', err)
      return null
    }
  }
}
