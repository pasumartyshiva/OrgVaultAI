import { autoUpdater } from 'electron-updater'
import { BrowserWindow } from 'electron'

export function setupUpdater(): void {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  autoUpdater.logger = console as any
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => {
    sendToMainWindow('update:checking')
  })

  autoUpdater.on('update-available', (info) => {
    sendToMainWindow('update:available', info)
  })

  autoUpdater.on('update-not-available', (info) => {
    sendToMainWindow('update:not-available', info)
  })

  autoUpdater.on('error', (err) => {
    sendToMainWindow('update:error', err.message)
    console.error('Auto-updater error:', err)
  })

  autoUpdater.on('download-progress', (progress) => {
    sendToMainWindow('update:download-progress', progress)
  })

  autoUpdater.on('update-downloaded', (info) => {
    sendToMainWindow('update:downloaded', info)
  })

  // Check for updates on startup (after a small delay)
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch(err => {
      console.error('Failed to check for updates:', err)
    })
  }, 10000)
}

function sendToMainWindow(channel: string, ...args: unknown[]): void {
  const windows = BrowserWindow.getAllWindows()
  if (windows.length > 0) {
    windows[0].webContents.send(channel, ...args)
  }
}
