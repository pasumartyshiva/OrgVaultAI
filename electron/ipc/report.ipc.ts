import { ipcMain, shell, dialog, BrowserWindow, app } from 'electron'
import path from 'path'
import fs from 'fs'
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

      const findings = db.all<Record<string, unknown>>('SELECT * FROM findings WHERE scan_id = ? ORDER BY CASE severity WHEN \'critical\' THEN 0 WHEN \'medium\' THEN 1 WHEN \'minor\' THEN 2 ELSE 3 END', [scanId])
      const org = db.get<Record<string, unknown>>('SELECT * FROM orgs WHERE id = ?', [scan.org_id])

      // Determine output path
      let savePath = outputPath
      if (!savePath) {
        const defaultDir = path.join(app.getPath('documents'), 'OrgVault AI Reports')
        if (!fs.existsSync(defaultDir)) fs.mkdirSync(defaultDir, { recursive: true })
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
        const orgName = (String(org?.name ?? 'Unknown')).replace(/[^a-zA-Z0-9]/g, '_')
        savePath = path.join(defaultDir, `OrgVault_${orgName}_${timestamp}.pdf`)
      }

      // Build the full HTML report
      const htmlContent = buildFullHtmlReport({ scan, findings, org: org ?? {}, reportType })

      // Use Electron's printToPDF for high-quality output
      const pdfData = await renderToPdf(htmlContent)
      fs.writeFileSync(savePath, pdfData)

      return {
        success: true,
        outputPath: savePath,
        message: `Report saved to ${path.basename(savePath)}`,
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

// Render HTML content to PDF using a hidden BrowserWindow + printToPDF
async function renderToPdf(htmlContent: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({
      show: false,
      width: 1200,
      height: 900,
      webPreferences: { nodeIntegration: false, contextIsolation: true },
    })

    // Write HTML to a temp file so we can load it properly
    const tmpPath = path.join(app.getPath('temp'), `orgvault-report-${Date.now()}.html`)
    fs.writeFileSync(tmpPath, htmlContent, 'utf-8')

    win.loadFile(tmpPath)

    win.webContents.once('did-finish-load', async () => {
      try {
        // Give page a moment to render charts/styles
        await new Promise((res) => setTimeout(res, 800))

        const pdfBuffer = await win.webContents.printToPDF({
          printBackground: true,
          pageSize: 'Letter',
          margins: { top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 },
        })

        win.destroy()
        fs.unlinkSync(tmpPath)
        resolve(Buffer.from(pdfBuffer))
      } catch (err) {
        win.destroy()
        try { fs.unlinkSync(tmpPath) } catch { /* ignore */ }
        reject(err)
      }
    })

    win.webContents.once('did-fail-load', (_e, code, desc) => {
      win.destroy()
      try { fs.unlinkSync(tmpPath) } catch { /* ignore */ }
      reject(new Error(`Failed to load report page: ${desc} (${code})`))
    })
  })
}

function esc(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildFullHtmlReport(params: {
  scan: Record<string, unknown>
  findings: Record<string, unknown>[]
  org: Record<string, unknown>
  reportType: string
}): string {
  const { scan, findings, org } = params

  const critical = findings.filter(f => f.severity === 'critical')
  const medium = findings.filter(f => f.severity === 'medium')
  const minor = findings.filter(f => f.severity === 'minor')
  const debt = findings.filter(f => f.severity === 'tech_debt')

  const riskScore = Number(scan.risk_score ?? 0)
  const grade = riskScore <= 10 ? 'A' : riskScore <= 25 ? 'B' : riskScore <= 50 ? 'C' : riskScore <= 75 ? 'D' : 'F'
  const gradeColor = grade === 'A' || grade === 'B' ? '#22c55e' : grade === 'C' ? '#eab308' : grade === 'D' ? '#f97316' : '#ef4444'
  const riskLevel = riskScore <= 10 ? 'Low' : riskScore <= 25 ? 'Low-Medium' : riskScore <= 50 ? 'Medium' : riskScore <= 75 ? 'High' : 'Critical'

  const scanDate = scan.started_at
    ? new Date(Number(scan.started_at)).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })

  // Category breakdown for overview
  const categoryMap: Record<string, number> = {}
  for (const f of findings) {
    const c = String(f.category)
    categoryMap[c] = (categoryMap[c] ?? 0) + 1
  }

  // Group medium findings by category
  const medByCategory: Record<string, Record<string, unknown>[]> = {}
  for (const f of medium) {
    const c = String(f.category)
    if (!medByCategory[c]) medByCategory[c] = []
    medByCategory[c].push(f)
  }

  const renderSeverityBadge = (sev: unknown) => {
    const s = String(sev)
    const colors: Record<string, string> = {
      critical: 'background:#fee2e2;color:#dc2626;',
      medium: 'background:#ffedd5;color:#ea580c;',
      minor: 'background:#fef9c3;color:#ca8a04;',
      tech_debt: 'background:#f3f4f6;color:#6b7280;',
    }
    return `<span style="display:inline-block;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:700;${colors[s] ?? ''}">${s === 'tech_debt' ? 'TECH DEBT' : s.toUpperCase()}</span>`
  }

  const renderCriticalFindings = () => critical.map(f => `
    <div style="border:1px solid #fecaca;border-radius:8px;padding:16px;margin-bottom:16px;background:#fff5f5;">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:8px;">
        <div style="flex:1;">
          <h4 style="font-size:14px;font-weight:700;color:#1a1a2e;margin:0 0 4px;">${esc(f.title)}</h4>
          <div style="font-size:12px;color:#6b7280;">${esc(f.rule_id)} · ${esc(f.category)} · ${esc(f.metadata_type ?? '')} <strong>${esc(f.metadata_name ?? '')}</strong>${f.line_number ? ` · Line ${f.line_number}` : ''}</div>
        </div>
        ${renderSeverityBadge(f.severity)}
      </div>
      <p style="font-size:13px;color:#374151;margin:8px 0;">${esc(f.description)}</p>
      ${f.recommendation ? `<div style="background:#fff;border:1px solid #e5e7eb;border-radius:6px;padding:10px;margin-top:8px;"><strong style="font-size:12px;color:#374151;">Remediation: </strong><span style="font-size:12px;color:#374151;">${esc(f.recommendation)}</span></div>` : ''}
      ${f.ai_insight ? `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:10px;margin-top:8px;"><strong style="font-size:12px;color:#1d4ed8;">AI Insight: </strong><span style="font-size:12px;color:#1e3a8a;">${esc(f.ai_insight)}</span></div>` : ''}
    </div>
  `).join('')

  const renderMediumSection = () => Object.entries(medByCategory).map(([cat, catFindings]) => `
    <div style="margin-bottom:20px;">
      <h4 style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#6b7280;margin:0 0 8px;">${esc(cat)}</h4>
      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead>
          <tr style="background:#f9fafb;">
            <th style="padding:6px 10px;text-align:left;border:1px solid #e5e7eb;">Finding</th>
            <th style="padding:6px 10px;text-align:left;border:1px solid #e5e7eb;width:160px;">Component</th>
            <th style="padding:6px 10px;text-align:left;border:1px solid #e5e7eb;width:200px;">Recommendation</th>
          </tr>
        </thead>
        <tbody>
          ${catFindings.map(f => `
            <tr>
              <td style="padding:6px 10px;border:1px solid #e5e7eb;">${esc(f.title)}</td>
              <td style="padding:6px 10px;border:1px solid #e5e7eb;font-family:monospace;font-size:11px;">${esc(f.metadata_name ?? '—')}</td>
              <td style="padding:6px 10px;border:1px solid #e5e7eb;color:#6b7280;font-size:11px;">${esc(String(f.recommendation ?? '').slice(0, 120))}${String(f.recommendation ?? '').length > 120 ? '…' : ''}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `).join('')

  const renderDebtRegister = () => `
    <table style="width:100%;border-collapse:collapse;font-size:12px;">
      <thead>
        <tr style="background:#f9fafb;">
          <th style="padding:6px 10px;text-align:left;border:1px solid #e5e7eb;">Rule</th>
          <th style="padding:6px 10px;text-align:left;border:1px solid #e5e7eb;">Finding</th>
          <th style="padding:6px 10px;text-align:left;border:1px solid #e5e7eb;width:140px;">Component</th>
          <th style="padding:6px 10px;text-align:left;border:1px solid #e5e7eb;width:80px;">Category</th>
        </tr>
      </thead>
      <tbody>
        ${debt.map(f => `
          <tr>
            <td style="padding:6px 10px;border:1px solid #e5e7eb;font-family:monospace;font-size:11px;color:#6b7280;">${esc(f.rule_id)}</td>
            <td style="padding:6px 10px;border:1px solid #e5e7eb;">${esc(f.title)}</td>
            <td style="padding:6px 10px;border:1px solid #e5e7eb;font-family:monospace;font-size:11px;">${esc(f.metadata_name ?? '—')}</td>
            <td style="padding:6px 10px;border:1px solid #e5e7eb;text-transform:capitalize;">${esc(f.category)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `

  const renderRoadmap = () => {
    const day30 = critical.slice(0, 5).map(f => String(f.title))
    const day60 = medium.slice(0, 8).map(f => String(f.title))
    const day90 = [...minor.slice(0, 5), ...debt.slice(0, 5)].map(f => String(f.title))
    return `
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;">
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:16px;">
          <h4 style="font-size:13px;font-weight:700;color:#dc2626;margin:0 0 12px;">30 Days — Critical</h4>
          <ul style="margin:0;padding-left:16px;font-size:12px;color:#374151;line-height:1.8;">
            ${day30.length ? day30.map(t => `<li>${esc(t)}</li>`).join('') : '<li style="color:#9ca3af;">No critical items</li>'}
          </ul>
        </div>
        <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:16px;">
          <h4 style="font-size:13px;font-weight:700;color:#ea580c;margin:0 0 12px;">60 Days — Medium</h4>
          <ul style="margin:0;padding-left:16px;font-size:12px;color:#374151;line-height:1.8;">
            ${day60.length ? day60.map(t => `<li>${esc(t)}</li>`).join('') : '<li style="color:#9ca3af;">No medium items</li>'}
          </ul>
        </div>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;">
          <h4 style="font-size:13px;font-weight:700;color:#16a34a;margin:0 0 12px;">90 Days — Polish</h4>
          <ul style="margin:0;padding-left:16px;font-size:12px;color:#374151;line-height:1.8;">
            ${day90.length ? day90.map(t => `<li>${esc(t)}</li>`).join('') : '<li style="color:#9ca3af;">No items</li>'}
          </ul>
        </div>
      </div>
    `
  }

  const aiSummary = String(scan.ai_summary ??
    `This Salesforce org security assessment identified ${findings.length} findings across multiple categories. ` +
    (critical.length > 0 ? `There are ${critical.length} critical findings requiring immediate attention, particularly in the ${Object.keys(categoryMap).slice(0, 2).join(' and ')} categories. ` : 'No critical findings were identified. ') +
    `The overall risk score of ${riskScore}/100 (Grade ${grade}) reflects ${riskLevel.toLowerCase()} security posture. ` +
    (medium.length > 0 ? `${medium.length} medium-severity findings should be addressed within 60 days. ` : '') +
    (debt.length > 0 ? `${debt.length} technical debt items represent code quality improvements that will reduce long-term risk.` : '')
  )

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>OrgVault AI Security Report — ${esc(org.name)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #1a1a2e; background: #fff; }

    /* Cover page */
    .cover { min-height: 100vh; display: flex; flex-direction: column; background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%); color: white; page-break-after: always; }
    .cover-header { padding: 32px 48px; display: flex; align-items: center; gap: 12px; border-bottom: 1px solid rgba(255,255,255,0.1); }
    .cover-logo { font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
    .cover-logo span { color: #6272f1; }
    .cover-body { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 48px; text-align: center; }
    .cover-title { font-size: 38px; font-weight: 800; letter-spacing: -1px; margin-bottom: 8px; }
    .cover-org { font-size: 22px; font-weight: 600; color: #a5b4fc; margin-bottom: 4px; }
    .cover-url { font-size: 13px; color: rgba(255,255,255,0.5); margin-bottom: 40px; }
    .cover-score-ring { width: 160px; height: 160px; border-radius: 50%; background: rgba(255,255,255,0.08); border: 3px solid ${gradeColor}; display: flex; flex-direction: column; align-items: center; justify-content: center; margin: 0 auto 32px; }
    .cover-score-num { font-size: 52px; font-weight: 900; color: ${gradeColor}; line-height: 1; }
    .cover-score-label { font-size: 13px; color: rgba(255,255,255,0.7); }
    .cover-grade { font-size: 28px; font-weight: 900; color: ${gradeColor}; }
    .cover-meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin-top: 40px; }
    .meta-item { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); border-radius: 8px; padding: 16px; }
    .meta-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: rgba(255,255,255,0.5); margin-bottom: 4px; }
    .meta-value { font-size: 14px; font-weight: 600; }
    .cover-confidential { padding: 20px 48px; border-top: 1px solid rgba(255,255,255,0.1); font-size: 11px; color: rgba(255,255,255,0.4); text-align: center; letter-spacing: 0.1em; text-transform: uppercase; }

    /* Page layout */
    .page { padding: 48px; page-break-before: always; }
    .section-header { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; padding-bottom: 12px; border-bottom: 2px solid #6272f1; }
    .section-number { width: 28px; height: 28px; background: #6272f1; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 700; color: white; flex-shrink: 0; }
    .section-title { font-size: 20px; font-weight: 700; color: #1a1a2e; }

    /* Stats grid */
    .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px; }
    .stat-card { border-radius: 8px; padding: 16px; text-align: center; }
    .stat-card.critical { background: #fee2e2; border: 1px solid #fecaca; }
    .stat-card.medium { background: #ffedd5; border: 1px solid #fed7aa; }
    .stat-card.minor { background: #fef9c3; border: 1px solid #fef08a; }
    .stat-card.debt { background: #f3f4f6; border: 1px solid #e5e7eb; }
    .stat-num { font-size: 36px; font-weight: 900; }
    .stat-card.critical .stat-num { color: #dc2626; }
    .stat-card.medium .stat-num { color: #ea580c; }
    .stat-card.minor .stat-num { color: #ca8a04; }
    .stat-card.debt .stat-num { color: #6b7280; }
    .stat-label { font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; margin-top: 4px; }

    /* Risk overview */
    .risk-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .risk-table th { padding: 8px 12px; background: #f9fafb; text-align: left; border: 1px solid #e5e7eb; font-weight: 600; }
    .risk-table td { padding: 8px 12px; border: 1px solid #e5e7eb; }
    .risk-bar { height: 8px; border-radius: 4px; background: #e5e7eb; }
    .risk-bar-fill { height: 100%; border-radius: 4px; }

    /* AI summary */
    .ai-summary-box { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 20px; }
    .ai-summary-box p { font-size: 14px; line-height: 1.8; color: #1e3a8a; }

    /* Footer */
    @page { margin: 0; }
    .page-footer { position: fixed; bottom: 24px; left: 0; right: 0; text-align: center; font-size: 10px; color: #9ca3af; }

    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .cover { height: 100vh; }
      .no-break { page-break-inside: avoid; }
    }
  </style>
</head>
<body>

<!-- ===== COVER PAGE ===== -->
<div class="cover">
  <div class="cover-header">
    <div class="cover-logo">OrgVault<span> AI</span></div>
    <div style="margin-left:auto;font-size:12px;color:rgba(255,255,255,0.5);">Salesforce Security Assessment</div>
  </div>
  <div class="cover-body">
    <div class="cover-title">Security Assessment</div>
    <div class="cover-org">${esc(org.name)}</div>
    <div class="cover-url">${esc(org.instance_url)}</div>
    <div class="cover-score-ring">
      <div class="cover-score-num">${riskScore}</div>
      <div class="cover-score-label">Risk Score</div>
    </div>
    <div style="font-size:16px;color:rgba(255,255,255,0.7);">Grade: <span class="cover-grade">${grade}</span> &nbsp;·&nbsp; ${riskLevel} Risk</div>
    <div class="cover-meta">
      <div class="meta-item">
        <div class="meta-label">Report Date</div>
        <div class="meta-value">${scanDate}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">Total Findings</div>
        <div class="meta-value">${findings.length}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">Prepared By</div>
        <div class="meta-value">OrgVault AI</div>
      </div>
    </div>
  </div>
  <div class="cover-confidential">Confidential — For authorized use only</div>
</div>

<!-- ===== SECTION 1: EXECUTIVE SUMMARY ===== -->
<div class="page">
  <div class="section-header">
    <div class="section-number">1</div>
    <div class="section-title">Executive Summary</div>
  </div>

  <div class="stats-grid">
    <div class="stat-card critical">
      <div class="stat-num">${critical.length}</div>
      <div class="stat-label">Critical</div>
    </div>
    <div class="stat-card medium">
      <div class="stat-num">${medium.length}</div>
      <div class="stat-label">Medium</div>
    </div>
    <div class="stat-card minor">
      <div class="stat-num">${minor.length}</div>
      <div class="stat-label">Minor</div>
    </div>
    <div class="stat-card debt">
      <div class="stat-num">${debt.length}</div>
      <div class="stat-label">Tech Debt</div>
    </div>
  </div>

  <div class="ai-summary-box">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
      <div style="background:#3b82f6;border-radius:4px;padding:4px 8px;font-size:11px;font-weight:700;color:white;">AI ANALYSIS</div>
    </div>
    <p>${esc(aiSummary)}</p>
  </div>
</div>

<!-- ===== SECTION 2: RISK OVERVIEW ===== -->
<div class="page">
  <div class="section-header">
    <div class="section-number">2</div>
    <div class="section-title">Risk Overview</div>
  </div>

  <div style="display:grid;grid-template-columns:auto 1fr;gap:24px;align-items:start;margin-bottom:24px;">
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:24px;text-align:center;min-width:140px;">
      <div style="font-size:56px;font-weight:900;color:${gradeColor};line-height:1;">${riskScore}</div>
      <div style="font-size:14px;color:#6b7280;margin-top:4px;">/ 100 Risk Score</div>
      <div style="font-size:32px;font-weight:900;color:${gradeColor};margin-top:8px;">Grade ${grade}</div>
      <div style="font-size:13px;color:#6b7280;margin-top:4px;">${riskLevel} Risk</div>
    </div>

    <table class="risk-table">
      <thead>
        <tr>
          <th>Category</th>
          <th>Findings</th>
          <th>Critical</th>
          <th style="width:200px;">Distribution</th>
        </tr>
      </thead>
      <tbody>
        ${Object.entries(categoryMap).sort(([,a],[,b]) => b - a).map(([cat, count]) => {
          const catCrit = findings.filter(f => f.category === cat && f.severity === 'critical').length
          const pct = Math.round((count / Math.max(findings.length, 1)) * 100)
          return `
            <tr>
              <td style="text-transform:capitalize;font-weight:500;">${esc(cat)}</td>
              <td style="text-align:center;">${count}</td>
              <td style="text-align:center;color:${catCrit > 0 ? '#dc2626' : '#6b7280'};">${catCrit}</td>
              <td>
                <div class="risk-bar"><div class="risk-bar-fill" style="width:${pct}%;background:#6272f1;"></div></div>
              </td>
            </tr>
          `
        }).join('')}
      </tbody>
    </table>
  </div>
</div>

<!-- ===== SECTION 3: CRITICAL FINDINGS ===== -->
${critical.length > 0 ? `
<div class="page">
  <div class="section-header">
    <div class="section-number">3</div>
    <div class="section-title">Critical Findings <span style="font-size:14px;font-weight:400;color:#6b7280;">(${critical.length} items — Immediate action required)</span></div>
  </div>
  ${renderCriticalFindings()}
</div>` : ''}

<!-- ===== SECTION 4: MEDIUM FINDINGS ===== -->
${medium.length > 0 ? `
<div class="page">
  <div class="section-header">
    <div class="section-number">${critical.length > 0 ? '4' : '3'}</div>
    <div class="section-title">Medium Findings <span style="font-size:14px;font-weight:400;color:#6b7280;">(${medium.length} items — Address within 60 days)</span></div>
  </div>
  ${renderMediumSection()}
</div>` : ''}

<!-- ===== SECTION 5: TECHNICAL DEBT REGISTER ===== -->
${debt.length > 0 ? `
<div class="page">
  <div class="section-header">
    <div class="section-number">${4 + (critical.length > 0 ? 1 : 0) + (medium.length > 0 ? 1 : 0) - 1}</div>
    <div class="section-title">Technical Debt Register <span style="font-size:14px;font-weight:400;color:#6b7280;">(${debt.length} items)</span></div>
  </div>
  ${renderDebtRegister()}
</div>` : ''}

<!-- ===== SECTION 6: REMEDIATION ROADMAP ===== -->
<div class="page">
  <div class="section-header">
    <div class="section-number" style="background:#16a34a;">✓</div>
    <div class="section-title">Remediation Roadmap</div>
  </div>
  <p style="font-size:13px;color:#6b7280;margin-bottom:20px;">Prioritized action plan based on finding severity and business impact.</p>
  ${renderRoadmap()}
</div>

<!-- ===== APPENDIX: MINOR FINDINGS ===== -->
${minor.length > 0 ? `
<div class="page">
  <div class="section-header">
    <div class="section-number" style="background:#9ca3af;">A</div>
    <div class="section-title">Appendix — Minor Findings</div>
  </div>
  <table style="width:100%;border-collapse:collapse;font-size:12px;">
    <thead>
      <tr style="background:#f9fafb;">
        <th style="padding:6px 10px;text-align:left;border:1px solid #e5e7eb;">Rule</th>
        <th style="padding:6px 10px;text-align:left;border:1px solid #e5e7eb;">Finding</th>
        <th style="padding:6px 10px;text-align:left;border:1px solid #e5e7eb;width:120px;">Component</th>
        <th style="padding:6px 10px;text-align:left;border:1px solid #e5e7eb;width:80px;">Category</th>
      </tr>
    </thead>
    <tbody>
      ${minor.map(f => `
        <tr>
          <td style="padding:5px 10px;border:1px solid #e5e7eb;font-family:monospace;font-size:10px;color:#6b7280;">${esc(f.rule_id)}</td>
          <td style="padding:5px 10px;border:1px solid #e5e7eb;font-size:12px;">${esc(f.title)}</td>
          <td style="padding:5px 10px;border:1px solid #e5e7eb;font-family:monospace;font-size:10px;">${esc(f.metadata_name ?? '—')}</td>
          <td style="padding:5px 10px;border:1px solid #e5e7eb;font-size:11px;text-transform:capitalize;">${esc(f.category)}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>
</div>` : ''}

<div class="page-footer">OrgVault AI Security Report · ${scanDate} · Confidential · Generated by OrgVault AI</div>
</body>
</html>`
}
