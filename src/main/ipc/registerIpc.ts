import { app, BrowserWindow, clipboard, dialog, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { join } from 'path'
import { z } from 'zod'
import { IPC_CHANNELS } from '@shared/constants/ipc'
import {
  aiProviderIdSchema,
  broadcastPromptSchema,
  captureResponsesSchema,
  githubCloneRepoSchema,
  githubLoginSchema,
  githubSaveTokenSchema,
  isValidSafeExternalUrl,
  setZoomSchema,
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
import { isTrustedRendererUrl } from '../window/createMainWindow'

function assertTrustedSender(event: IpcMainInvokeEvent, mainWindow: BrowserWindow): void {
  if (mainWindow.isDestroyed() || event.sender.id !== mainWindow.webContents.id) {
    throw new Error('Acceso IPC denegado: emisor no autorizado.')
  }
  const frameUrl = event.senderFrame?.url ?? ''
  if (!isTrustedRendererUrl(frameUrl)) {
    throw new Error('Acceso IPC denegado: origen no confiable.')
  }
}

function wrap<T>(
  event: IpcMainInvokeEvent,
  mainWindow: BrowserWindow,
  fn: () => T | Promise<T>
): Promise<IpcResult<T>> {
  return Promise.resolve()
    .then(() => {
      assertTrustedSender(event, mainWindow)
      return fn()
    })
    .then((data) => ({ ok: true, data }))
    .catch((err) => ({
      ok: false,
      error: err instanceof Error ? err.message : 'Error interno inesperado.'
    }))
}

export function registerIpcHandlers(
  mainWindow: BrowserWindow,
  repo: SimbiosisRepository,
  browserManager: BrowserManager,
  integrations: IntegrationManager,
  github: GitHubService
): void {
  const handle = <T>(
    channel: string,
    fn: (event: IpcMainInvokeEvent, ...args: unknown[]) => T | Promise<T>
  ) => {
    ipcMain.handle(channel, (event, ...args) => wrap(event, mainWindow, () => fn(event, ...args)))
  }

  // App & Settings
  handle(IPC_CHANNELS.APP_GET_INFO, () => ({
    name: 'SIMBIOSIS AI',
    version: app.getVersion(),
    platform: process.platform,
    electronVersion: process.versions.electron,
    nodeVersion: process.versions.node,
    userDataPath: app.getPath('userData'),
    databasePath: getDatabasePath()
  }))

  handle(IPC_CHANNELS.APP_BACKUP_DB, async () => {
    const backupDir = join(app.getPath('userData'), 'backups')
    const backupPath = await backupDatabase(backupDir)
    repo.logActivity('database', null, 'backup', 'Respaldo SQLite creado (sin secretos)')
    return { backupPath }
  })

  handle(IPC_CHANNELS.SETTINGS_GET, () => repo.getSettings())

  handle(IPC_CHANNELS.SETTINGS_UPDATE, (_e, raw) => {
    const parsed = updateSettingsSchema.parse(raw)
    return repo.updateSettings(parsed)
  })

  handle(IPC_CHANNELS.CLIPBOARD_WRITE, (_e, raw) => {
    const text = z.string().max(500_000).parse(raw)
    clipboard.writeText(text)
    return true
  })

  handle(IPC_CHANNELS.DIALOG_SELECT_DIRECTORY, async () => {
    const res = await dialog.showOpenDialog({
      title: 'Seleccionar directorio destino',
      properties: ['openDirectory', 'createDirectory']
    })
    if (res.canceled || res.filePaths.length === 0) return null
    return res.filePaths[0]
  })

  handle(IPC_CHANNELS.SHELL_OPEN_EXTERNAL, async (_e, raw) => {
    const url = z.string().parse(raw)
    if (!isValidSafeExternalUrl(url)) {
      throw new Error('URL no permitida.')
    }
    await browserManager.openUrlExternal(url)
    return true
  })

  // Dashboard & Activity
  handle(IPC_CHANNELS.DASHBOARD_GET_SUMMARY, () => repo.getDashboardSummary())
  handle(IPC_CHANNELS.ACTIVITY_LIST, (_e, limit) =>
    repo.listActivity(z.number().int().min(1).max(200).optional().parse(limit) ?? 20)
  )

  // AI Providers
  handle(IPC_CHANNELS.PROVIDERS_LIST, () => repo.listProviders())
  handle(IPC_CHANNELS.PROVIDERS_UPDATE, (_e, raw) =>
    repo.updateProvider(updateProviderSchema.parse(raw))
  )

  // Browser Manager (WebContentsView)
  handle(IPC_CHANNELS.BROWSER_SYNC_LAYOUT, (_e, raw) => {
    const parsed = workspaceBoundsPayloadSchema.parse(raw)
    browserManager.syncLayout(parsed)
    return true
  })
  handle(IPC_CHANNELS.BROWSER_HIDE_ALL, () => {
    browserManager.hideAll()
    return true
  })
  handle(IPC_CHANNELS.BROWSER_RELOAD, (_e, id) => {
    browserManager.reload(aiProviderIdSchema.parse(id))
    return true
  })
  handle(IPC_CHANNELS.BROWSER_GO_BACK, (_e, id) => {
    browserManager.goBack(aiProviderIdSchema.parse(id))
    return true
  })
  handle(IPC_CHANNELS.BROWSER_GO_FORWARD, (_e, id) => {
    browserManager.goForward(aiProviderIdSchema.parse(id))
    return true
  })
  handle(IPC_CHANNELS.BROWSER_SET_ZOOM, (_e, raw) => {
    const parsed = setZoomSchema.parse(raw)
    return browserManager.setZoom(parsed.providerId, parsed.zoomFactor)
  })
  handle(IPC_CHANNELS.BROWSER_BROADCAST_PROMPT, (_e, raw) => {
    const parsed = broadcastPromptSchema.parse(raw)
    return browserManager.broadcastPrompt(parsed.providerIds, parsed.prompt, parsed.pressEnter)
  })
  handle(IPC_CHANNELS.BROWSER_CAPTURE_RESPONSES, (_e, raw) => {
    const parsed = captureResponsesSchema.parse(raw)
    return browserManager.captureLatestResponses(parsed.providerIds)
  })
  handle(IPC_CHANNELS.BROWSER_CLOSE_VIEW, (_e, id) => {
    browserManager.closeView(aiProviderIdSchema.parse(id))
    return true
  })
  handle(IPC_CHANNELS.BROWSER_OPEN_EXTERNAL, async (_e, id) => {
    await browserManager.openProviderExternal(aiProviderIdSchema.parse(id))
    return true
  })
  handle(IPC_CHANNELS.BROWSER_CLEAR_SESSION, async (_e, id) => {
    await browserManager.clearSession(aiProviderIdSchema.parse(id))
    return true
  })
  handle(IPC_CHANNELS.BROWSER_GET_STATUSES, () => browserManager.getStatuses())

  // Local Integrations
  handle(IPC_CHANNELS.INTEGRATIONS_DETECT_ALL, () => integrations.detectAll())
  handle(IPC_CHANNELS.INTEGRATIONS_CHECK_OPENCODE_SERVER, (_e, url) =>
    integrations.checkOpenCodeServer(z.string().parse(url))
  )
  handle(IPC_CHANNELS.INTEGRATIONS_OPEN_OPENCODE, (_e, projectPath) =>
    integrations.openOpenCode(z.string().nullable().optional().parse(projectPath))
  )
  handle(IPC_CHANNELS.INTEGRATIONS_OPEN_ANTIGRAVITY, (_e, projectPath) =>
    integrations.openAntigravity(z.string().nullable().optional().parse(projectPath))
  )
  handle(IPC_CHANNELS.INTEGRATIONS_OPEN_TERMINAL, (_e, projectPath) =>
    integrations.openTerminal(z.string().nullable().optional().parse(projectPath))
  )
  handle(IPC_CHANNELS.INTEGRATIONS_GIT_STATUS, (_e, repoPath) =>
    integrations.getGitStatus(z.string().min(1).parse(repoPath))
  )

  // GitHub Integration
  handle(IPC_CHANNELS.GITHUB_GET_STATUS, () => github.getStatus())
  handle(IPC_CHANNELS.GITHUB_SAVE_TOKEN, async (_e, raw) => {
    const parsed = githubSaveTokenSchema.parse(raw)
    repo.saveGitHubToken(parsed.token)
    return github.getStatus()
  })
  handle(IPC_CHANNELS.GITHUB_DELETE_TOKEN, async () => {
    repo.deleteGitHubToken()
    return github.getStatus()
  })
  handle(IPC_CHANNELS.GITHUB_LIST_REPOS, () => github.listRepos())
  handle(IPC_CHANNELS.GITHUB_LIST_ISSUES_PRS, (_e, login) =>
    github.listIssuesAndPrs(githubLoginSchema.parse(login))
  )
  handle(IPC_CHANNELS.GITHUB_CLONE_REPO, (_e, raw) => {
    const parsed = githubCloneRepoSchema.parse(raw)
    return github.cloneRepo(parsed.cloneUrl, parsed.destinationDir)
  })
}
