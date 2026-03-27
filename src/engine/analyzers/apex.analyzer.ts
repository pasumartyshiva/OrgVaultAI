import type { Finding } from '../../types/finding.types'
import type { ParsedApexClass } from '../metadata/parser'

interface ApexRule {
  id: string
  name: string
  pattern: RegExp
  negativePattern?: RegExp
  severity: Finding['severity']
  description: string
  recommendation: string
}

const APEX_RULES: ApexRule[] = [
  // ─── Injection ────────────────────────────────────────────────────────────
  {
    id: 'APEX_001',
    name: 'SOQL Injection',
    pattern: /Database\.(query|queryWithBinds)\s*\(\s*['"]\s*SELECT.*\+\s*(?!String\.escapeSingleQuotes)/i,
    severity: 'critical',
    description: 'Dynamic SOQL with string concatenation without escapeSingleQuotes() — SOQL injection risk',
    recommendation: 'Use String.escapeSingleQuotes() or bind variables (:variable) in dynamic SOQL',
  },
  {
    id: 'APEX_002',
    name: 'SOSL Injection',
    pattern: /Search\.query\s*\(\s*['"]\s*FIND.*\+/i,
    severity: 'critical',
    description: 'Dynamic SOSL with string concatenation — SOSL injection risk',
    recommendation: 'Use String.escapeSingleQuotes() in SOSL queries',
  },

  // ─── Governor Limits ──────────────────────────────────────────────────────
  {
    id: 'APEX_010',
    name: 'DML inside loop',
    pattern: /for\s*\([^)]*\)\s*\{[^}]*\b(insert|update|delete|upsert|undelete)\b/si,
    severity: 'medium',
    description: 'DML statement inside a loop — governor limit violation risk',
    recommendation: 'Collect records in a list outside the loop and execute a single bulk DML',
  },
  {
    id: 'APEX_011',
    name: 'SOQL inside loop',
    pattern: /for\s*\([^)]*\)\s*\{[^}]*\[\s*SELECT/si,
    severity: 'medium',
    description: 'SOQL query inside a for loop — hits 100 SOQL per transaction limit quickly',
    recommendation: 'Move SOQL queries outside loops and use maps/lists to process records',
  },

  // ─── Security ─────────────────────────────────────────────────────────────
  {
    id: 'APEX_020',
    name: 'Without Sharing class',
    pattern: /\bwithout\s+sharing\b/i,
    severity: 'medium',
    description: 'Class declared "without sharing" runs in system context, bypassing record-level security',
    recommendation: 'Use "with sharing" unless system context is explicitly required. Document why.',
  },
  {
    id: 'APEX_021',
    name: 'No sharing declaration',
    pattern: /^(?!.*(with sharing|without sharing|inherited sharing)).*\bclass\b/im,
    severity: 'minor',
    description: 'Class has no sharing declaration — defaults to "without sharing" in most contexts',
    recommendation: 'Add explicit sharing declaration (with sharing, without sharing, or inherited sharing)',
  },
  {
    id: 'APEX_022',
    name: 'Hardcoded Salesforce ID',
    pattern: /['"]\b[0-9A-Za-z]{15}(?:[0-9A-Za-z]{3})?\b['"]/,
    severity: 'medium',
    description: 'Hardcoded Salesforce record ID detected — IDs differ between orgs/sandboxes',
    recommendation: 'Use Custom Labels, Custom Metadata Types, or SOQL to retrieve IDs dynamically',
  },
  {
    id: 'APEX_023',
    name: 'Hardcoded URL',
    pattern: /['"]https?:\/\/[a-zA-Z0-9.-]+\.salesforce\.com/i,
    severity: 'medium',
    description: 'Hardcoded Salesforce URL — will break in sandbox or after org migration',
    recommendation: 'Use URL.getOrgDomainUrl() or custom settings instead of hardcoded URLs',
  },

  // ─── Callouts ─────────────────────────────────────────────────────────────
  {
    id: 'APEX_030',
    name: 'Callout in trigger',
    pattern: /trigger\s+\w+\s+on\s+\w+.*Http\w+\.send|new\s+Http\(\)/si,
    severity: 'critical',
    description: 'HTTP callout detected in trigger context — not allowed without @future or Queueable',
    recommendation: 'Move callouts to @future methods or Queueable/Schedulable classes',
  },
  {
    id: 'APEX_031',
    name: 'Callout without timeout',
    pattern: /HttpRequest\s+\w+\s*=\s*new\s+HttpRequest\(\)/i,
    negativePattern: /\.setTimeout\s*\(/i,
    severity: 'minor',
    description: 'HttpRequest without explicit timeout — default timeout may cause issues',
    recommendation: 'Set explicit timeout with request.setTimeout(ms)',
  },

  // ─── Error Handling ───────────────────────────────────────────────────────
  {
    id: 'APEX_040',
    name: 'Empty catch block',
    pattern: /catch\s*\([^)]*\)\s*\{\s*\}/,
    severity: 'medium',
    description: 'Empty catch block swallows exceptions silently',
    recommendation: 'At minimum log the exception: System.debug(LoggingLevel.ERROR, e.getMessage())',
  },
  {
    id: 'APEX_041',
    name: 'Catch Exception (too broad)',
    pattern: /catch\s*\(\s*Exception\s+/i,
    severity: 'minor',
    description: 'Catching base Exception class — too broad, may mask specific errors',
    recommendation: 'Catch specific exception types (DmlException, QueryException, etc.)',
  },

  // ─── Data Security ────────────────────────────────────────────────────────
  {
    id: 'APEX_050',
    name: 'Unencrypted sensitive data in debug',
    pattern: /System\.debug\s*\(.*(?:password|secret|token|key|ssn|credit)/i,
    severity: 'critical',
    description: 'Sensitive data (password/token/key) logged via System.debug',
    recommendation: 'Never log credentials or sensitive data. Remove or mask debug statements.',
  },
  {
    id: 'APEX_051',
    name: 'System.debug in production',
    pattern: /System\.debug\s*\(/i,
    severity: 'tech_debt',
    description: 'System.debug statements impact performance and clutter debug logs',
    recommendation: 'Remove debug statements or gate with debug level check before production',
  },

  // ─── Code Quality ─────────────────────────────────────────────────────────
  {
    id: 'APEX_060',
    name: 'Commented-out code block',
    pattern: /\/\*[\s\S]{100,}?\*\//,
    severity: 'tech_debt',
    description: 'Large commented-out code block detected',
    recommendation: 'Remove dead code. Use version control (Git) instead of commenting out code.',
  },
  {
    id: 'APEX_061',
    name: 'TODO/FIXME/HACK comments',
    pattern: /\/\/\s*(TODO|FIXME|HACK|XXX|BUG)\s*:/i,
    severity: 'tech_debt',
    description: 'Unresolved TODO/FIXME/HACK comment in code',
    recommendation: 'Address outstanding TODOs or track them in a proper issue tracker',
  },
]

export class ApexAnalyzer {
  analyze(params: {
    scanId: string
    orgId: string
    classes: ParsedApexClass[]
  }): Finding[] {
    const findings: Finding[] = []

    for (const cls of params.classes) {
      if (!cls.body) continue
      const classFindings = this.analyzeClass(params.scanId, params.orgId, cls)
      findings.push(...classFindings)
    }

    return findings
  }

  private analyzeClass(scanId: string, orgId: string, cls: ParsedApexClass): Finding[] {
    const findings: Finding[] = []
    const lines = cls.body.split('\n')

    for (const rule of APEX_RULES) {
      // Per-line analysis for line number tracking
      let matched = false

      for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
        const line = lines[lineIdx]
        if (rule.pattern.test(line)) {
          if (rule.negativePattern && rule.negativePattern.test(cls.body)) continue

          findings.push({
            id: require('crypto').randomUUID(),
            scanId,
            orgId,
            category: 'apex',
            severity: rule.severity,
            ruleId: rule.id,
            title: `${rule.name} in ${cls.fullName}`,
            description: rule.description,
            recommendation: rule.recommendation,
            metadataType: 'ApexClass',
            metadataName: cls.fullName,
            metadataPath: `classes/${cls.fullName}.cls`,
            lineNumber: lineIdx + 1,
            aiInsight: null,
            isFalsePositive: false,
            isReviewed: false,
            reviewedBy: null,
            reviewedAt: null,
            createdAt: new Date().toISOString(),
          })

          matched = true
          // For most rules, one finding per class is enough (avoid duplicates)
          if (rule.id !== 'APEX_051') break
        }
      }

      // Full-body pattern match for multi-line rules if line-by-line didn't catch it
      if (!matched && rule.pattern.flags.includes('s')) {
        if (rule.pattern.test(cls.body)) {
          if (rule.negativePattern && rule.negativePattern.test(cls.body)) continue
          findings.push({
            id: require('crypto').randomUUID(),
            scanId,
            orgId,
            category: 'apex',
            severity: rule.severity,
            ruleId: rule.id,
            title: `${rule.name} in ${cls.fullName}`,
            description: rule.description,
            recommendation: rule.recommendation,
            metadataType: 'ApexClass',
            metadataName: cls.fullName,
            metadataPath: `classes/${cls.fullName}.cls`,
            lineNumber: null,
            aiInsight: null,
            isFalsePositive: false,
            isReviewed: false,
            reviewedBy: null,
            reviewedAt: null,
            createdAt: new Date().toISOString(),
          })
        }
      }
    }

    return findings
  }
}
