/**
 * Industry benchmarks for Salesforce security posture scoring.
 * Used to contextualize risk scores in reports.
 */

export interface Benchmark {
  tier: string
  description: string
  avgRiskScore: number
  avgCriticalFindings: number
  avgTotalFindings: number
}

export const INDUSTRY_BENCHMARKS: Benchmark[] = [
  {
    tier: 'Best in Class',
    description: 'Top 10% of orgs — mature security program, regular audits',
    avgRiskScore: 8,
    avgCriticalFindings: 0,
    avgTotalFindings: 12,
  },
  {
    tier: 'Good',
    description: 'Top 25% — security-conscious with minor issues',
    avgRiskScore: 22,
    avgCriticalFindings: 1,
    avgTotalFindings: 35,
  },
  {
    tier: 'Average',
    description: 'Median enterprise Salesforce org',
    avgRiskScore: 48,
    avgCriticalFindings: 3,
    avgTotalFindings: 72,
  },
  {
    tier: 'Below Average',
    description: 'Bottom 25% — accumulated technical debt, security gaps',
    avgRiskScore: 71,
    avgCriticalFindings: 6,
    avgTotalFindings: 110,
  },
  {
    tier: 'Critical',
    description: 'Bottom 10% — immediate remediation required',
    avgRiskScore: 88,
    avgCriticalFindings: 12,
    avgTotalFindings: 180,
  },
]

export function compareToBenchmark(riskScore: number): Benchmark {
  for (const benchmark of INDUSTRY_BENCHMARKS) {
    if (riskScore <= benchmark.avgRiskScore) return benchmark
  }
  return INDUSTRY_BENCHMARKS[INDUSTRY_BENCHMARKS.length - 1]
}

export function getPercentile(riskScore: number): number {
  if (riskScore <= 8) return 90
  if (riskScore <= 22) return 75
  if (riskScore <= 48) return 50
  if (riskScore <= 71) return 25
  return 10
}
