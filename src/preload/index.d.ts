import type {
  ActivityLog,
  AIProviderId,
  AIProviderRecord,
  AppSettings,
  BroadcastResultItem,
  BrowserViewStatus,
  CapturedResponseItem,
  DashboardSummary,
  GitHubIssueOrPr,
  GitHubRepo,
  GitHubStatus,
  GitRepoStatus,
  IntegrationInfo,
  IpcResult,
  WorkspaceBoundsPayload
} from '@shared/types'

export interface SimbiosisWindowApi {
  app: {
    getInfo: () => Promise<
      IpcResult<{
        name: string
        version: string
        platform: string
        electronVersion: string
        nodeVersion: string
        userDataPath: string
        databasePath: string | null
      }>
    >
    backupDatabase: () => Promise<IpcResult<{ backupPath: string }>>
  }
  settings: {
    get: () => Promise<IpcResult<AppSettings>>
    update: (patch: Partial<AppSettings>) => Promise<IpcResult<AppSettings>>
  }
  clipboard: {
    writeText: (text: string) => Promise<IpcResult<boolean>>
  }
  dialog: {
    selectDirectory: () => Promise<IpcResult<string | null>>
  }
  shell: {
    openExternal: (url: string) => Promise<IpcResult<boolean>>
  }
  dashboard: {
    getSummary: () => Promise<IpcResult<DashboardSummary>>
  }
  activity: {
    list: (limit?: number) => Promise<IpcResult<ActivityLog[]>>
  }
  providers: {
    list: () => Promise<IpcResult<AIProviderRecord[]>>
    update: (input: {
      id: AIProviderId
      enabled?: boolean
      preferExternal?: boolean
    }) => Promise<IpcResult<AIProviderRecord | null>>
  }
  browser: {
    syncLayout: (payload: WorkspaceBoundsPayload) => Promise<IpcResult<boolean>>
    hideAll: () => Promise<IpcResult<boolean>>
    reload: (id: AIProviderId) => Promise<IpcResult<boolean>>
    goBack: (id: AIProviderId) => Promise<IpcResult<boolean>>
    goForward: (id: AIProviderId) => Promise<IpcResult<boolean>>
    setZoom: (providerId: AIProviderId, zoomFactor: number) => Promise<IpcResult<number>>
    broadcastPrompt: (input: {
      providerIds: AIProviderId[]
      prompt: string
      pressEnter?: boolean
    }) => Promise<IpcResult<BroadcastResultItem[]>>
    captureResponses: (providerIds: AIProviderId[]) => Promise<IpcResult<CapturedResponseItem[]>>
    closeView: (id: AIProviderId) => Promise<IpcResult<boolean>>
    openExternal: (id: AIProviderId) => Promise<IpcResult<boolean>>
    clearSession: (id: AIProviderId) => Promise<IpcResult<boolean>>
    getStatuses: () => Promise<IpcResult<BrowserViewStatus[]>>
    onStatusChange: (cb: (status: BrowserViewStatus) => void) => () => void
  }
  integrations: {
    detectAll: () => Promise<IpcResult<IntegrationInfo[]>>
    checkOpenCodeServer: (url: string) => Promise<IpcResult<{ reachable: boolean; details: string }>>
    openOpenCode: (projectPath?: string | null) => Promise<IpcResult<{ ok: boolean; message: string }>>
    openAntigravity: (
      projectPath?: string | null
    ) => Promise<IpcResult<{ ok: boolean; message: string }>>
    openTerminal: (projectPath?: string | null) => Promise<IpcResult<{ ok: boolean; message: string }>>
    getGitStatus: (repoPath: string) => Promise<IpcResult<GitRepoStatus>>
  }
  github: {
    getStatus: () => Promise<IpcResult<GitHubStatus>>
    saveToken: (token: string) => Promise<IpcResult<GitHubStatus>>
    deleteToken: () => Promise<IpcResult<GitHubStatus>>
    listRepos: () => Promise<IpcResult<GitHubRepo[]>>
    listIssuesPrs: (login: string) => Promise<IpcResult<GitHubIssueOrPr[]>>
    cloneRepo: (input: {
      cloneUrl: string
      destinationDir: string
    }) => Promise<IpcResult<{ ok: boolean; targetPath: string; message: string }>>
  }
}

declare global {
  interface Window {
    simbiosis: SimbiosisWindowApi
  }
}
