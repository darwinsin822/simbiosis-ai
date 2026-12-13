import { app, clipboard, dialog, ipcMain } from 'electron'
import { join } from 'path'
import { z } from 'zod'
import { IPC_CHANNELS } from '@shared/constants/ipc'
import {
  aiProviderIdSchema,
  githubCloneRepoSchema,
  githubSaveTokenSchema,
  isValidSafeExternalUrl,
  updateProviderSchema,
  updateSettingsSchema,
  workspaceBoundsPayloadSchema
} from '@shared/schemas'
import type { IpcResult } from '@shared/types'
import { backupDatabase, getDatabasePath } from '../database/db'
import type { SimbiosisRepository } from '../database/repository'
import type { BrowserManager } from '../browser/browserManager'
import type { GitHubService } from '../integrations/githubService'
import type { IntegrationManager } from '../integrations/integrationManager'

function wrap<T>(fn: () => T | Promise<T>): Promise<IpcResult<T>> {
  return Promise.resolve()
    .then(fn)
    .then((data) => ({ ok: true, data }))
    .catch((err) => ({
      ok: false,
      error: err instanceof Error ? err.message : 'Error interno inesperado.'
    }))
}

export function registerIpcHandlers(
  repo: SimbiosisRepository,
  browserManager: BrowserManager,
  integrations: IntegrationManager,
  github: GitHubService
): void {
  // App & Settings
  ipcMain.handle(IPC_CHANNELS.APP_GET_INFO, () =>
    wrap(() => ({
      name: 'SIMBIOSIS AI',
      version: app.getVersion(),
      platform: process.platform,
      electronVersion: process.versions.electron,
      nodeVersion: process.versions.node,
      userDataPath: app.getPath('userData'),
      databasePath: getDatabasePath()
    }))
  )

  ipcMain.handle(IPC_CHANNELS.APP_BACKUP_DB, () =>
    wrap(async () => {
      const backupDir = join(app.getPath('userData'), 'backups')
      const backupPath = await backupDatabase(backupDir)
      repo.logActivity('database', null, 'backup', 'Respaldo SQLite creado')
      return { backupPath }
    })
  )

  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, () => wrap(() => repo.getSettings()))

  ipcMain.handle(IPC_CHANNELS.SETTINGS_UPDATE, (_e, raw) =>
    wrap(() => {
      const parsed = updateSettingsSchema.parse(raw)
      return repo.updateSettings(parsed)
    })
  )

  ipcMain.handle(IPC_CHANNELS.CLIPBOARD_WRITE, (_e, raw) =>
    wrap(() => {
      const text = z.string().max(500_000).parse(raw)
      clipboard.writeText(text)
      return true
    })
  )

  ipcMain.handle(IPC_CHANNELS.DIALOG_SELECT_DIRECTORY, () =>
    wrap(async () => {
      const res = await dialog.showOpenDialog({
        title: 'Seleccionar directorio destino',
        properties: ['openDirectory', 'createDirectory']
      })
      if (res.canceled || res.filePaths.length === 0) return null
      return res.filePaths[0]
    })
  )

  ipcMain.handle(IPC_CHANNELS.SHELL_OPEN_EXTERNAL, (_e, raw) =>
    wrap(async () => {
      const url = z.string().parse(raw)
      if (!isValidSafeExternalUrl(url)) {
        throw new Error('URL no permitida.')
      }
      await browserManager.openUrlExternal(url)
      return true
    })
  )

  // Dashboard & Activity
  ipcMain.handle(IPC_CHANNELS.DASHBOARD_GET_SUMMARY, () => wrap(() => repo.getDashboardSummary()))
  ipcMain.handle(IPC_CHANNELS.ACTIVITY_LIST, (_e, limit) =>
    wrap(() => repo.listActivity(z.number().int().min(1).max(200).optional().parse(limit) ?? 20))
  )

  // AI Providers
  ipcMain.handle(IPC_CHANNELS.PROVIDERS_LIST, () => wrap(() => repo.listProviders()))
  ipcMain.handle(IPC_CHANNELS.PROVIDERS_UPDATE, (_e, raw) =>
    wrap(() => repo.updateProvider(updateProviderSchema.parse(raw)))
  )

  // Browser Manager (WebContentsView)
  ipcMain.handle(IPC_CHANNELS.BROWSER_SYNC_LAYOUT, (_e, raw) =>
    wrap(() => {
      const parsed = workspaceBoundsPayloadSchema.parse(raw)
      browserManager.syncLayout(parsed)
      return true
    })
  )
  ipcMain.handle(IPC_CHANNELS.BROWSER_HIDE_ALL, () =>
    wrap(() => {
      browserManager.hideAll()
      return true
    })
  )
  ipcMain.handle(IPC_CHANNELS.BROWSER_RELOAD, (_e, id) =>
    wrap(() => {
      browserManager.reload(aiProviderIdSchema.parse(id))
      return true
    })
  )
  ipcMain.handle(IPC_CHANNELS.BROWSER_GO_BACK, (_e, id) =>
    wrap(() => {
      browserManager.goBack(aiProviderIdSchema.parse(id))
      return true
    })
  )
  ipcMain.handle(IPC_CHANNELS.BROWSER_GO_FORWARD, (_e, id) =>
    wrap(() => {
      browserManager.goForward(aiProviderIdSchema.parse(id))
      return true
    })
  )
  ipcMain.handle(IPC_CHANNELS.BROWSER_CLOSE_VIEW, (_e, id) =>
    wrap(() => {
      browserManager.closeView(aiProviderIdSchema.parse(id))
      return true
    })
  )
  ipcMain.handle(IPC_CHANNELS.BROWSER_OPEN_EXTERNAL, (_e, id) =>
    wrap(async () => {
      await browserManager.openProviderExternal(aiProviderIdSchema.parse(id))
      return true
    })
  )
  ipcMain.handle(IPC_CHANNELS.BROWSER_CLEAR_SESSION, (_e, id) =>
    wrap(async () => {
      await browserManager.clearSession(aiProviderIdSchema.parse(id))
      return true
    })
  )
  ipcMain.handle(IPC_CHANNELS.BROWSER_GET_STATUSES, () => wrap(() => browserManager.getStatuses()))

  // Local Integrations
  ipcMain.handle(IPC_CHANNELS.INTEGRATIONS_DETECT_ALL, () => wrap(() => integrations.detectAll()))
  ipcMain.handle(IPC_CHANNELS.INTEGRATIONS_CHECK_OPENCODE_SERVER, (_e, url) =>
    wrap(() => integrations.checkOpenCodeServer(z.string().parse(url)))
  )
  ipcMain.handle(IPC_CHANNELS.INTEGRATIONS_OPEN_OPENCODE, (_e, projectPath) =>
    wrap(() => integrations.openOpenCode(z.string().nullable().optional().parse(projectPath)))
  )
  ipcMain.handle(IPC_CHANNELS.INTEGRATIONS_OPEN_ANTIGRAVITY, (_e, projectPath) =>
    wrap(() => integrations.openAntigravity(z.string().nullable().optional().parse(projectPath)))
  )
  ipcMain.handle(IPC_CHANNELS.INTEGRATIONS_OPEN_TERMINAL, (_e, projectPath) =>
    wrap(() => integrations.openTerminal(z.string().nullable().optional().parse(projectPath)))
  )
  ipcMain.handle(IPC_CHANNELS.INTEGRATIONS_GIT_STATUS, (_e, repoPath) =>
    wrap(() => integrations.getGitStatus(z.string().min(1).parse(repoPath)))
  )

  // GitHub Integration
  ipcMain.handle(IPC_CHANNELS.GITHUB_GET_STATUS, () => wrap(() => github.getStatus()))
  ipcMain.handle(IPC_CHANNELS.GITHUB_SAVE_TOKEN, (_e, raw) =>
    wrap(async () => {
      const parsed = githubSaveTokenSchema.parse(raw)
      repo.saveGitHubToken(parsed.token)
      return github.getStatus()
    })
  )
  ipcMain.handle(IPC_CHANNELS.GITHUB_DELETE_TOKEN, () =>
    wrap(async () => {
      repo.deleteGitHubToken()
      return github.getStatus()
    })
  )
  ipcMain.handle(IPC_CHANNELS.GITHUB_LIST_REPOS, () => wrap(() => github.listRepos()))
  ipcMain.handle(IPC_CHANNELS.GITHUB_LIST_ISSUES_PRS, (_e, login) =>
    wrap(() => github.listIssuesAndPrs(z.string().trim().min(1).parse(login)))
  )
  ipcMain.handle(IPC_CHANNELS.GITHUB_CLONE_REPO, (_e, raw) =>
    wrap(() => {
      const parsed = githubCloneRepoSchema.parse(raw)
      return github.cloneRepo(parsed.cloneUrl, parsed.destinationDir)
    })
  )
}
