import { app, clipboard, dialog, ipcMain, shell } from 'electron'
import { join } from 'path'
import { z } from 'zod'
import { IPC_CHANNELS } from '@shared/constants/ipc'
import {
  aiProviderIdSchema,
  apiChatSendSchema,
  createApiConversationSchema,
  createDecisionSchema,
  createNoteSchema,
  createProjectSchema,
  createPromptSchema,
  createTaskSchema,
  funnelAddItemSchema,
  funnelRunHarnessSchema,
  funnelUpdateItemSchema,
  isValidSafeExternalUrl,
  saveApiConfigSchema,
  updateDocumentSchema,
  updateNoteSchema,
  updateProjectSchema,
  updatePromptSchema,
  updateProviderSchema,
  updateSettingsSchema,
  updateTaskSchema,
  workspaceBoundsPayloadSchema
} from '@shared/schemas'
import type { IpcResult } from '@shared/types'
import { backupDatabase, getDatabasePath } from '../database/db'
import type { SimbiosisRepository } from '../database/repository'
import type { BrowserManager } from '../browser/browserManager'
import type { DeepSeekHarnessManager } from '../integrations/deepseekHarnessManager'
import type { IntegrationManager } from '../integrations/integrationManager'
import { inspectFileForImport, readTextDocumentSafely } from '../services/documentService'
import {
  buildHistoryForProvider,
  callAiProviderApi,
  testAiProviderConnection
} from '../services/aiApiService'
import { buildHarnessPayload } from '../services/funnelHarness'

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
  dshManager: DeepSeekHarnessManager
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
      repo.logActivity('database', null, 'backup', `Respaldo SQLite creado`)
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
        title: 'Seleccionar carpeta del proyecto',
        properties: ['openDirectory', 'createDirectory']
      })
      if (res.canceled || res.filePaths.length === 0) return null
      return res.filePaths[0]
    })
  )

  ipcMain.handle(IPC_CHANNELS.DIALOG_SELECT_FILES, () =>
    wrap(async () => {
      const res = await dialog.showOpenDialog({
        title: 'Seleccionar documentos para la biblioteca',
        properties: ['openFile', 'multiSelections']
      })
      if (res.canceled) return []
      return res.filePaths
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

  ipcMain.handle(IPC_CHANNELS.SHELL_OPEN_PATH, (_e, raw) =>
    wrap(async () => {
      const target = z.string().min(1).parse(raw)
      const err = await shell.openPath(target)
      if (err) throw new Error(err)
      return true
    })
  )

  // Dashboard & Activity
  ipcMain.handle(IPC_CHANNELS.DASHBOARD_GET_SUMMARY, () => wrap(() => repo.getDashboardSummary()))
  ipcMain.handle(IPC_CHANNELS.ACTIVITY_LIST, (_e, limit) =>
    wrap(() => repo.listActivity(z.number().int().min(1).max(200).optional().parse(limit) ?? 30))
  )

  // Projects
  ipcMain.handle(IPC_CHANNELS.PROJECTS_LIST, (_e, includeArchived) =>
    wrap(() => repo.listProjects(z.boolean().optional().parse(includeArchived) ?? true))
  )
  ipcMain.handle(IPC_CHANNELS.PROJECTS_GET, (_e, id) =>
    wrap(() => repo.getProject(z.string().min(1).parse(id)))
  )
  ipcMain.handle(IPC_CHANNELS.PROJECTS_CREATE, (_e, raw) =>
    wrap(() => repo.createProject(createProjectSchema.parse(raw)))
  )
  ipcMain.handle(IPC_CHANNELS.PROJECTS_UPDATE, (_e, raw) =>
    wrap(() => repo.updateProject(updateProjectSchema.parse(raw)))
  )
  ipcMain.handle(IPC_CHANNELS.PROJECTS_DELETE, (_e, id) =>
    wrap(() => repo.deleteProject(z.string().min(1).parse(id)))
  )
  ipcMain.handle(IPC_CHANNELS.PROJECTS_ARCHIVE, (_e, id) =>
    wrap(() => repo.archiveProject(z.string().min(1).parse(id)))
  )
  ipcMain.handle(IPC_CHANNELS.PROJECTS_DUPLICATE, (_e, id) =>
    wrap(() => repo.duplicateProject(z.string().min(1).parse(id)))
  )

  // Notes & Decisions
  ipcMain.handle(IPC_CHANNELS.NOTES_LIST, (_e, projectId) =>
    wrap(() => repo.listNotes(z.string().min(1).parse(projectId)))
  )
  ipcMain.handle(IPC_CHANNELS.NOTES_CREATE, (_e, raw) =>
    wrap(() => repo.createNote(createNoteSchema.parse(raw)))
  )
  ipcMain.handle(IPC_CHANNELS.NOTES_UPDATE, (_e, raw) =>
    wrap(() => repo.updateNote(updateNoteSchema.parse(raw)))
  )
  ipcMain.handle(IPC_CHANNELS.NOTES_DELETE, (_e, id) =>
    wrap(() => repo.deleteNote(z.string().min(1).parse(id)))
  )
  ipcMain.handle(IPC_CHANNELS.DECISIONS_LIST, (_e, projectId) =>
    wrap(() => repo.listDecisions(z.string().min(1).parse(projectId)))
  )
  ipcMain.handle(IPC_CHANNELS.DECISIONS_CREATE, (_e, raw) =>
    wrap(() => repo.createDecision(createDecisionSchema.parse(raw)))
  )
  ipcMain.handle(IPC_CHANNELS.DECISIONS_DELETE, (_e, id) =>
    wrap(() => repo.deleteDecision(z.string().min(1).parse(id)))
  )

  // Tasks
  ipcMain.handle(IPC_CHANNELS.TASKS_LIST, (_e, projectId) =>
    wrap(() => repo.listTasks(z.string().nullable().optional().parse(projectId)))
  )
  ipcMain.handle(IPC_CHANNELS.TASKS_CREATE, (_e, raw) =>
    wrap(() => repo.createTask(createTaskSchema.parse(raw)))
  )
  ipcMain.handle(IPC_CHANNELS.TASKS_UPDATE, (_e, raw) =>
    wrap(() => repo.updateTask(updateTaskSchema.parse(raw)))
  )
  ipcMain.handle(IPC_CHANNELS.TASKS_DELETE, (_e, id) =>
    wrap(() => repo.deleteTask(z.string().min(1).parse(id)))
  )

  // Documents
  ipcMain.handle(IPC_CHANNELS.DOCUMENTS_LIST, (_e, projectId) =>
    wrap(() => repo.listDocuments(z.string().nullable().optional().parse(projectId)))
  )
  ipcMain.handle(IPC_CHANNELS.DOCUMENTS_IMPORT, (_e, raw) =>
    wrap(() => {
      const schema = z.object({
        filePaths: z.array(z.string().min(1)).min(1).max(50),
        projectId: z.string().min(1).nullable().optional(),
        category: z.string().max(80).optional()
      })
      const parsed = schema.parse(raw)
      const created = []
      const errors: string[] = []
      for (const fp of parsed.filePaths) {
        try {
          const meta = inspectFileForImport(fp)
          created.push(
            repo.createDocument({
              ...meta,
              projectId: parsed.projectId ?? null,
              category: parsed.category ?? 'General'
            })
          )
        } catch (err) {
          errors.push(err instanceof Error ? err.message : String(err))
        }
      }
      return { created, errors }
    })
  )
  ipcMain.handle(IPC_CHANNELS.DOCUMENTS_READ_CONTENT, (_e, id) =>
    wrap(() => {
      const doc = repo.getDocument(z.string().min(1).parse(id))
      if (!doc) throw new Error('Documento no encontrado.')
      return readTextDocumentSafely(doc.filePath, doc.isReadableText)
    })
  )
  ipcMain.handle(IPC_CHANNELS.DOCUMENTS_UPDATE, (_e, raw) =>
    wrap(() => repo.updateDocument(updateDocumentSchema.parse(raw)))
  )
  ipcMain.handle(IPC_CHANNELS.DOCUMENTS_DELETE, (_e, id) =>
    wrap(() => repo.deleteDocument(z.string().min(1).parse(id)))
  )

  // Prompt Templates
  ipcMain.handle(IPC_CHANNELS.PROMPTS_LIST, (_e, projectId) =>
    wrap(() => repo.listPrompts(z.string().nullable().optional().parse(projectId)))
  )
  ipcMain.handle(IPC_CHANNELS.PROMPTS_CREATE, (_e, raw) =>
    wrap(() => repo.createPrompt(createPromptSchema.parse(raw)))
  )
  ipcMain.handle(IPC_CHANNELS.PROMPTS_UPDATE, (_e, raw) =>
    wrap(() => repo.updatePrompt(updatePromptSchema.parse(raw)))
  )
  ipcMain.handle(IPC_CHANNELS.PROMPTS_DUPLICATE, (_e, id) =>
    wrap(() => repo.duplicatePrompt(z.string().min(1).parse(id)))
  )
  ipcMain.handle(IPC_CHANNELS.PROMPTS_DELETE, (_e, id) =>
    wrap(() => repo.deletePrompt(z.string().min(1).parse(id)))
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

  // Integrations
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

  // AI Provider APIs
  ipcMain.handle(IPC_CHANNELS.API_CONFIG_LIST, () => wrap(() => repo.listApiConfigs()))
  ipcMain.handle(IPC_CHANNELS.API_CONFIG_SAVE, (_e, raw) =>
    wrap(() => repo.saveApiConfig(saveApiConfigSchema.parse(raw)))
  )
  ipcMain.handle(IPC_CHANNELS.API_CONFIG_DELETE_KEY, (_e, providerId) =>
    wrap(() => repo.deleteApiKey(aiProviderIdSchema.parse(providerId)))
  )
  ipcMain.handle(IPC_CHANNELS.API_TEST_CONNECTION, (_e, providerId) =>
    wrap(async () => {
      const id = aiProviderIdSchema.parse(providerId)
      const { config, apiKey } = repo.getApiConfigWithSecret(id)
      return testAiProviderConnection({
        providerId: id,
        apiKey,
        baseUrl: config.baseUrl,
        model: config.model,
        systemPrompt: config.systemPrompt
      })
    })
  )
  ipcMain.handle(IPC_CHANNELS.API_CONVERSATIONS_LIST, () =>
    wrap(() => repo.listApiConversations())
  )
  ipcMain.handle(IPC_CHANNELS.API_CONVERSATIONS_CREATE, (_e, raw) =>
    wrap(() => repo.createApiConversation(createApiConversationSchema.parse(raw)))
  )
  ipcMain.handle(IPC_CHANNELS.API_CONVERSATIONS_DELETE, (_e, id) =>
    wrap(() => repo.deleteApiConversation(z.string().min(1).parse(id)))
  )
  ipcMain.handle(IPC_CHANNELS.API_MESSAGES_LIST, (_e, convId) =>
    wrap(() => repo.listApiMessages(z.string().min(1).parse(convId)))
  )
  ipcMain.handle(IPC_CHANNELS.API_CHAT_SEND, (_e, raw) =>
    wrap(async () => {
      const parsed = apiChatSendSchema.parse(raw)
      const priorMessages = repo.listApiMessages(parsed.conversationId)
      const userMessage = repo.addApiMessage({
        conversationId: parsed.conversationId,
        role: 'user',
        content: parsed.prompt
      })

      const replies = await Promise.all(
        parsed.providerIds.map(async (providerId) => {
          const { config, apiKey } = repo.getApiConfigWithSecret(providerId)
          const history = [
            ...buildHistoryForProvider(priorMessages, providerId),
            { role: 'user' as const, content: parsed.prompt }
          ]
          try {
            const output = await callAiProviderApi({
              providerId,
              apiKey,
              baseUrl: config.baseUrl,
              model: config.model,
              systemPrompt: parsed.systemOverride?.trim() || config.systemPrompt,
              temperature: config.temperature,
              messages: history
            })
            return repo.addApiMessage({
              conversationId: parsed.conversationId,
              providerId,
              role: 'assistant',
              content: output.content,
              model: output.model,
              latencyMs: output.latencyMs,
              promptTokens: output.promptTokens,
              completionTokens: output.completionTokens
            })
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Error al consultar la API.'
            return repo.addApiMessage({
              conversationId: parsed.conversationId,
              providerId,
              role: 'assistant',
              content: msg,
              model: config.model,
              error: msg
            })
          }
        })
      )

      return { userMessage, replies }
    })
  )

  // Result Funnel → DeepSeek Harness
  ipcMain.handle(IPC_CHANNELS.FUNNEL_LIST_ITEMS, () => wrap(() => repo.listFunnelItems()))

  ipcMain.handle(IPC_CHANNELS.FUNNEL_ADD_ITEM, (_e, raw) =>
    wrap(() => repo.addFunnelItem(funnelAddItemSchema.parse(raw)))
  )

  ipcMain.handle(IPC_CHANNELS.FUNNEL_CAPTURE_FROM_PROVIDER, (_e, raw) =>
    wrap(async () => {
      const schema = z.object({
        providerId: aiProviderIdSchema,
        projectId: z.string().min(1).nullable().optional()
      })
      const parsed = schema.parse(raw)
      const clipText = clipboard.readText()
      const captured = await browserManager.captureSelectionOrClipboard(parsed.providerId, clipText)
      if (!captured.content) {
        throw new Error(
          'Selecciona el texto en la web o cópialo al portapapeles antes de enviarlo al Embudo.'
        )
      }
      const res = repo.addFunnelItem({
        projectId: parsed.projectId ?? null,
        source: parsed.providerId,
        sourceUrl: captured.sourceUrl,
        content: captured.content
      })
      return { ...res, usedSelection: captured.usedSelection }
    })
  )

  ipcMain.handle(IPC_CHANNELS.FUNNEL_CAPTURE_CLIPBOARD, (_e, projectId) =>
    wrap(() => {
      const text = clipboard.readText().trim()
      if (!text) {
        throw new Error('El portapapeles está vacío.')
      }
      return repo.addFunnelItem({
        projectId: z.string().min(1).nullable().optional().parse(projectId) ?? null,
        source: 'clipboard',
        content: text
      })
    })
  )

  ipcMain.handle(IPC_CHANNELS.FUNNEL_UPDATE_ITEM, (_e, raw) =>
    wrap(() => repo.updateFunnelItem(funnelUpdateItemSchema.parse(raw)))
  )

  ipcMain.handle(IPC_CHANNELS.FUNNEL_DELETE_ITEM, (_e, id) =>
    wrap(() => repo.deleteFunnelItem(z.string().min(1).parse(id)))
  )

  ipcMain.handle(IPC_CHANNELS.FUNNEL_CLEAR_ITEMS, () => wrap(() => repo.clearFunnelItems()))

  ipcMain.handle(IPC_CHANNELS.FUNNEL_LIST_RUNS, () => wrap(() => repo.listFunnelRuns()))

  ipcMain.handle(IPC_CHANNELS.FUNNEL_RUN_HARNESS, (_e, raw) =>
    wrap(async () => {
      const parsed = funnelRunHarnessSchema.parse(raw)
      const items = repo.getFunnelItemsByIds(parsed.itemIds)
      if (items.length === 0) {
        throw new Error('No se encontraron las fuentes seleccionadas en el embudo.')
      }

      const { config, apiKey } = repo.getApiConfigWithSecret('deepseek')
      const targetModel = parsed.model || config.model || 'deepseek-chat'
      const payload = buildHarnessPayload({
        items,
        mode: parsed.mode,
        instruction: parsed.instruction,
        customSystemPrompt: parsed.customSystemPrompt
      })

      try {
        const output = await callAiProviderApi({
          providerId: 'deepseek',
          apiKey,
          baseUrl: config.baseUrl,
          model: targetModel,
          systemPrompt: payload.systemPrompt,
          temperature: parsed.temperature,
          messages: [{ role: 'user', content: payload.userPrompt }]
        })
        return repo.createFunnelRun({
          projectId: parsed.projectId ?? null,
          mode: parsed.mode,
          model: output.model,
          itemIds: items.map((i) => i.id),
          instruction: parsed.instruction,
          output: output.content,
          latencyMs: output.latencyMs,
          promptTokens: output.promptTokens,
          completionTokens: output.completionTokens
        })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error al ejecutar el Arnés DeepSeek.'
        return repo.createFunnelRun({
          projectId: parsed.projectId ?? null,
          mode: parsed.mode,
          model: targetModel,
          itemIds: items.map((i) => i.id),
          instruction: parsed.instruction,
          output: '',
          error: msg
        })
      }
    })
  )

  ipcMain.handle(IPC_CHANNELS.FUNNEL_DELETE_RUN, (_e, id) =>
    wrap(() => repo.deleteFunnelRun(z.string().min(1).parse(id)))
  )

  ipcMain.handle(IPC_CHANNELS.FUNNEL_BUILD_PACKAGE, (_e, raw) =>
    wrap(() => {
      const parsed = funnelRunHarnessSchema.parse(raw)
      const items = repo.getFunnelItemsByIds(parsed.itemIds)
      if (items.length === 0) {
        throw new Error('Selecciona al menos una fuente del embudo.')
      }
      const payload = buildHarnessPayload({
        items,
        mode: parsed.mode,
        instruction: parsed.instruction,
        customSystemPrompt: parsed.customSystemPrompt
      })
      return `${payload.systemPrompt}\n\n---\n\n${payload.userPrompt}`
    })
  )

  // Cloned official deepseek-ai/deepseek-harness (dsh)
  ipcMain.handle(IPC_CHANNELS.DSH_GET_STATUS, () => wrap(() => dshManager.getStatus()))
  ipcMain.handle(IPC_CHANNELS.DSH_START, (_e, mode) =>
    wrap(() => dshManager.start(z.enum(['source', 'npx']).optional().parse(mode) ?? 'npx'))
  )
  ipcMain.handle(IPC_CHANNELS.DSH_STOP, () =>
    wrap(() => {
      dshManager.stop()
      return true
    })
  )
  ipcMain.handle(IPC_CHANNELS.DSH_OPEN_WEB, () =>
    wrap(async () => {
      await browserManager.openUrlExternal('http://127.0.0.1:3080')
      return true
    })
  )
}
