import { contextBridge, ipcRenderer } from 'electron'

// Type-safe IPC channel definitions
type OrgChannel =
  | 'org:connect-oauth'
  | 'org:connect-jwt'
  | 'org:disconnect'
  | 'org:list'
  | 'org:test-connection'
  | 'org:get-info'

type ScanChannel =
  | 'scan:start'
  | 'scan:stop'
  | 'scan:status'
  | 'scan:history'
  | 'scan:get-findings'
  | 'scan:get-summary'

type ReportChannel =
  | 'report:generate-pdf'
  | 'report:export-json'
  | 'report:open-folder'

type LicenseChannel =
  | 'license:validate'
  | 'license:activate'
  | 'license:deactivate'
  | 'license:get-status'
  | 'license:get-hardware-id'

type IpcChannel = OrgChannel | ScanChannel | ReportChannel | LicenseChannel

function invoke(channel: IpcChannel, ...args: unknown[]): Promise<unknown> {
  return ipcRenderer.invoke(channel, ...args)
}

function on(channel: string, callback: (...args: unknown[]) => void): () => void {
  const subscription = (_event: Electron.IpcRendererEvent, ...args: unknown[]) =>
    callback(...args)
  ipcRenderer.on(channel, subscription)
  return () => ipcRenderer.removeListener(channel, subscription)
}

// Expose typed API to renderer via window.orgvault
contextBridge.exposeInMainWorld('orgvault', {
  // ─── Org Management ───────────────────────────────────────────────────────
  org: {
    connectOAuth: (params: { instanceUrl?: string }) =>
      invoke('org:connect-oauth', params),
    connectJwt: (params: {
      instanceUrl: string
      consumerKey: string
      privateKey: string
      username: string
    }) => invoke('org:connect-jwt', params),
    disconnect: (orgId: string) => invoke('org:disconnect', orgId),
    list: () => invoke('org:list'),
    testConnection: (orgId: string) => invoke('org:test-connection', orgId),
    getInfo: (orgId: string) => invoke('org:get-info', orgId),
  },

  // ─── Scanning ─────────────────────────────────────────────────────────────
  scan: {
    start: (params: { orgId: string; scanTypes: string[]; useMockData?: boolean }) =>
      invoke('scan:start', params),
    stop: (scanId: string) => invoke('scan:stop', scanId),
    getStatus: (scanId: string) => invoke('scan:status', scanId),
    getHistory: (orgId?: string) => invoke('scan:history', orgId),
    getFindings: (scanId: string, filters?: Record<string, unknown>) =>
      invoke('scan:get-findings', scanId, filters),
    getSummary: (scanId: string) => invoke('scan:get-summary', scanId),
  },

  // ─── Reports ──────────────────────────────────────────────────────────────
  report: {
    generatePdf: (params: { scanId: string; reportType: string; outputPath?: string }) =>
      invoke('report:generate-pdf', params),
    exportJson: (params: { scanId: string; outputPath?: string }) =>
      invoke('report:export-json', params),
    openFolder: (folderPath: string) => invoke('report:open-folder', folderPath),
  },

  // ─── License ──────────────────────────────────────────────────────────────
  license: {
    validate: () => invoke('license:validate'),
    activate: (licenseKey: string) => invoke('license:activate', licenseKey),
    deactivate: () => invoke('license:deactivate'),
    getStatus: () => invoke('license:get-status'),
    getHardwareId: () => invoke('license:get-hardware-id'),
  },

  // ─── Event Subscriptions ──────────────────────────────────────────────────
  on: {
    scanProgress: (callback: (progress: unknown) => void) =>
      on('scan:progress', callback),
    scanComplete: (callback: (result: unknown) => void) =>
      on('scan:complete', callback),
    scanError: (callback: (error: unknown) => void) =>
      on('scan:error', callback),
    orgConnected: (callback: (org: unknown) => void) =>
      on('org:connected', callback),
    orgDisconnected: (callback: (orgId: unknown) => void) =>
      on('org:disconnected', callback),
    updateAvailable: (callback: (info: unknown) => void) =>
      on('update:available', callback),
  },
})

// Type declaration for TypeScript in renderer
export type OrgVaultApi = typeof import('./preload')
