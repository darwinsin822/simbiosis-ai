import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '@shared/constants/ipc'
import type {
  AIProviderId,
  BrowserViewStatus,
  IpcResult,
  WorkspaceBoundsPayload
} from '@shared/types'

function invoke<T>(channel: string, ...args: unknown[]): Promise<IpcResult<T>> {
  return ipcRenderer.invoke(channel, ...args)
}

const simbiosisApi = {
  app: {
    getInfo: () => invoke(IPC_CHANNELS.APP_GET_INFO),
    backupDatabase: () => invoke<{ backupPath: string }>(IPC_CHANNELS.APP_BACKUP_DB)
  },
  settings: {
    get: () => invoke(IPC_CHANNELS.SETTINGS_GET),
    update: (patch: Record<string, unknown>) => invoke(IPC_CHANNELS.SETTINGS_UPDATE, patch)
  },
  clipboard: {
    writeText: (text: string) => invoke<boolean>(IPC_CHANNELS.CLIPBOARD_WRITE, text)
  },
  dialog: {
    selectDirectory: () => invoke<string | null>(IPC_CHANNELS.DIALOG_SELECT_DIRECTORY),
    selectFiles: () => invoke<string[]>(IPC_CHANNELS.DIALOG_SELECT_FILES)
  },
  shell: {
    openExternal: (url: string) => invoke<boolean>(IPC_CHANNELS.SHELL_OPEN_EXTERNAL, url),
    openPath: (target: string) => invoke<boolean>(IPC_CHANNELS.SHELL_OPEN_PATH, target)
  },
  dashboard: {
    getSummary: () => invoke(IPC_CHANNELS.DASHBOARD_GET_SUMMARY)
  },
  activity: {
    list: (limit?: number) => invoke(IPC_CHANNELS.ACTIVITY_LIST, limit)
  },
  projects: {
    list: (includeArchived = true) => invoke(IPC_CHANNELS.PROJECTS_LIST, includeArchived),
    get: (id: string) => invoke(IPC_CHANNELS.PROJECTS_GET, id),
    create: (input: unknown) => invoke(IPC_CHANNELS.PROJECTS_CREATE, input),
    update: (input: unknown) => invoke(IPC_CHANNELS.PROJECTS_UPDATE, input),
    delete: (id: string) => invoke<boolean>(IPC_CHANNELS.PROJECTS_DELETE, id),
    archive: (id: string) => invoke(IPC_CHANNELS.PROJECTS_ARCHIVE, id),
    duplicate: (id: string) => invoke(IPC_CHANNELS.PROJECTS_DUPLICATE, id)
  },
  notes: {
    list: (projectId: string) => invoke(IPC_CHANNELS.NOTES_LIST, projectId),
    create: (input: unknown) => invoke(IPC_CHANNELS.NOTES_CREATE, input),
    update: (input: unknown) => invoke(IPC_CHANNELS.NOTES_UPDATE, input),
    delete: (id: string) => invoke<boolean>(IPC_CHANNELS.NOTES_DELETE, id)
  },
  decisions: {
    list: (projectId: string) => invoke(IPC_CHANNELS.DECISIONS_LIST, projectId),
    create: (input: unknown) => invoke(IPC_CHANNELS.DECISIONS_CREATE, input),
    delete: (id: string) => invoke<boolean>(IPC_CHANNELS.DECISIONS_DELETE, id)
  },
  tasks: {
    list: (projectId?: string | null) => invoke(IPC_CHANNELS.TASKS_LIST, projectId),
    create: (input: unknown) => invoke(IPC_CHANNELS.TASKS_CREATE, input),
    update: (input: unknown) => invoke(IPC_CHANNELS.TASKS_UPDATE, input),
    delete: (id: string) => invoke<boolean>(IPC_CHANNELS.TASKS_DELETE, id)
  },
  documents: {
    list: (projectId?: string | null) => invoke(IPC_CHANNELS.DOCUMENTS_LIST, projectId),
    importFiles: (input: { filePaths: string[]; projectId?: string | null; category?: string }) =>
      invoke(IPC_CHANNELS.DOCUMENTS_IMPORT, input),
    readContent: (id: string) => invoke<string>(IPC_CHANNELS.DOCUMENTS_READ_CONTENT, id),
    update: (input: unknown) => invoke(IPC_CHANNELS.DOCUMENTS_UPDATE, input),
    delete: (id: string) => invoke<boolean>(IPC_CHANNELS.DOCUMENTS_DELETE, id)
  },
  prompts: {
    list: (projectId?: string | null) => invoke(IPC_CHANNELS.PROMPTS_LIST, projectId),
    create: (input: unknown) => invoke(IPC_CHANNELS.PROMPTS_CREATE, input),
    update: (input: unknown) => invoke(IPC_CHANNELS.PROMPTS_UPDATE, input),
    duplicate: (id: string) => invoke(IPC_CHANNELS.PROMPTS_DUPLICATE, id),
    delete: (id: string) => invoke<boolean>(IPC_CHANNELS.PROMPTS_DELETE, id)
  },
  providers: {
    list: () => invoke(IPC_CHANNELS.PROVIDERS_LIST),
    update: (input: unknown) => invoke(IPC_CHANNELS.PROVIDERS_UPDATE, input)
  },
  browser: {
    syncLayout: (payload: WorkspaceBoundsPayload) =>
      invoke<boolean>(IPC_CHANNELS.BROWSER_SYNC_LAYOUT, payload),
    hideAll: () => invoke<boolean>(IPC_CHANNELS.BROWSER_HIDE_ALL),
    reload: (id: AIProviderId) => invoke<boolean>(IPC_CHANNELS.BROWSER_RELOAD, id),
    goBack: (id: AIProviderId) => invoke<boolean>(IPC_CHANNELS.BROWSER_GO_BACK, id),
    goForward: (id: AIProviderId) => invoke<boolean>(IPC_CHANNELS.BROWSER_GO_FORWARD, id),
    closeView: (id: AIProviderId) => invoke<boolean>(IPC_CHANNELS.BROWSER_CLOSE_VIEW, id),
    openExternal: (id: AIProviderId) => invoke<boolean>(IPC_CHANNELS.BROWSER_OPEN_EXTERNAL, id),
    clearSession: (id: AIProviderId) => invoke<boolean>(IPC_CHANNELS.BROWSER_CLEAR_SESSION, id),
    getStatuses: () => invoke<BrowserViewStatus[]>(IPC_CHANNELS.BROWSER_GET_STATUSES),
    onStatusChange: (cb: (status: BrowserViewStatus) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, status: BrowserViewStatus) => cb(status)
      ipcRenderer.on(IPC_CHANNELS.BROWSER_STATUS_EVENT, listener)
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.BROWSER_STATUS_EVENT, listener)
      }
    }
  },
  integrations: {
    detectAll: () => invoke(IPC_CHANNELS.INTEGRATIONS_DETECT_ALL),
    checkOpenCodeServer: (url: string) =>
      invoke<{ reachable: boolean; details: string }>(
        IPC_CHANNELS.INTEGRATIONS_CHECK_OPENCODE_SERVER,
        url
      ),
    openOpenCode: (projectPath?: string | null) =>
      invoke<{ ok: boolean; message: string }>(IPC_CHANNELS.INTEGRATIONS_OPEN_OPENCODE, projectPath),
    openAntigravity: (projectPath?: string | null) =>
      invoke<{ ok: boolean; message: string }>(
        IPC_CHANNELS.INTEGRATIONS_OPEN_ANTIGRAVITY,
        projectPath
      ),
    openTerminal: (projectPath?: string | null) =>
      invoke<{ ok: boolean; message: string }>(IPC_CHANNELS.INTEGRATIONS_OPEN_TERMINAL, projectPath),
    getGitStatus: (repoPath: string) =>
      invoke(IPC_CHANNELS.INTEGRATIONS_GIT_STATUS, repoPath)
  },
  api: {
    listConfigs: () => invoke(IPC_CHANNELS.API_CONFIG_LIST),
    saveConfig: (input: unknown) => invoke(IPC_CHANNELS.API_CONFIG_SAVE, input),
    deleteKey: (providerId: AIProviderId) =>
      invoke(IPC_CHANNELS.API_CONFIG_DELETE_KEY, providerId),
    testConnection: (providerId: AIProviderId) =>
      invoke(IPC_CHANNELS.API_TEST_CONNECTION, providerId),
    listConversations: () => invoke(IPC_CHANNELS.API_CONVERSATIONS_LIST),
    createConversation: (input: { title: string; projectId?: string | null }) =>
      invoke(IPC_CHANNELS.API_CONVERSATIONS_CREATE, input),
    deleteConversation: (id: string) => invoke<boolean>(IPC_CHANNELS.API_CONVERSATIONS_DELETE, id),
    listMessages: (conversationId: string) =>
      invoke(IPC_CHANNELS.API_MESSAGES_LIST, conversationId),
    sendChat: (input: {
      conversationId: string
      providerIds: AIProviderId[]
      prompt: string
      systemOverride?: string
    }) => invoke(IPC_CHANNELS.API_CHAT_SEND, input)
  },
  funnel: {
    listItems: () => invoke(IPC_CHANNELS.FUNNEL_LIST_ITEMS),
    addItem: (input: unknown) => invoke(IPC_CHANNELS.FUNNEL_ADD_ITEM, input),
    captureFromProvider: (input: { providerId: AIProviderId; projectId?: string | null }) =>
      invoke(IPC_CHANNELS.FUNNEL_CAPTURE_FROM_PROVIDER, input),
    captureClipboard: (projectId?: string | null) =>
      invoke(IPC_CHANNELS.FUNNEL_CAPTURE_CLIPBOARD, projectId),
    updateItem: (input: unknown) => invoke(IPC_CHANNELS.FUNNEL_UPDATE_ITEM, input),
    deleteItem: (id: string) => invoke<boolean>(IPC_CHANNELS.FUNNEL_DELETE_ITEM, id),
    clearItems: () => invoke<number>(IPC_CHANNELS.FUNNEL_CLEAR_ITEMS),
    listRuns: () => invoke(IPC_CHANNELS.FUNNEL_LIST_RUNS),
    runHarness: (input: unknown) => invoke(IPC_CHANNELS.FUNNEL_RUN_HARNESS, input),
    deleteRun: (id: string) => invoke<boolean>(IPC_CHANNELS.FUNNEL_DELETE_RUN, id),
    buildPackage: (input: unknown) => invoke<string>(IPC_CHANNELS.FUNNEL_BUILD_PACKAGE, input)
  },
  dsh: {
    getStatus: () => invoke(IPC_CHANNELS.DSH_GET_STATUS),
    start: (mode: 'source' | 'npx' = 'npx') => invoke(IPC_CHANNELS.DSH_START, mode),
    stop: () => invoke<boolean>(IPC_CHANNELS.DSH_STOP),
    openWeb: () => invoke<boolean>(IPC_CHANNELS.DSH_OPEN_WEB)
  }
}

contextBridge.exposeInMainWorld('simbiosis', simbiosisApi)

export type SimbiosisApi = typeof simbiosisApi
