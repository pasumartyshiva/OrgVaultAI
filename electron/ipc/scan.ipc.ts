import { ipcMain, BrowserWindow } from 'electron'
import { v4 as uuidv4 } from 'uuid'
import { DatabaseService } from '../services/database.service'
import { KeychainService } from '../services/keychain.service'

const db = DatabaseService.getInstance()
const keychain = KeychainService.getInstance()

const activeScanControllers = new Map<string, AbortController>()

function sendProgress(scanId: string, progress: unknown): void {
  const windows = BrowserWindow.getAllWindows()
  windows.forEach(w => w.webContents.send('scan:progress', { scanId, ...progress as object }))
}

export function registerScanIpc(): void {
  ipcMain.handle('scan:start', async (_event, params: {
    orgId: string
    scanTypes: string[]
    useMockData?: boolean
  }) => {
    try {
      const { orgId, scanTypes, useMockData = false } = params

      // Validate license before starting scan
      const licenseRow = db.get<{ status: string }>('SELECT status FROM license WHERE id = 1')
      const devBypass = process.env.DEV_BYPASS_LICENSE === 'true'
      if (!devBypass && licenseRow?.status !== 'active') {
        return { success: false, error: 'Valid license required to run scans' }
      }

      const scanId = uuidv4()
      const controller = new AbortController()
      activeScanControllers.set(scanId, controller)

      db.run(
        `INSERT INTO scans (id, org_id, status, scan_types, started_at)
         VALUES (?, ?, 'running', ?, datetime('now'))`,
        [scanId, orgId, JSON.stringify(scanTypes)]
      )

      // Run scan asynchronously
      runScan(scanId, orgId, scanTypes, useMockData, controller.signal).catch(err => {
        db.run(
          `UPDATE scans SET status = 'failed', error = ?, completed_at = datetime('now') WHERE id = ?`,
          [err.message, scanId]
        )
        sendProgress(scanId, { status: 'failed', error: err.message })
        activeScanControllers.delete(scanId)
      })

      return { success: true, scanId }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('scan:stop', async (_event, scanId: string) => {
    const controller = activeScanControllers.get(scanId)
    if (controller) {
      controller.abort()
      activeScanControllers.delete(scanId)
      db.run(
        `UPDATE scans SET status = 'cancelled', completed_at = datetime('now') WHERE id = ?`,
        [scanId]
      )
      return { success: true }
    }
    return { success: false, error: 'Scan not found or already completed' }
  })

  ipcMain.handle('scan:status', async (_event, scanId: string) => {
    const scan = db.get('SELECT * FROM scans WHERE id = ?', [scanId])
    if (!scan) return { success: false, error: 'Scan not found' }
    return { success: true, scan }
  })

  ipcMain.handle('scan:history', async (_event, orgId?: string) => {
    const scans = orgId
      ? db.all('SELECT * FROM scans WHERE org_id = ? ORDER BY created_at DESC LIMIT 50', [orgId])
      : db.all('SELECT * FROM scans ORDER BY created_at DESC LIMIT 50')
    return { success: true, scans }
  })

  ipcMain.handle('scan:get-findings', async (_event, scanId: string, filters?: {
    severity?: string
    category?: string
    limit?: number
    offset?: number
  }) => {
    let sql = 'SELECT * FROM findings WHERE scan_id = ?'
    const params: unknown[] = [scanId]

    if (filters?.severity) {
      sql += ' AND severity = ?'
      params.push(filters.severity)
    }
    if (filters?.category) {
      sql += ' AND category = ?'
      params.push(filters.category)
    }

    sql += ' ORDER BY CASE severity WHEN \'critical\' THEN 1 WHEN \'medium\' THEN 2 WHEN \'minor\' THEN 3 ELSE 4 END'

    const limit = filters?.limit ?? 100
    const offset = filters?.offset ?? 0
    sql += ` LIMIT ${limit} OFFSET ${offset}`

    const findings = db.all(sql, params)
    return { success: true, findings }
  })

  ipcMain.handle('scan:get-summary', async (_event, scanId: string) => {
    const scan = db.get('SELECT * FROM scans WHERE id = ?', [scanId])
    if (!scan) return { success: false, error: 'Scan not found' }

    const categoryBreakdown = db.all(
      `SELECT category, severity, COUNT(*) as count
       FROM findings WHERE scan_id = ?
       GROUP BY category, severity`,
      [scanId]
    )

    return { success: true, scan, categoryBreakdown }
  })
}

async function runScan(
  scanId: string,
  orgId: string,
  scanTypes: string[],
  useMockData: boolean,
  signal: AbortSignal
): Promise<void> {
  const totalSteps = scanTypes.length
  let completedSteps = 0

  sendProgress(scanId, { status: 'running', phase: 'initializing', progress: 0 })

  for (const scanType of scanTypes) {
    if (signal.aborted) break

    sendProgress(scanId, {
      status: 'running',
      phase: scanType,
      progress: Math.round((completedSteps / totalSteps) * 90),
    })

    // Dynamically import the engine (avoids circular deps)
    if (useMockData) {
      await runMockScan(scanId, orgId, scanType, db)
    } else {
      await runRealScan(scanId, orgId, scanType, signal)
    }

    completedSteps++
  }

  if (!signal.aborted) {
    // Run AI analysis
    sendProgress(scanId, { status: 'running', phase: 'ai-analysis', progress: 90 })
    // AI batch processing will be added in Phase 9

    const counts = db.get<{
      total: number; critical: number; medium: number; minor: number; tech_debt: number
    }>(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN severity = 'critical' THEN 1 ELSE 0 END) as critical,
        SUM(CASE WHEN severity = 'medium' THEN 1 ELSE 0 END) as medium,
        SUM(CASE WHEN severity = 'minor' THEN 1 ELSE 0 END) as minor,
        SUM(CASE WHEN severity = 'tech_debt' THEN 1 ELSE 0 END) as tech_debt
       FROM findings WHERE scan_id = ?`,
      [scanId]
    ) ?? { total: 0, critical: 0, medium: 0, minor: 0, tech_debt: 0 }

    const riskScore = Math.min(
      100,
      (counts.critical * 25) + (counts.medium * 5) + (counts.minor * 1)
    )

    db.run(
      `UPDATE scans SET
        status = 'completed',
        completed_at = datetime('now'),
        total_findings = ?,
        critical_count = ?,
        medium_count = ?,
        minor_count = ?,
        tech_debt_count = ?,
        risk_score = ?
       WHERE id = ?`,
      [counts.total, counts.critical, counts.medium, counts.minor, counts.tech_debt, riskScore, scanId]
    )

    sendProgress(scanId, { status: 'completed', progress: 100, riskScore })
    activeScanControllers.delete(scanId)
  }
}

async function runMockScan(
  scanId: string,
  orgId: string,
  scanType: string,
  dbService: DatabaseService
): Promise<void> {
  // Simulate some async work
  await new Promise(resolve => setTimeout(resolve, 500))

  const mockFindings = generateMockFindings(scanId, orgId, scanType)
  const insertFinding = dbService.getDb().prepare(
    `INSERT INTO findings (id, scan_id, org_id, category, severity, rule_id, title, description, recommendation, metadata_type, metadata_name)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )

  const insertMany = dbService.getDb().transaction((findings: ReturnType<typeof generateMockFindings>) => {
    for (const f of findings) {
      insertFinding.run(f.id, f.scan_id, f.org_id, f.category, f.severity, f.rule_id, f.title, f.description, f.recommendation, f.metadata_type, f.metadata_name)
    }
  })

  insertMany(mockFindings)
}

async function runRealScan(
  _scanId: string,
  _orgId: string,
  _scanType: string,
  _signal: AbortSignal
): Promise<void> {
  // Real scan engine will be wired in Phase 4+
  await new Promise(resolve => setTimeout(resolve, 200))
}

function generateMockFindings(scanId: string, orgId: string, scanType: string) {
  const findings = []
  const ruleMap: Record<string, Array<{ severity: string; rule_id: string; title: string; description: string; recommendation: string; metadata_type: string }>> = {
    sharing: [
      { severity: 'critical', rule_id: 'SHARE_001', title: 'Organization-Wide Default too permissive', description: 'Account OWD set to Public Read/Write exposes all records', recommendation: 'Change Account OWD to Private and use sharing rules for access', metadata_type: 'OrgWideDefault' },
      { severity: 'medium', rule_id: 'SHARE_002', title: 'Sharing rule grants access to All Internal Users', description: 'A sharing rule grants Read/Write to All Internal Users group', recommendation: 'Restrict sharing rule to specific roles or public groups', metadata_type: 'SharingRule' },
    ],
    permissions: [
      { severity: 'critical', rule_id: 'PERM_001', title: 'Profile has Modify All Data', description: 'Non-system admin profile has Modify All Data permission', recommendation: 'Remove Modify All Data from non-admin profiles', metadata_type: 'Profile' },
      { severity: 'medium', rule_id: 'PERM_002', title: 'API Enabled for all users', description: 'API Enabled is granted to all internal users', recommendation: 'Restrict API access to users who require it', metadata_type: 'Profile' },
    ],
    apex: [
      { severity: 'critical', rule_id: 'APEX_001', title: 'SOQL injection vulnerability', description: 'Dynamic SOQL constructed with unescaped user input', recommendation: 'Use String.escapeSingleQuotes() or parameterized queries', metadata_type: 'ApexClass' },
      { severity: 'medium', rule_id: 'APEX_002', title: 'DML inside loop', description: 'SOQL query inside a for loop causes governor limit violations', recommendation: 'Bulk-collect records outside the loop', metadata_type: 'ApexClass' },
    ],
    flows: [
      { severity: 'medium', rule_id: 'FLOW_001', title: 'Flow runs in system context without restriction', description: 'Record-triggered flow runs in system mode, bypassing field-level security', recommendation: 'Review flow actions and restrict to required fields only', metadata_type: 'Flow' },
    ],
  }

  const rules = ruleMap[scanType] ?? []
  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i]
    findings.push({
      id: uuidv4(),
      scan_id: scanId,
      org_id: orgId,
      category: scanType,
      severity: rule.severity,
      rule_id: rule.rule_id,
      title: rule.title,
      description: rule.description,
      recommendation: rule.recommendation,
      metadata_type: rule.metadata_type,
      metadata_name: `MockMetadata_${i + 1}`,
    })
  }

  return findings
}

function uuidv4(): string {
  return require('crypto').randomUUID()
}
