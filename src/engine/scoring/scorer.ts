import type { Finding, FindingSeverity } from '../../types/finding.types'

export interface RiskScoreResult {
  score: number
  level: 'Critical' | 'High' | 'Medium' | 'Low'
  breakdown: {
    category: string
    score: number
    weight: number
    findings: number
  }[]
  criticalCount: number
  mediumCount: number
  minorCount: number
  techDebtCount: number
}

// Severity weights
const SEVERITY_WEIGHTS: Record<FindingSeverity, number> = {
  critical: 25,
  medium: 5,
  minor: 1,
  tech_debt: 0.2,
}

// Category risk multipliers (some categories are higher risk)
const CATEGORY_MULTIPLIERS: Record<string, number> = {
  sharing: 1.5,
  permissions: 1.5,
  identity: 1.4,
  apex: 1.2,
  agentforce: 1.3,
  flows: 1.0,
  lwc: 1.0,
  techdebt: 0.5,
}

export class RiskScorer {
  score(findings: Finding[]): RiskScoreResult {
    let totalScore = 0
    const categoryCounts: Record<string, Record<FindingSeverity, number>> = {}

    for (const finding of findings) {
      if (finding.isFalsePositive) continue

      const category = finding.category
      if (!categoryCounts[category]) {
        categoryCounts[category] = { critical: 0, medium: 0, minor: 0, tech_debt: 0 }
      }
      categoryCounts[category][finding.severity]++
    }

    const breakdown = Object.entries(categoryCounts).map(([category, counts]) => {
      const multiplier = CATEGORY_MULTIPLIERS[category] ?? 1.0
      let categoryScore = 0

      for (const [severity, count] of Object.entries(counts)) {
        categoryScore += count * SEVERITY_WEIGHTS[severity as FindingSeverity]
      }

      const weighted = categoryScore * multiplier
      totalScore += weighted

      return {
        category,
        score: Math.round(weighted),
        weight: multiplier,
        findings: Object.values(counts).reduce((a, b) => a + b, 0),
      }
    })

    // Normalize to 0-100 (100 = catastrophic)
    const normalizedScore = Math.min(100, Math.round(totalScore))

    return {
      score: normalizedScore,
      level: this.scoreToLevel(normalizedScore),
      breakdown: breakdown.sort((a, b) => b.score - a.score),
      criticalCount: findings.filter((f) => f.severity === 'critical' && !f.isFalsePositive).length,
      mediumCount: findings.filter((f) => f.severity === 'medium' && !f.isFalsePositive).length,
      minorCount: findings.filter((f) => f.severity === 'minor' && !f.isFalsePositive).length,
      techDebtCount: findings.filter((f) => f.severity === 'tech_debt' && !f.isFalsePositive).length,
    }
  }

  private scoreToLevel(score: number): 'Critical' | 'High' | 'Medium' | 'Low' {
    if (score >= 75) return 'Critical'
    if (score >= 50) return 'High'
    if (score >= 25) return 'Medium'
    return 'Low'
  }
}
