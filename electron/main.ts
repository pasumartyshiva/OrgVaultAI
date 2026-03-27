import { app, BrowserWindow, shell, ipcMain } from 'electron'
import path from 'path'
import { setupMenu } from './menu'
import { registerOrgIpc } from './ipc/org.ipc'
import { registerScanIpc } from './ipc/scan.ipc'
import { registerReportIpc } from './ipc/report.ipc'
import { registerLicenseIpc } from './ipc/license.ipc'
import { DatabaseService } from './services/database.service'
import { setupUpdater } from './services/updater.service'

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

let mainWindow: BrowserWindow | null = null

async function createWindow(): Promise<void> {
  // Initialize database before creating window
  const db = DatabaseService.getInstance()
  await db.initialize()

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    titleBarStyle: 'hiddenInset',
    vibrancy: 'sidebar',
    visualEffectState: 'active',
    backgroundColor: '#0f1117',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
    },
    show: false,
  })

  // Show window when ready to prevent flickering
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
    if (isDev) {
      mainWindow?.webContents.openDevTools()
    }
  })

  // Load the app
  if (isDev) {
    await mainWindow.loadURL('http://localhost:5173')
  } else {
    await mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  // Open external links in default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:') || url.startsWith('http:')) {
      shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  // Security: prevent navigation to external URLs
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowedOrigins = ['http://localhost:5173', 'file://']
    const isAllowed = allowedOrigins.some(origin => url.startsWith(origin))
    if (!isAllowed) {
      event.preventDefault()
    }
  })

  setupMenu(mainWindow)
}

// Register all IPC handlers
function registerIpcHandlers(): void {
  registerOrgIpc()
  registerScanIpc()
  registerReportIpc()
  registerLicenseIpc()
}

app.whenReady().then(async () => {
  // Security: set Content-Security-Policy
  app.on('web-contents-created', (_, contents) => {
    contents.on('will-navigate', (event, url) => {
      if (!isDev && !url.startsWith('file://')) {
        event.preventDefault()
      }
    })
  })

  registerIpcHandlers()
  await createWindow()

  if (!isDev) {
    setupUpdater()
  }

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  DatabaseService.getInstance().close()
})

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason)
})
