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
    selectDirectory: () => invoke<string | null>(IPC_CHANNELS.DIALOG_SELECT_DIRECTORY)
  },
  shell: {
    openExternal: (url: string) => invoke<boolean>(IPC_CHANNELS.SHELL_OPEN_EXTERNAL, url)
  },
  dashboard: {
    getSummary: () => invoke(IPC_CHANNELS.DASHBOARD_GET_SUMMARY)
  },
  activity: {
    list: (limit?: number) => invoke(IPC_CHANNELS.ACTIVITY_LIST, limit)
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
    setZoom: (providerId: AIProviderId, zoomFactor: number) =>
      invoke<number>(IPC_CHANNELS.BROWSER_SET_ZOOM, { providerId, zoomFactor }),
    broadcastPrompt: (input: {
      providerIds: AIProviderId[]
      prompt: string
      pressEnter?: boolean
    }) => invoke(IPC_CHANNELS.BROWSER_BROADCAST_PROMPT, input),
    captureResponses: (providerIds: AIProviderId[]) =>
      invoke(IPC_CHANNELS.BROWSER_CAPTURE_RESPONSES, { providerIds }),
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
  github: {
    getStatus: () => invoke(IPC_CHANNELS.GITHUB_GET_STATUS),
    saveToken: (token: string) => invoke(IPC_CHANNELS.GITHUB_SAVE_TOKEN, { token }),
    deleteToken: () => invoke(IPC_CHANNELS.GITHUB_DELETE_TOKEN),
    listRepos: () => invoke(IPC_CHANNELS.GITHUB_LIST_REPOS),
    listIssuesPrs: (login: string) => invoke(IPC_CHANNELS.GITHUB_LIST_ISSUES_PRS, login),
    cloneRepo: (input: { cloneUrl: string; destinationDir: string }) =>
      invoke(IPC_CHANNELS.GITHUB_CLONE_REPO, input)
  }
}

contextBridge.exposeInMainWorld('simbiosis', simbiosisApi)

export type SimbiosisApi = typeof simbiosisApi
