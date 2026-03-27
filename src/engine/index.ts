/**
 * OrgVault AI Engine — Entry Point
 *
 * The engine is the core of OrgVault AI. It runs in the Electron main process
 * and never touches the renderer directly (all communication via IPC).
 *
 * Architecture:
 * 1. MetadataFetcher — pulls metadata from Salesforce (chunked/paginated)
 * 2. MetadataParser  — normalizes raw API responses to typed objects
 * 3. MetadataCache   — SQLite cache to avoid re-fetching unchanged metadata
 * 4. Analyzers       — domain-specific rules engines (sharing, permissions, apex, etc.)
 * 5. Scorer          — aggregates findings into a risk score
 * 6. AI Client       — batches findings to Claude for insights + executive summary
 */

export { MetadataFetcher } from './metadata/fetcher'
export { MetadataParser } from './metadata/parser'
export { MetadataCache } from './metadata/cache'

export { SharingAnalyzer } from './analyzers/sharing.analyzer'
export { PermissionsAnalyzer } from './analyzers/permissions.analyzer'
export { IdentityAnalyzer } from './analyzers/identity.analyzer'
export { ApexAnalyzer } from './analyzers/apex.analyzer'
export { FlowAnalyzer } from './analyzers/flow.analyzer'
export { LwcAnalyzer } from './analyzers/lwc.analyzer'
export { AgentforceAnalyzer } from './analyzers/agentforce.analyzer'
export { TechDebtAnalyzer } from './analyzers/techdebt.analyzer'

export { RiskScorer } from './scoring/scorer'
export { ClaudeClient } from './ai/claude.client'
export { AiSummarizer } from './ai/summarizer'
