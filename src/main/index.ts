import { app, BrowserWindow } from 'electron'
import { join } from 'path'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { IPC_CHANNELS } from '@shared/constants/ipc'
import { closeDatabase, initDatabase } from './database/db'
import { SimbiosisRepository } from './database/repository'
import { BrowserManager } from './browser/browserManager'
import { DeepSeekHarnessManager } from './integrations/deepseekHarnessManager'
import { IntegrationManager } from './integrations/integrationManager'
import { registerIpcHandlers } from './ipc/registerIpc'
import { createMainWindow } from './window/createMainWindow'

let mainWindow: BrowserWindow | null = null
let browserManager: BrowserManager | null = null
let dshManager: DeepSeekHarnessManager | null = null

app.setName('SIMBIOSIS AI')

function bootstrap(): void {
  const dbPath = join(app.getPath('userData'), 'simbiosis-ai.db')
  const db = initDatabase(dbPath)
  const repo = new SimbiosisRepository(db)
  const integrations = new IntegrationManager(repo)
  const dshRepoPath = join(app.getAppPath(), 'integrations', 'deepseek-harness')
  dshManager = new DeepSeekHarnessManager(dshRepoPath, repo)

  mainWindow = createMainWindow()
  browserManager = new BrowserManager(mainWindow, repo)

  browserManager.onStatusChange((status) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.BROWSER_STATUS_EVENT, status)
    }
  })

  registerIpcHandlers(repo, browserManager, integrations, dshManager)

  mainWindow.on('closed', () => {
    browserManager?.disposeAll()
    browserManager = null
    mainWindow = null
  })
}

const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    electronApp.setAppUserModelId('com.simbiosis.ai')

    app.on('browser-window-created', (_event, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    bootstrap()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        bootstrap()
      }
    })
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  dshManager?.dispose()
  browserManager?.disposeAll()
  closeDatabase()
})
