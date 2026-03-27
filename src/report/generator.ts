import fs from 'fs'
import path from 'path'
import type { ReportData, ReportConfig } from '../types/report.types'
import type { Finding } from '../types/finding.types'
import { riskScoreToLevel } from '../lib/utils'

export class ReportGenerator {
  async generate(_config: ReportConfig, data: ReportData): Promise<string> {
    const templatePath = path.join(__dirname, 'templates', 'executive.html')
    let template = fs.readFileSync(templatePath, 'utf-8')

    template = template
      .replace('{{REPORT_DATE}}', new Date(data.metadata.generatedAt).toLocaleDateString())
      .replace('{{ORG_NAME}}', data.metadata.orgName)
      .replace('{{ORG_URL}}', data.metadata.orgInstanceUrl)
      .replace('{{RISK_SCORE}}', String(data.executiveSummary.riskScore))
      .replace('{{RISK_LEVEL}}', data.executiveSummary.riskLevel)
      .replace('{{CRITICAL_COUNT}}', String(data.executiveSummary.criticalCount))
      .replace('{{MEDIUM_COUNT}}', String(data.executiveSummary.mediumCount))
      .replace('{{MINOR_COUNT}}', String(data.executiveSummary.minorCount))
      .replace('{{TOTAL_COUNT}}', String(data.executiveSummary.totalFindings))
      .replace('{{AI_SUMMARY}}', data.aiSummary ?? 'AI analysis not available.')
      .replace('{{FINDINGS_ROWS}}', this.renderFindingsRows(data.findings))
      .replace('{{PREPARED_BY}}', data.metadata.preparedBy)
      .replace('{{PREPARED_FOR}}', data.metadata.preparedFor)

    return template
  }

  private renderFindingsRows(findings: ReportData['findings']): string {
    return findings.map((f) => `
      <tr>
        <td><span class="severity-badge ${f.severity}">${f.severity.toUpperCase()}</span></td>
        <td>${f.category}</td>
        <td>${this.escape(f.title)}</td>
        <td>${this.escape(f.metadataName ?? '—')}</td>
        <td>${this.escape(f.recommendation)}</td>
      </tr>
    `).join('')
  }

  private escape(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  buildReportData(params: {
    scanId: string
    orgName: string
    orgInstanceUrl: string
    scanDate: string
    riskScore: number
    findings: Finding[]
    aiSummary?: string
    preparedBy?: string
    preparedFor?: string
  }): ReportData {
    const { findings } = params

    const criticalFindings = findings.filter((f) => f.severity === 'critical')
    const mediumFindings = findings.filter((f) => f.severity === 'medium')

    const categoryMap = findings.reduce<Record<string, number>>((acc, f) => {
      acc[f.category] = (acc[f.category] ?? 0) + 1
      return acc
    }, {})

    const topCategories = Object.entries(categoryMap)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([category, count]) => ({ category, count }))

    return {
      metadata: {
        reportId: `RPT-${Date.now()}`,
        reportType: 'executive',
        generatedAt: new Date().toISOString(),
        scanId: params.scanId,
        orgName: params.orgName,
        orgInstanceUrl: params.orgInstanceUrl,
        scanDate: params.scanDate,
        preparedBy: params.preparedBy ?? 'OrgVault AI',
        preparedFor: params.preparedFor ?? params.orgName,
        version: '1.0.0',
      },
      executiveSummary: {
        riskScore: params.riskScore,
        riskLevel: riskScoreToLevel(params.riskScore),
        totalFindings: findings.length,
        criticalCount: criticalFindings.length,
        mediumCount: mediumFindings.length,
        minorCount: findings.filter((f) => f.severity === 'minor').length,
        techDebtCount: findings.filter((f) => f.severity === 'tech_debt').length,
        topCategories,
        keyRecommendations: criticalFindings.slice(0, 5).map((f) => f.recommendation ?? f.title),
      },
      findings: findings.map((f) => ({
        id: f.id,
        severity: f.severity,
        category: f.category,
        title: f.title,
        description: f.description,
        recommendation: f.recommendation ?? '',
        metadataName: f.metadataName,
        aiInsight: f.aiInsight,
      })),
      charts: [],
      aiSummary: params.aiSummary,
    }
  }
}
