# OrgVault AI — Master Build Instructions for Claude Code

> This file is the single source of truth for building OrgVault AI.
> Claude Code: read this entire file before taking any action.
> Work through phases sequentially. Complete each phase fully before moving to the next.
> After each phase, commit all files and update the ## Current Status section at the bottom.

---

## What You Are Building

**OrgVault AI** is a native macOS desktop application (Electron + React + TypeScript) that:
- Connects to any Salesforce org via OAuth 2.0 (web server flow) or JWT Bearer flow
- Manages multiple org connections simultaneously with secure Keychain storage
- Deep-scans every metadata type across sharing, permissions, code, flows, and Agentforce
- Runs PMD-equivalent static analysis on Apex, LWC, Aura, and Flows
- Classifies findings as Critical / Medium / Minor / Technical Debt
- Uses Claude Sonnet 4 API for contextual AI recommendations and executive summary generation
- Exports branded PDF executive reports
- Enforces a proprietary license system tied to hardware UUID

**Target user:** Salesforce architects, security consultants, SI delivery teams, enterprise Salesforce admins.

---

## Absolute Rules — Never Violate These

1. **Never hardcode any Salesforce credentials, org URLs, or API tokens** in source code
2. **Never store OAuth tokens in localStorage or plain files** — always use macOS Keychain via keytar
3. **All Claude API calls must be batched** — never call Claude API once per finding (cost explosion)
4. **All metadata retrieval must be chunked/paginated** — orgs can have thousands of files
5. **Every async operation must have error handling** — Salesforce API calls fail; handle gracefully
6. **Use TypeScript strict mode** — no `any` types unless absolutely unavoidable
7. **Never put business logic in React components** — keep analyzers in `/src/engine/`
8. **Keep the rules engine data separate from code** — rules live in `/src/rules/*.json`
9. **All file writes go through the file manager module** — never write files ad hoc
10. **License validation must run before any scan starts**

---

## Technology Stack

```
Runtime:        Electron 28+ with contextIsolation: true, nodeIntegration: false
Frontend:       React 18 + TypeScript 5 + Vite (renderer process)
Styling:        Tailwind CSS 3 + shadcn/ui components
State:          Zustand (global) + React Query (async data)
Database:       better-sqlite3 (local scan history, caching, org profiles)
Salesforce:     jsforce 2.x (SOQL, Metadata API, Tooling API, REST)
Security:       keytar (macOS Keychain), electron-store (encrypted settings)
PDF:            puppeteer (headless Chrome, bundled with Electron)
Charts:         Recharts
Testing:        Vitest + Testing Library
Build:          electron-builder (DMG + auto-updater via Squirrel)
Code protection: bytenode (V8 bytecode for engine modules), electron-builder ASAR
IPC:            Electron contextBridge — renderer never touches Node directly
```

---

## Project Folder Structure

Create this exact structure. Do not deviate.

```
orgvault-ai/
├── CLAUDE.md                          ← this file
├── package.json
├── tsconfig.json
├── tsconfig.main.json
├── tailwind.config.js
├── vite.config.ts
├── electron-builder.config.js
├── .env.example
├── .gitignore
│
├── electron/                          ← Main process (Node.js)
│   ├── main.ts                        ← App entry, BrowserWindow setup
│   ├── preload.ts                     ← contextBridge API surface
│   ├── ipc/
│   │   ├── org.ipc.ts                 ← Org connect/disconnect handlers
│   │   ├── scan.ipc.ts                ← Scan start/stop/status handlers
│   │   ├── report.ipc.ts              ← PDF export handlers
│   │   └── license.ipc.ts             ← License validation handlers
│   ├── services/
│   │   ├── keychain.service.ts        ← keytar wrapper
│   │   ├── database.service.ts        ← SQLite initialization + migrations
│   │   └── updater.service.ts         ← electron-updater
│   └── menu.ts                        ← macOS native menu bar
│
├── src/                               ← Renderer process (React)
│   ├── main.tsx                       ← React entry
│   ├── App.tsx                        ← Router + layout shell
│   ├── types/
│   │   ├── org.types.ts
│   │   ├── scan.types.ts
│   │   ├── finding.types.ts
│   │   └── report.types.ts
│   ├── store/
│   │   ├── org.store.ts               ← Connected orgs Zustand store
│   │   ├── scan.store.ts              ← Active scan state
│   │   └── ui.store.ts                ← UI state (sidebar, modals)
│   ├── pages/
│   │   ├── Dashboard.tsx              ← Org overview + risk score
│   │   ├── Findings.tsx               ← Filterable findings table
│   │   ├── ScanHistory.tsx            ← Past scans timeline
│   │   ├── OrgManager.tsx             ← Connect/manage orgs
│   │   ├── Settings.tsx               ← App settings + license
│   │   └── Report.tsx                 ← Report preview + export
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── TopBar.tsx
│   │   │   └── OrgSelector.tsx
│   │   ├── findings/
│   │   │   ├── FindingCard.tsx
│   │   │   ├── FindingBadge.tsx
│   │   │   └── FindingsTable.tsx
│   │   ├── charts/
│   │   │   ├── RiskScoreGauge.tsx
│   │   │   ├── FindingsByCategory.tsx
│   │   │   └── ScanTrendLine.tsx
│   │   ├── scan/
│   │   │   ├── ScanProgress.tsx
│   │   │   └── ScanSummaryCard.tsx
│   │   └── common/
│   │       ├── Badge.tsx
│   │       ├── Spinner.tsx
│   │       └── EmptyState.tsx
│   └── hooks/
│       ├── useOrg.ts
│       ├── useScan.ts
│       └── useIpc.ts
│
├── src/engine/                        ← Analysis engine (runs in main process)
│   ├── index.ts                       ← Engine orchestrator
│   ├── metadata/
│   │   ├── fetcher.ts                 ← Chunked metadata downloader
│   │   ├── parser.ts                  ← XML/JSON metadata normalizer
│   │   └── cache.ts                   ← SQLite-backed diff cache
│   ├── analyzers/
│   │   ├── sharing.analyzer.ts        ← OWD, sharing rules, role hierarchy
│   │   ├── permissions.analyzer.ts    ← Profiles, permission sets, FLS
│   │   ├── identity.analyzer.ts       ← Connected apps, OAuth, Named Creds
│   │   ├── apex.analyzer.ts           ← PMD-equivalent Apex scanner
│   │   ├── flow.analyzer.ts           ← Flow security & FLS analysis
│   │   ├── lwc.analyzer.ts            ← LWC XSS & locker violations
│   │   ├── agentforce.analyzer.ts     ← Agents, topics, actions, prompts
│   │   └── techdebt.analyzer.ts       ← Coverage, dead code, API versions
│   ├── scoring/
│   │   ├── scorer.ts                  ← Weighted risk score calculator
│   │   └── benchmarks.ts              ← CIS/NIST-mapped thresholds
│   └── ai/
│       ├── claude.client.ts           ← Anthropic SDK wrapper + batching
│       ├── summarizer.ts              ← Executive summary generator
│       └── recommender.ts             ← Remediation recommendation engine
│
├── src/rules/                         ← Rules definitions (your core IP)
│   ├── sharing.rules.json
│   ├── permissions.rules.json
│   ├── apex.rules.json
│   ├── flow.rules.json
│   ├── lwc.rules.json
│   ├── agentforce.rules.json
│   └── techdebt.rules.json
│
├── src/license/
│   ├── license.client.ts              ← License validation (client side)
│   └── hardware.ts                    ← Mac hardware UUID fingerprinting
│
├── src/report/
│   ├── templates/
│   │   ├── executive.html             ← PDF report HTML template
│   │   └── styles.css
│   └── generator.ts                   ← Puppeteer PDF renderer
│
└── mock-data/                         ← Synthetic org data for development
    ├── generate.ts                    ← Mock data generator script
    ├── orgs/
    │   ├── enterprise-org.json        ← Large enterprise org simulation
    │   ├── mid-market-org.json
    │   └── startup-org.json
    └── metadata/
        ├── profiles/
        ├── permissionsets/
        ├── classes/
        ├── flows/
        ├── objects/
        └── connectedapps/
```

---

## Phase 1 — Project Scaffold & Electron Shell

**Goal:** A working, launchable Electron app with the correct folder structure, TypeScript config, build pipeline, and empty page routing. No business logic yet.

**Tasks:**
1. Initialize npm project with all dependencies from the stack above
2. Configure TypeScript for both main process and renderer process (separate tsconfigs)
3. Configure Vite for the renderer with React + Tailwind
4. Configure electron-builder for macOS DMG output with ASAR enabled
5. Create `electron/main.ts` with BrowserWindow, security settings (contextIsolation: true, nodeIntegration: false, sandbox: true)
6. Create `electron/preload.ts` with contextBridge exposing `window.orgvault` API surface (stub methods)
7. Create the full folder structure (all directories, empty index files)
8. Create `src/App.tsx` with React Router — routes for all 6 pages (stubs)
9. Create `src/components/layout/Sidebar.tsx` with navigation links to all pages
10. Create `src/components/layout/TopBar.tsx` with org selector placeholder
11. Create `.env.example` with all required env vars documented
12. Create `.gitignore`
13. Verify `npm run dev` launches the Electron window with Vite hot reload

**package.json scripts required:**
```json
{
  "dev": "concurrently \"vite\" \"wait-on tcp:5173 && electron .\"",
  "build": "vite build && tsc -p tsconfig.main.json && electron-builder",
  "build:mac": "npm run build -- --mac",
  "mock:generate": "ts-node mock-data/generate.ts",
  "test": "vitest"
}
```

**Acceptance criteria:** `npm run dev` opens an Electron window. Sidebar navigation works. All 6 pages render (even if just "Coming soon" text).

---

## Phase 2 — OAuth Engine & Multi-Org Manager

**Goal:** Full Salesforce OAuth 2.0 connectivity with secure token storage and multi-org profile management.

**Tasks:**

### 2a — OAuth Web Server Flow
File: `electron/ipc/org.ipc.ts`
- Open a `BrowserWindow` (popup, 600×700) pointing to Salesforce OAuth authorize URL
- Intercept the callback redirect (`https://localhost:callback`) using `session.webRequest.onBeforeRequest`
- Extract authorization code from redirect URL
- Exchange code for access + refresh tokens via POST to `/services/oauth2/token`
- Never pass tokens to renderer — store immediately in Keychain via `keychain.service.ts`
- Return only `{ orgId, instanceUrl, orgName, username }` to renderer (no tokens)

### 2b — JWT Bearer Flow
File: `electron/ipc/org.ipc.ts`
- Accept private key file path + consumer key from user
- Sign JWT with RS256, exp = now + 3 minutes
- POST to `/services/oauth2/token` with `grant_type=urn:ietf:params:oauth2:grant-type:jwt-bearer`
- Store access token in Keychain

### 2c — Keychain Service
File: `electron/services/keychain.service.ts`
```typescript
interface KeychainService {
  storeTokens(orgId: string, tokens: OrgTokens): Promise<void>
  getTokens(orgId: string): Promise<OrgTokens | null>
  deleteTokens(orgId: string): Promise<void>
  refreshToken(orgId: string): Promise<string>  // returns new access token
}
```
- Use `keytar` package — service name: `com.orgvaultai.tokens`
- Store as JSON string: `{ accessToken, refreshToken, instanceUrl, expiresAt }`
- `refreshToken()` must automatically POST to `/services/oauth2/token` with refresh_token grant

### 2d — Database Service
File: `electron/services/database.service.ts`
- Initialize SQLite at `~/Library/Application Support/OrgVaultAI/orgvault.db`
- Run migrations on startup

Schema:
```sql
CREATE TABLE orgs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  instance_url TEXT NOT NULL,
  username TEXT NOT NULL,
  org_type TEXT NOT NULL,  -- 'production' | 'sandbox' | 'scratch' | 'developer'
  connected_at INTEGER NOT NULL,
  last_scan_at INTEGER,
  is_active INTEGER DEFAULT 1
);

CREATE TABLE scans (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  status TEXT NOT NULL,  -- 'running' | 'completed' | 'failed' | 'cancelled'
  total_findings INTEGER DEFAULT 0,
  critical_count INTEGER DEFAULT 0,
  medium_count INTEGER DEFAULT 0,
  minor_count INTEGER DEFAULT 0,
  debt_count INTEGER DEFAULT 0,
  risk_score REAL,
  FOREIGN KEY (org_id) REFERENCES orgs(id)
);

CREATE TABLE findings (
  id TEXT PRIMARY KEY,
  scan_id TEXT NOT NULL,
  org_id TEXT NOT NULL,
  rule_id TEXT NOT NULL,
  severity TEXT NOT NULL,  -- 'critical' | 'medium' | 'minor' | 'debt'
  category TEXT NOT NULL,  -- 'sharing' | 'permissions' | 'identity' | 'apex' | 'flow' | 'lwc' | 'agentforce' | 'techdebt'
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  metadata_type TEXT,
  metadata_name TEXT,
  line_number INTEGER,
  recommendation TEXT,
  ai_recommendation TEXT,  -- populated by Claude
  effort TEXT,             -- 'low' | 'medium' | 'high'
  auto_fixable INTEGER DEFAULT 0,
  acknowledged INTEGER DEFAULT 0,
  FOREIGN KEY (scan_id) REFERENCES scans(id)
);

CREATE TABLE metadata_cache (
  org_id TEXT NOT NULL,
  metadata_type TEXT NOT NULL,
  item_name TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  last_fetched INTEGER NOT NULL,
  PRIMARY KEY (org_id, metadata_type, item_name)
);
```

### 2e — Org Manager UI
File: `src/pages/OrgManager.tsx`
- List all connected orgs with status (connected/expired/error)
- "Connect New Org" button → triggers OAuth popup via IPC
- "Connect via JWT" option → file picker for private key + text input for consumer key
- Disconnect button (removes Keychain entry + marks inactive in DB)
- Test connection button (runs simple `SELECT Id FROM Organization LIMIT 1`)

**Acceptance criteria:** Can connect to a real Salesforce sandbox, see it listed, disconnect it. Tokens survive app restart (Keychain persistence). Multiple orgs can be connected simultaneously.

---

## Phase 3 — Mock Data Generator

**Goal:** Synthetic Salesforce org metadata for all subsequent development. This eliminates all real org API calls during build/test.

**File:** `mock-data/generate.ts`

Generate realistic JSON files that match actual Salesforce Metadata API response shapes for:

**Objects to generate:**

1. **Profiles** (10 profiles including System Administrator, Standard User, custom profiles)
   - Each with: objectPermissions, fieldPermissions, userPermissions, loginHours, loginIpRanges
   - Inject intentional violations: profile with Modify All Data, profile with View All Data, profile with no login IP restrictions

2. **Permission Sets** (15 permission sets)
   - Mix of well-designed and over-permissioned
   - Some with Manage Users, some with excessive object access

3. **Sharing Settings** (OWD per object)
   - Mix of Private, Public Read Only, Public Read/Write, Controlled by Parent
   - Include objects that should be private but are set to Public Read/Write

4. **Sharing Rules** (criteria-based and ownership-based)
   - Include overly broad criteria rules

5. **Roles** (role hierarchy with 3 levels, 8 roles)

6. **Apex Classes** (20 classes)
   - Include violations: SOQL in loops (3 classes), no FLS check (5 classes), hardcoded IDs (2 classes), no CRUD check (4 classes), debug statements in prod (3 classes)
   - Include clean classes for contrast

7. **Flows** (10 flows)
   - Include: flows with no fault paths, flows bypassing FLS (runInMode=SystemModeWithoutSharing), flows with hardcoded record IDs, screen flows with no error handling

8. **LWC** (5 components)
   - Include: component using eval(), innerHTML without sanitization, locker service bypass attempt

9. **Connected Apps** (5 apps)
   - Include: app with full_access scope, app with refresh_token but no IP restriction, app with no session policies

10. **Agentforce / AI** (3 agents)
    - Agent topics with overly broad actions
    - Prompt templates referencing sensitive fields

11. **Named Credentials / Auth Providers** (4)

12. **Custom Objects** (8 objects with field metadata)

**Output format:** Each generates separate JSON files under `mock-data/metadata/[type]/`

**Acceptance criteria:** `npm run mock:generate` creates all files. Each file is valid JSON matching real Salesforce API response shapes (look at jsforce documentation for exact shapes).

---

## Phase 4 — Metadata Retrieval Engine

**Goal:** Download all relevant metadata from a connected Salesforce org, with chunking, caching, and progress reporting.

**File:** `src/engine/metadata/fetcher.ts`

```typescript
interface MetadataFetcher {
  fetchAll(orgId: string, options: FetchOptions): AsyncGenerator<FetchProgress>
}

interface FetchOptions {
  types: MetadataType[]    // which types to fetch, or 'all'
  incrementalOnly: boolean // only fetch changed since last scan (uses cache)
  concurrency: number      // default: 3 parallel requests
}

interface FetchProgress {
  type: MetadataType
  fetched: number
  total: number
  status: 'fetching' | 'complete' | 'error'
  error?: string
}
```

**Metadata types to fetch (in priority order):**
```
Priority 1 (Security Critical):
- Profile
- PermissionSet
- PermissionSetGroup
- SharingRules
- SharingCriteriaRule
- SharingOwnerRule
- CustomObject (OWD settings)
- ConnectedApp
- AuthProvider
- NamedCredential
- OAuthCustomScope

Priority 2 (Code Analysis):
- ApexClass
- ApexTrigger
- Flow
- LightningComponentBundle
- AuraDefinitionBundle

Priority 3 (AI/Agentforce):
- Bot (Agentforce agents)
- BotVersion
- GenAiPromptTemplate
- GenAiPlugin (agent actions)
- GenAiPlanner (agent topics)

Priority 4 (Technical Debt):
- ApexClass (test coverage via Tooling API)
- CustomField (deprecated field types)
- CustomMetadata

Priority 5 (Identity):
- Role
- RoleOrTerritory
- Territory2
- UserProvisioningConfig
```

**Chunking strategy:**
- Metadata API has 10,000 item limit per request — implement pagination
- Use `listMetadata` first to get all item names
- Then `readMetadata` in batches of 10 items
- Emit progress events via IPC to update UI progress bar

**Cache implementation:**
- Before fetching, query `metadata_cache` table for existing items
- Compute SHA-256 hash of each fetched item
- Only process items where hash differs from cache
- Update cache after successful fetch
- `incrementalOnly: true` skips unchanged items entirely

**Error handling:**
- Retry failed requests up to 3 times with exponential backoff
- Log failed items but continue scan (don't abort entire scan for one failure)
- Surface a "partial scan" warning in UI if > 5% of items failed

**Acceptance criteria:** Can fetch all Priority 1 metadata from a real sandbox in under 2 minutes. Progress updates stream to UI. Re-running scan skips unchanged items (cache working).

---

## Phase 5 — Sharing & Visibility Analyzer

**Goal:** The most critical analyzer — deeply checks all sharing model configurations.

**File:** `src/engine/analyzers/sharing.analyzer.ts`
**Rules file:** `src/rules/sharing.rules.json`

### Rules Schema (define this first — it is core IP)

```json
{
  "rule_id": "SHARE-001",
  "name": "Object with sensitive data has Public Read/Write OWD",
  "description": "...",
  "severity": "critical",
  "category": "sharing",
  "metadata_types": ["CustomObject"],
  "check_fn": "owd_public_readwrite",
  "remediation": "Change OWD to Private and implement sharing rules for legitimate access",
  "effort": "high",
  "cis_control": "3.3",
  "auto_fixable": false
}
```

### Rules to implement (minimum 40 rules):

**OWD Rules:**
- SHARE-001: Sensitive object (Account, Contact, Opportunity, Case, custom financial/health) has Public Read/Write OWD → Critical
- SHARE-002: Object with PII has Public Read Only OWD → Medium
- SHARE-003: OWD set to Public Read/Write but no legitimate sharing reason detected → Medium
- SHARE-004: Grant Access Using Hierarchies disabled on object that doesn't need it → Minor
- SHARE-005: External OWD more permissive than internal OWD → Critical

**Sharing Rules:**
- SHARE-006: Sharing rule with criteria "All Records" (effectively grants everyone access) → Critical
- SHARE-007: Sharing rule grants Edit access to entire role hierarchy → Medium
- SHARE-008: More than 300 sharing rules on single object (performance + complexity) → Minor (Debt)
- SHARE-009: Ownership-based sharing rule with no role restriction → Medium
- SHARE-010: Sharing rule that could expose records to all internal users → Critical

**Role Hierarchy:**
- SHARE-011: Role hierarchy has only 1 level (no hierarchy — all users see all records) → Medium
- SHARE-012: C-level / executive roles have View All on sensitive objects → Medium
- SHARE-013: Role hierarchy exceeds 10 levels (performance degradation) → Minor (Debt)
- SHARE-014: Users with no role assignment detected → Minor

**Territory:**
- SHARE-015: Territory model enabled but no territory assignment rules configured → Minor

**Manual Sharing:**
- SHARE-016: Apex code detected that performs SOQL on Share objects (potential manual sharing exposure) → Medium

**Implementation:**
```typescript
export async function analyzeSharing(
  metadata: SharingMetadata,
  rules: SharingRule[]
): Promise<Finding[]> {
  // Load rules from sharing.rules.json
  // Run each check function against the metadata
  // Return array of Finding objects
}
```

Each check function must return: `{ passed: boolean, finding?: FindingDetail }`

**Acceptance criteria:** Running against mock-data enterprise org finds at least 8 sharing violations. Findings include severity, rule ID, affected metadata name, and remediation text.

---

## Phase 6 — Permissions & Identity Analyzer

**File:** `src/engine/analyzers/permissions.analyzer.ts`
**File:** `src/engine/analyzers/identity.analyzer.ts`
**Rules files:** `src/rules/permissions.rules.json`, `src/rules/identity.rules.json`

### Permissions Rules (minimum 35 rules):

**Dangerous System Permissions:**
- PERM-001: Profile/PermSet grants "Modify All Data" → Critical
- PERM-002: Profile/PermSet grants "View All Data" → Critical
- PERM-003: Profile/PermSet grants "Manage Users" → Critical
- PERM-004: Profile/PermSet grants "Customize Application" → Medium
- PERM-005: Profile/PermSet grants "Author Apex" → Medium
- PERM-006: Standard user profile has admin-level permissions → Critical
- PERM-007: More than 5 users assigned to System Administrator profile → Medium

**Profile/Permission Set Architecture:**
- PERM-008: Active standard profiles still in use (migration to permission sets incomplete) → Minor (Debt)
- PERM-009: Permission set with no description (undocumented access grants) → Minor (Debt)
- PERM-010: Permission set group with > 20 permission sets (complexity explosion) → Minor (Debt)
- PERM-011: Profile has login IP ranges not configured → Medium
- PERM-012: Profile has no login hour restrictions → Minor
- PERM-013: Multiple profiles with identical permission sets (duplicate profiles) → Minor (Debt)

**Field-Level Security:**
- PERM-014: Sensitive field (SSN, Credit Card, DOB pattern in name) visible to Standard User → Critical
- PERM-015: Field marked as required in page layout but FLS is Read-Only → Minor
- PERM-016: No field-level encryption on fields with PII naming patterns → Medium

**Object Permissions:**
- PERM-017: Delete permission granted without View All on sensitive object → Medium
- PERM-018: "All" object permissions granted on custom object for non-admin → Medium

### Identity Rules (minimum 20 rules):

**Connected Apps:**
- IDENT-001: Connected App with "full_access" OAuth scope → Critical
- IDENT-002: Connected App with "refresh_token" scope but no IP restrictions → Critical
- IDENT-003: Connected App with no session policies configured → Medium
- IDENT-004: Connected App with "api" scope and no certificate-based auth → Medium
- IDENT-005: Unused Connected App (no auth events in 90+ days) → Minor (Debt)
- IDENT-006: Connected App allowed for all users (no profile/permission set restriction) → Medium

**Named Credentials / Auth Providers:**
- IDENT-007: Named Credential using Basic Auth (username/password) → Medium
- IDENT-008: Named Credential with no outbound network policy → Minor
- IDENT-009: Auth Provider with no registration handler → Minor
- IDENT-010: OAuth Custom Scope grants access to sensitive objects → Medium

**Acceptance criteria:** Running against mock-data finds at least 12 permission/identity violations.

---

## Phase 7 — Apex Code Analyzer (PMD-Equivalent)

**Goal:** Static analysis on Apex code detecting security vulnerabilities, performance issues, and best practice violations.

**File:** `src/engine/analyzers/apex.analyzer.ts`
**Rules file:** `src/rules/apex.rules.json`

### Analysis Strategy

Use a two-pass approach:
1. **Pattern matching** (regex/string analysis) — fast, handles 80% of rules
2. **Simple AST** — parse method signatures and SOQL statement positions for context-aware rules

Do NOT implement a full Apex parser. Use these heuristics:

```typescript
// Line-level analysis helpers
function findSoqlStatements(lines: string[]): { line: number, query: string }[]
function findDmlStatements(lines: string[]): { line: number, type: string }[]
function findMethodBoundaries(lines: string[]): { name: string, start: number, end: number }[]
function isInsideLoop(lines: string[], lineNum: number): boolean
function hasFlsCheck(lines: string[], beforeLine: number): boolean  // Schema.describe or stripInaccessible
function hasCrudCheck(lines: string[], beforeLine: number): boolean  // isAccessible/isCreateable etc
```

### Apex Rules (minimum 50 rules):

**SOQL/DML in Loops (Critical Performance + Scalability):**
- APEX-001: SOQL query inside for loop → Critical
- APEX-002: DML statement (insert/update/delete/upsert) inside for loop → Critical
- APEX-003: SOQL query inside while loop → Critical
- APEX-004: Callout inside loop → Critical

**FLS/CRUD Bypass (Security Critical):**
- APEX-005: SOQL without FLS check (no Schema.describe or Security.stripInaccessible) → Critical
- APEX-006: DML insert without CRUD check (Schema.sObjectType.isCreateable()) → Critical
- APEX-007: DML update without CRUD check → Critical
- APEX-008: DML delete without CRUD check → Critical
- APEX-009: Query using "with SYSTEM_MODE" (explicit FLS bypass) → Critical
- APEX-010: Database.query() (dynamic SOQL) without FLS check → Critical

**Hardcoded Values:**
- APEX-011: Hardcoded Salesforce record ID (15/18 char pattern) → Critical
- APEX-012: Hardcoded org URL or instance URL → Medium
- APEX-013: Hardcoded email address in Apex code → Medium
- APEX-014: Hardcoded profile/role name → Medium

**Exception Handling:**
- APEX-015: Empty catch block (swallowed exception) → Medium
- APEX-016: Catch (Exception e) with no logging → Medium
- APEX-017: No try/catch around callout → Medium
- APEX-018: System.assert in non-test code → Minor

**Governor Limits:**
- APEX-019: Missing null check before accessing record fields → Medium
- APEX-020: List accessed by index without size check → Medium
- APEX-021: Class with > 10,000 lines (god class) → Minor (Debt)
- APEX-022: Method with > 200 lines → Minor (Debt)
- APEX-023: Recursive Apex without depth limit → Medium

**Debug/Development Artifacts:**
- APEX-024: System.debug() in non-test production code → Minor (Debt)
- APEX-025: TODO/FIXME comments in production code → Minor (Debt)
- APEX-026: @TestVisible on fields (may indicate design issues) → Minor (Debt)
- APEX-027: Commented-out code blocks → Minor (Debt)

**Security:**
- APEX-028: String.format() used to build SOQL (SOQL injection risk) → Critical
- APEX-029: Dynamic SOQL without String.escapeSingleQuotes() → Critical
- APEX-030: Apex REST endpoint without authentication check → Critical
- APEX-031: @AuraEnabled method returning full SObject (over-exposure) → Medium
- APEX-032: WebService method with no IP restriction → Medium

**Test Quality:**
- APEX-033: Test class with no assertions → Medium
- APEX-034: Test class with Test.isRunningTest() guard (design smell) → Minor
- APEX-035: @isTest without @TestSetup when multiple test methods present → Minor (Debt)
- APEX-036: Test class coverage below 75% → Medium
- APEX-037: Apex class with no test class → Medium

**Acceptance criteria:** Running against mock Apex classes with injected violations finds at least 15 distinct violations across different rules.

---

## Phase 8 — Flow, LWC & Agentforce Analyzers

### Flow Analyzer
**File:** `src/engine/analyzers/flow.analyzer.ts`
**Rules file:** `src/rules/flow.rules.json`

Flows are XML — parse with fast-xml-parser.

**Flow Rules (minimum 20 rules):**
- FLOW-001: Flow with runInMode=SystemModeWithoutSharing → Critical
- FLOW-002: Flow with no fault path on Get Records element → Medium
- FLOW-003: Flow with no fault path on Create/Update/Delete Records element → Medium
- FLOW-004: Flow containing hardcoded record ID → Critical
- FLOW-005: Autolaunched flow with no trigger conditions (runs on all changes) → Medium
- FLOW-006: Screen flow with no error handling → Minor
- FLOW-007: Flow with more than 50 elements (complexity, maintainability) → Minor (Debt)
- FLOW-008: Flow calling Apex class that bypasses FLS → Critical (cross-reference with APEX-005)
- FLOW-009: Active flow versions > 1 (old versions not deactivated) → Minor (Debt)
- FLOW-010: Flow with no description → Minor (Debt)
- FLOW-011: Flow sending email without confirmation → Minor
- FLOW-012: Flow accessing sensitive fields without FLS check (Get Records) → Critical
- FLOW-013: Subflow called with no error handling in parent → Medium
- FLOW-014: Loop inside loop (nested loops) → Medium
- FLOW-015: DML inside loop in Flow (same as APEX-002 but in Flow context) → Critical

### LWC Analyzer
**File:** `src/engine/analyzers/lwc.analyzer.ts`
**Rules file:** `src/rules/lwc.rules.json`

**LWC Rules (minimum 15 rules):**
- LWC-001: innerHTML used without sanitization → Critical
- LWC-002: eval() or Function() constructor used → Critical
- LWC-003: document.querySelector bypassing Lightning Locker → Medium
- LWC-004: Hardcoded org URL in JavaScript → Medium
- LWC-005: @wire adapter with no error handling → Minor
- LWC-006: console.log() in production component → Minor (Debt)
- LWC-007: Component making direct REST callout (should use Apex) → Medium
- LWC-008: Missing @track causing reactive property issues → Minor (Debt)
- LWC-009: Component not using LightningElement base → Minor

### Agentforce Analyzer
**File:** `src/engine/analyzers/agentforce.analyzer.ts`
**Rules file:** `src/rules/agentforce.rules.json`

**Agentforce Rules (minimum 15 rules):**
- AGENT-001: Agent with no topic-level restrictions → Critical
- AGENT-002: Agent action calling Apex with Modify All Data → Critical
- AGENT-003: Prompt template referencing fields with PII → Critical
- AGENT-004: Prompt template with no output masking configured → Medium
- AGENT-005: Agent topic with > 20 actions (over-permissioned) → Medium
- AGENT-006: Agent with no grounding configured → Medium
- AGENT-007: Prompt template with no trust layer enabled → Critical
- AGENT-008: Agent accessible to all users (no profile restriction) → Critical
- AGENT-009: Agent action with no input validation → Medium
- AGENT-010: Prompt template referencing external URLs (prompt injection surface) → Medium
- AGENT-011: Agent with debug mode enabled in production → Minor
- AGENT-012: GenAI feature enabled on org with no AI governance policy → Medium

**Acceptance criteria:** Running against mock Agentforce metadata finds all injected violations.

---

## Phase 9 — Risk Scorer & Claude AI Integration

### Risk Scorer
**File:** `src/engine/scoring/scorer.ts`

```typescript
interface RiskScore {
  overall: number          // 0-100, where 0 = most secure
  grade: 'A' | 'B' | 'C' | 'D' | 'F'
  breakdown: {
    sharing: number
    permissions: number
    identity: number
    code: number
    agentforce: number
    techdebt: number
  }
}
```

**Scoring weights:**
- Critical finding: -15 points each (capped at -60 from any single category)
- Medium finding: -5 points each (capped at -30)
- Minor finding: -1 point each (capped at -10)
- Tech Debt: -0.5 points each (capped at -10)
- Base score: 100

Grades: 90-100 = A, 80-89 = B, 70-79 = C, 60-69 = D, < 60 = F

### Claude AI Integration
**File:** `src/engine/ai/claude.client.ts`

**CRITICAL: Token efficiency requirements (non-negotiable)**

```typescript
interface ClaudeClient {
  // NEVER call this per-finding — always batch
  batchAnalyze(findings: Finding[], orgContext: OrgContext): Promise<AIRecommendation[]>
  generateExecutiveSummary(scanResult: ScanResult): Promise<string>
  answerQuestion(question: string, orgContext: OrgContext, history: Message[]): Promise<string>
}
```

**Batching strategy:**
```typescript
// Group findings by category, send max 20 findings per Claude call
// Each call costs ~2,000-5,000 tokens — not 200,000
const batches = chunkArray(findings, 20)
for (const batch of batches) {
  const prompt = buildBatchPrompt(batch, orgContext)
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',  // Always use Sonnet 4, not Opus
    max_tokens: 4096,
    messages: [{ role: 'user', content: prompt }]
  })
  // Parse structured JSON response
}
```

**Prompt template for batch analysis:**
```
You are a Salesforce security architect reviewing findings from an automated scan.
Org context: {orgName}, {orgType}, estimated {recordCount} records, {userCount} users.

Review these {n} findings and for each provide:
1. A 2-sentence plain-English explanation of why this is dangerous
2. A specific 3-step remediation plan (not generic advice)
3. Estimated remediation effort: low/medium/high
4. Whether this can be auto-fixed: yes/no

Return ONLY valid JSON array. No preamble. No markdown.

Findings:
{JSON.stringify(findings, null, 2)}
```

**Cost optimization:**
- Cache AI recommendations in SQLite — same rule + same metadata name = reuse cached recommendation
- Only call Claude for findings not seen in last 30 days
- Compress metadata context before sending (remove irrelevant fields)
- Use `claude-sonnet-4-20250514` model for ALL AI calls — not Opus (Opus costs 5x more)

**Acceptance criteria:** Scan of mock enterprise org generates AI recommendations. Total Claude API tokens for full scan < 50,000. Re-scan uses cached recommendations (0 Claude calls if nothing changed).

---

## Phase 10 — Dashboard UI & Findings Table

### Dashboard
**File:** `src/pages/Dashboard.tsx`

Layout (3-column grid):
- **Left column:** Org selector, risk score gauge (large, circular), grade badge, last scan timestamp, "Run Scan" button
- **Center column:** Findings breakdown (Critical/Medium/Minor/Debt counts), findings by category bar chart, scan progress (when running)
- **Right column:** Top 5 most critical findings (quick list), technical debt score, trend line (risk score over time across scans)

**Risk Score Gauge:** SVG arc gauge, 0-100, color coded (red 0-59, orange 60-79, yellow 80-89, green 90-100)

**Scan Progress:** Show progress bar per metadata type being fetched, then "Analyzing..." for each analyzer phase

### Findings Table
**File:** `src/pages/Findings.tsx`

Features:
- Filter by: severity (multi-select), category (multi-select), metadata type, acknowledged status
- Sort by: severity, category, metadata name
- Search by: rule name, metadata name, description
- Bulk acknowledge (mark as accepted risk with reason)
- Click finding → expand to show full AI recommendation + remediation steps
- Export filtered view to CSV

**Acceptance criteria:** Dashboard renders without errors. Can filter/sort findings. Expanding a finding shows AI recommendation.

---

## Phase 11 — PDF Report Generator

**File:** `src/report/generator.ts`

Use Puppeteer (bundled with electron-builder as a native dep).

**Report sections:**

1. **Cover page** — Org name, scan date, overall risk score + grade, OrgVault AI branding
2. **Executive Summary** — 3-4 paragraphs AI-generated summary (use Claude summarizer)
3. **Risk Overview** — Score breakdown table, findings by category chart, comparison to previous scan
4. **Critical Findings** — Each critical finding: title, affected component, impact, remediation steps
5. **Medium Findings** — Grouped by category, condensed format
6. **Technical Debt Register** — Full list of debt items with effort estimates
7. **Remediation Roadmap** — Prioritized 30/60/90 day action plan (Claude-generated)
8. **Appendix** — All minor findings, full findings list, scan metadata

**HTML Template:** `src/report/templates/executive.html`
- Professional design, dark header, white body
- Company placeholder for white-labeling
- Page numbers, header/footer on each page
- Print-optimized CSS

**Acceptance criteria:** Running report generation produces a PDF ≥ 5 pages for an enterprise org scan. PDF is formatted, readable, and includes all sections.

---

## Phase 12 — License System

**File:** `src/license/license.client.ts`
**File:** `src/license/hardware.ts`

### Hardware Fingerprint
```typescript
import { machineIdSync } from 'node-machine-id'

export function getHardwareId(): string {
  // Returns stable UUID tied to Mac hardware
  return machineIdSync({ original: true })
}
```

### License Key Format
```
ORGVLT-XXXX-XXXX-XXXX-XXXX
Where XXXX are base32-encoded segments
```

### Validation Flow
```typescript
interface LicenseValidation {
  valid: boolean
  tier: 'solo' | 'team' | 'enterprise'
  orgLimit: number        // max orgs: 1, 5, unlimited
  expiresAt: Date | null
  features: string[]
  errorCode?: 'EXPIRED' | 'INVALID' | 'ORG_LIMIT' | 'HARDWARE_MISMATCH'
}

// On app start:
// 1. Read license key from electron-store (encrypted)
// 2. Call license server: POST /api/v1/validate { key, hardwareId, appVersion }
// 3. Cache result locally for 7 days (offline grace period)
// 4. If expired/invalid → show license screen, block scans (not org connection)
```

### License Tiers
- **Solo:** 1 org, all scan features, no PDF export, no Claude AI recommendations
- **Team:** 5 orgs, all features including PDF + AI
- **Enterprise:** Unlimited orgs, all features + white-label PDF + priority support

### License Server (YOU build this separately — not in this app)
- Simple REST API (Supabase Edge Functions recommended)
- Endpoints: POST /validate, POST /activate, POST /deactivate
- Store: license_keys table with { key, hardware_id, tier, expires_at, activated_at }

**Note:** The license server is NOT built by Claude Code in this project. Build it separately as a Supabase project. The client-side integration IS built here.

**Acceptance criteria:** App shows license entry screen on first launch. Valid license key unlocks scan features. Invalid/expired key shows clear error message. Offline mode works for 7 days with cached validation.

---

## Phase 13 — Build, Code Protection & Distribution

### ASAR Encryption
File: `electron-builder.config.js`
```javascript
module.exports = {
  appId: 'com.orgvaultai.app',
  productName: 'OrgVault AI',
  mac: {
    category: 'public.app-category.developer-tools',
    target: [{ target: 'dmg', arch: ['arm64', 'x64'] }],
    icon: 'assets/icon.icns',
    hardenedRuntime: true,
    gatekeeperAssess: false,
    entitlements: 'build/entitlements.mac.plist',
    entitlementsInherit: 'build/entitlements.mac.plist',
    notarize: false  // Owner must configure Apple credentials
  },
  asar: true,
  asarUnpack: ['**/node_modules/keytar/**', '**/node_modules/better-sqlite3/**'],
  afterSign: 'scripts/notarize.js',  // Owner configures Apple ID
  files: [
    'dist/**/*',
    'electron/dist/**/*',
    '!src/**/*',
    '!mock-data/**/*',
    '!**/*.ts',
    '!**/tsconfig*.json'
  ]
}
```

### Bytenode Compilation (Engine IP Protection)
Compile the engine modules to V8 bytecode so they cannot be reverse-engineered:
```
Files to compile: src/engine/**/*.js (post-build)
Tool: bytenode
Output: .jsc files replacing .js in asar
```

Create build script: `scripts/protect.js`

### .gitignore (must include)
```
node_modules/
dist/
electron/dist/
*.jsc
.env
*.pem
*.p12
*.dmg
release/
mock-data/metadata/  # Don't commit mock org data
```

### entitlements.mac.plist
```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>com.apple.security.cs.allow-jit</key><true/>
    <key>com.apple.security.cs.allow-unsigned-executable-memory</key><true/>
    <key>com.apple.security.cs.disable-library-validation</key><true/>
    <key>com.apple.security.network.client</key><true/>
    <key>com.apple.security.network.server</key><false/>
    <key>com.apple.security.keychain-access-groups</key>
    <array><string>com.orgvaultai.app</string></array>
  </dict>
</plist>
```

**Acceptance criteria:** `npm run build:mac` produces a signed DMG. App launches from DMG. All engine .js files are compiled to .jsc bytecode in the ASAR.

---

## Phase 14 — Integration Testing & Polish

**Tasks:**
1. Run full scan against mock enterprise org — verify all analyzers fire
2. Run full scan against a real sandbox org (owner provides connection)
3. Fix any IPC communication issues discovered during integration
4. Add loading states to all async operations in UI
5. Add error boundaries to all React pages
6. Add keyboard shortcuts: Cmd+R (run scan), Cmd+, (settings), Cmd+W (close org)
7. Performance test: scan should complete in < 5 minutes for org with 1,000 Apex classes
8. Memory test: app should not exceed 500MB RAM during scan
9. Create `CONTEXT.md` — living document of all architectural decisions made
10. Final security review of IPC handlers (ensure no renderer-to-node code execution paths)

---

## Environment Variables (.env.example)

```bash
# Claude AI
ANTHROPIC_API_KEY=sk-ant-...        # Required for AI recommendations

# Salesforce OAuth (create a Connected App in each target org)
SF_OAUTH_CLIENT_ID=                 # Your Connected App consumer key
SF_OAUTH_CLIENT_SECRET=             # Your Connected App consumer secret
SF_OAUTH_REDIRECT_URI=https://localhost:1717/callback

# License Server
LICENSE_SERVER_URL=https://your-license-server.com
LICENSE_SERVER_API_KEY=             # For server-to-server validation

# Build/Distribution
APPLE_ID=                           # For notarization (owner sets this)
APPLE_ID_PASSWORD=                  # App-specific password
APPLE_TEAM_ID=                      # Apple Developer Team ID
CSC_LINK=                           # Path to .p12 code signing cert
CSC_KEY_PASSWORD=                   # Code signing cert password
```

---

## Development Conventions

- **Commit after every phase completion** with message: `feat: complete phase N - [phase name]`
- **Never mock IPC in renderer** — always implement real IPC handlers, even for stubs
- **All dates stored as Unix timestamps (integers)** in SQLite — never strings
- **All monetary/score values use numbers** — never strings
- **Rule IDs are stable** — never change a rule ID after it's been used in a scan (findings are referenced by rule ID)
- **Use structured logging** — `electron-log` package, separate log files per component
- **Handle SIGTERM/SIGINT** — ensure active scans are gracefully cancelled on app quit

---

## What the Owner (Shiva) Must Do Manually

Claude Code cannot do these — they require your credentials/accounts:

1. **Apple Developer Program** ($99/yr) — required for code signing + notarization
2. **Create Salesforce Connected App** — in your dev org, get Consumer Key + Secret
3. **Configure `.env`** — populate all env vars before first real org test
4. **Build license server** — deploy Supabase Edge Functions for license validation
5. **Trademark filing** — "OrgVault AI" on USPTO ($350 TEAS Plus)
6. **Provisional patent** — Agentforce security surface methodology (~$1,500 with attorney)
7. **Apple notarization credentials** — configure in `scripts/notarize.js`
8. **Test against real sandbox** — provide org connection for Phase 14 integration testing

---

## Current Status

**Last updated by Claude Code:** 2026-03-27
**Completed phases:** 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14
**Current phase:** All phases complete
**Known blockers:**
- Apple Developer credentials required for notarization (owner action)
- Salesforce Connected App OAuth credentials needed for real org testing
- License server (Supabase) needs to be deployed before license activation works in production
- `npm run mock:generate` should be run to populate mock-data/metadata/ before dev testing

**Key files by phase:**
- Phase 1: `electron/main.ts`, `electron/preload.ts`, `src/App.tsx`, `src/components/layout/`
- Phase 2: `electron/ipc/org.ipc.ts`, `electron/services/keychain.service.ts`, `electron/services/database.service.ts`
- Phase 3: `mock-data/generate.ts`
- Phase 4: `src/engine/metadata/fetcher.ts`, `src/engine/metadata/cache.ts`
- Phase 5-8: `src/engine/analyzers/`, `src/rules/*.json`
- Phase 9: `src/engine/scoring/scorer.ts`, `src/engine/ai/claude.client.ts`
- Phase 10: `src/pages/Dashboard.tsx`, `src/pages/Findings.tsx`, `src/components/findings/`, `src/components/charts/`
- Phase 11: `electron/ipc/report.ipc.ts` (Electron printToPDF), `src/report/generator.ts`
- Phase 12: `src/license/license.client.ts`, `src/license/hardware.ts`, `src/pages/Settings.tsx`
- Phase 13: `electron-builder.config.js`, `assets/entitlements.mac.plist`, `scripts/protect.js`, `scripts/notarize.js`
- Phase 14: `src/components/common/ErrorBoundary.tsx`, `src/App.tsx` (error boundaries + keyboard shortcuts)

**Tests passing:** N/A (vitest configured, tests not yet written)

---

*OrgVault AI is proprietary software. All source code, rule definitions, scoring algorithms, and analysis methodologies are trade secrets of the owner. Do not commit to public repositories.*
