import { ipcMain, shell, dialog, BrowserWindow } from 'electron'
import path from 'path'
import fs from 'fs'
import { app } from 'electron'
import { DatabaseService } from '../services/database.service'

const db = DatabaseService.getInstance()

export function registerReportIpc(): void {
  ipcMain.handle('report:generate-pdf', async (_event, params: {
    scanId: string
    reportType: string
    outputPath?: string
  }) => {
    try {
      const { scanId, reportType, outputPath } = params

      const scan = db.get<Record<string, unknown>>('SELECT * FROM scans WHERE id = ?', [scanId])
      if (!scan) return { success: false, error: 'Scan not found' }

      const findings = db.all('SELECT * FROM findings WHERE scan_id = ? ORDER BY severity', [scanId])
      const org = db.get<Record<string, unknown>>('SELECT * FROM orgs WHERE id = ?', [scan.org_id])

      let savePath = outputPath
      if (!savePath) {
        const defaultDir = path.join(app.getPath('documents'), 'OrgVault AI Reports')
        if (!fs.existsSync(defaultDir)) fs.mkdirSync(defaultDir, { recursive: true })

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
        const orgName = (org?.name as string ?? 'Unknown').replace(/[^a-zA-Z0-9]/g, '_')
        savePath = path.join(defaultDir, `OrgVault_${orgName}_${timestamp}.pdf`)
      }

      // PDF generation via puppeteer will be fully implemented in Phase 11
      // For now, generate a placeholder HTML report
      const htmlContent = generateHtmlReport(scan, findings, org ?? {}, reportType)
      const htmlPath = savePath.replace('.pdf', '.html')
      fs.writeFileSync(htmlPath, htmlContent, 'utf-8')

      return {
        success: true,
        outputPath: htmlPath,
        message: 'Report saved as HTML (PDF generation requires Phase 11 implementation)',
      }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('report:export-json', async (_event, params: {
    scanId: string
    outputPath?: string
  }) => {
    try {
      const { scanId, outputPath } = params

      const scan = db.get('SELECT * FROM scans WHERE id = ?', [scanId])
      if (!scan) return { success: false, error: 'Scan not found' }

      const findings = db.all('SELECT * FROM findings WHERE scan_id = ?', [scanId])
      const org = db.get('SELECT * FROM orgs WHERE id = ?', [(scan as Record<string, unknown>).org_id])

      const report = { scan, findings, org, exportedAt: new Date().toISOString() }

      let savePath = outputPath
      if (!savePath) {
        const result = await dialog.showSaveDialog(BrowserWindow.getAllWindows()[0], {
          defaultPath: `orgvault-scan-${scanId.slice(0, 8)}.json`,
          filters: [{ name: 'JSON', extensions: ['json'] }],
        })
        if (result.canceled) return { success: false, error: 'Cancelled' }
        savePath = result.filePath!
      }

      fs.writeFileSync(savePath, JSON.stringify(report, null, 2), 'utf-8')
      return { success: true, outputPath: savePath }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('report:open-folder', async (_event, folderPath: string) => {
    shell.showItemInFolder(folderPath)
    return { success: true }
  })
}

function generateHtmlReport(
  scan: Record<string, unknown>,
  findings: unknown[],
  org: Record<string, unknown>,
  _reportType: string
): string {
  const critical = (findings as Array<Record<string, unknown>>).filter(f => f.severity === 'critical').length
  const medium = (findings as Array<Record<string, unknown>>).filter(f => f.severity === 'medium').length
  const minor = (findings as Array<Record<string, unknown>>).filter(f => f.severity === 'minor').length

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>OrgVault AI Security Report</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; margin: 40px; color: #1a1a2e; }
    h1 { color: #6272f1; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; }
    .critical { background: #fee2e2; color: #ef4444; }
    .medium { background: #ffedd5; color: #f97316; }
    .minor { background: #fef9c3; color: #eab308; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    th, td { padding: 10px; border: 1px solid #e5e7eb; text-align: left; }
    th { background: #f9fafb; }
  </style>
</head>
<body>
  <h1>OrgVault AI Security Report</h1>
  <p><strong>Org:</strong> ${String(org.name ?? 'Unknown')}</p>
  <p><strong>Scan ID:</strong> ${String(scan.id)}</p>
  <p><strong>Risk Score:</strong> ${String(scan.risk_score ?? 0)}/100</p>
  <p><strong>Findings:</strong>
    <span class="badge critical">${critical} Critical</span>
    <span class="badge medium">${medium} Medium</span>
    <span class="badge minor">${minor} Minor</span>
  </p>
  <table>
    <thead><tr><th>Severity</th><th>Category</th><th>Rule</th><th>Title</th></tr></thead>
    <tbody>
      ${(findings as Array<Record<string, unknown>>).map(f =>
        `<tr>
          <td><span class="badge ${String(f.severity)}">${String(f.severity)}</span></td>
          <td>${String(f.category)}</td>
          <td>${String(f.rule_id)}</td>
          <td>${String(f.title)}</td>
        </tr>`
      ).join('')}
    </tbody>
  </table>
</body>
</html>`
}
