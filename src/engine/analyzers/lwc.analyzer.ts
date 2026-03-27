import type { Finding } from '../../types/finding.types'

export interface LwcComponent {
  fullName: string
  jsSource?: string
  htmlSource?: string
  metaXml?: string
}

export class LwcAnalyzer {
  analyze(params: { scanId: string; orgId: string; components: LwcComponent[] }): Finding[] {
    const findings: Finding[] = []
    for (const comp of params.components) {
      findings.push(...this.analyzeComponent(params.scanId, params.orgId, comp))
    }
    return findings
  }

  private analyzeComponent(scanId: string, orgId: string, comp: LwcComponent): Finding[] {
    const findings: Finding[] = []
    const js = comp.jsSource ?? ''
    const html = comp.htmlSource ?? ''

    // LWC_001: innerHTML / outerHTML usage (XSS risk)
    if (/\.innerHTML\s*=|\.outerHTML\s*=/.test(js)) {
      findings.push(this.make(scanId, orgId, {
        ruleId: 'LWC_001',
        title: `XSS risk: innerHTML assignment in ${comp.fullName}`,
        description: 'Direct innerHTML assignment can lead to XSS vulnerabilities',
        recommendation: 'Use LWC template rendering instead of innerHTML. If necessary, sanitize with DOMPurify.',
        severity: 'critical', metadataName: comp.fullName,
      }))
    }

    // LWC_002: lwc:dom="manual" (bypasses Locker Service)
    if (/lwc:dom\s*=\s*["']manual["']/.test(html)) {
      findings.push(this.make(scanId, orgId, {
        ruleId: 'LWC_002',
        title: `lwc:dom="manual" bypasses Locker Service in ${comp.fullName}`,
        description: 'Manual DOM manipulation bypasses LWC security encapsulation',
        recommendation: 'Avoid lwc:dom="manual" unless absolutely required. Document the reason.',
        severity: 'medium', metadataName: comp.fullName,
      }))
    }

    // LWC_003: Hard-coded production URLs
    if (/https?:\/\/[a-zA-Z0-9.-]+\.salesforce\.com/i.test(js)) {
      findings.push(this.make(scanId, orgId, {
        ruleId: 'LWC_003',
        title: `Hardcoded Salesforce URL in ${comp.fullName}`,
        description: 'Hardcoded URLs will break in sandbox environments',
        recommendation: 'Use @salesforce/apex calls or custom labels for dynamic URLs',
        severity: 'medium', metadataName: comp.fullName,
      }))
    }

    // LWC_004: console.log in production code
    if (/console\.(log|warn|error|debug)\s*\(/.test(js)) {
      findings.push(this.make(scanId, orgId, {
        ruleId: 'LWC_004',
        title: `console.log in LWC ${comp.fullName}`,
        description: 'Debug console statements in production component',
        recommendation: 'Remove console statements before deploying to production',
        severity: 'tech_debt', metadataName: comp.fullName,
      }))
    }

    // LWC_005: eval() usage
    if (/\beval\s*\(/.test(js)) {
      findings.push(this.make(scanId, orgId, {
        ruleId: 'LWC_005',
        title: `eval() usage in ${comp.fullName}`,
        description: 'eval() is dangerous and violates Content Security Policy',
        recommendation: 'Refactor to avoid eval(). Use JSON.parse() for data parsing.',
        severity: 'critical', metadataName: comp.fullName,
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
      scanId, orgId, category: 'lwc', severity: data.severity,
      ruleId: data.ruleId, title: data.title, description: data.description,
      recommendation: data.recommendation,
      metadataType: 'LightningComponentBundle', metadataName: data.metadataName ?? null,
      metadataPath: null, lineNumber: null, aiInsight: null,
      isFalsePositive: false, isReviewed: false, reviewedBy: null, reviewedAt: null,
      createdAt: new Date().toISOString(),
    }
  }
}
