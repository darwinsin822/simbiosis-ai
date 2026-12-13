import type {
  ActivityLog,
  AIProviderId,
  AIProviderRecord,
  ApiChatSendResult,
  ApiConversation,
  ApiMessage,
  ApiProviderConfig,
  ApiTestResult,
  AppSettings,
  BrowserViewStatus,
  DashboardSummary,
  Decision,
  DocumentRecord,
  DshStatus,
  FunnelAddResult,
  FunnelItem,
  FunnelItemStatus,
  FunnelRun,
  FunnelSource,
  GitRepoStatus,
  HarnessModeId,
  IntegrationInfo,
  IpcResult,
  Note,
  Project,
  ProjectStatus,
  PromptCategory,
  PromptTemplate,
  Task,
  TaskPriority,
  TaskStatus,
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
    selectFiles: () => Promise<IpcResult<string[]>>
  }
  shell: {
    openExternal: (url: string) => Promise<IpcResult<boolean>>
    openPath: (target: string) => Promise<IpcResult<boolean>>
  }
  dashboard: {
    getSummary: () => Promise<IpcResult<DashboardSummary>>
  }
  activity: {
    list: (limit?: number) => Promise<IpcResult<ActivityLog[]>>
  }
  projects: {
    list: (includeArchived?: boolean) => Promise<IpcResult<Project[]>>
    get: (id: string) => Promise<IpcResult<Project | null>>
    create: (input: {
      name: string
      description?: string
      objectives?: string
      status?: ProjectStatus
      rootPath?: string | null
    }) => Promise<IpcResult<Project>>
    update: (input: {
      id: string
      name?: string
      description?: string
      objectives?: string
      status?: ProjectStatus
      rootPath?: string | null
    }) => Promise<IpcResult<Project | null>>
    delete: (id: string) => Promise<IpcResult<boolean>>
    archive: (id: string) => Promise<IpcResult<Project | null>>
    duplicate: (id: string) => Promise<IpcResult<Project | null>>
  }
  notes: {
    list: (projectId: string) => Promise<IpcResult<Note[]>>
    create: (input: { projectId: string; title: string; content?: string }) => Promise<IpcResult<Note>>
    update: (input: { id: string; title?: string; content?: string }) => Promise<IpcResult<Note | null>>
    delete: (id: string) => Promise<IpcResult<boolean>>
  }
  decisions: {
    list: (projectId: string) => Promise<IpcResult<Decision[]>>
    create: (input: {
      projectId: string
      title: string
      rationale?: string
      outcome?: string
    }) => Promise<IpcResult<Decision>>
    delete: (id: string) => Promise<IpcResult<boolean>>
  }
  tasks: {
    list: (projectId?: string | null) => Promise<IpcResult<Task[]>>
    create: (input: {
      projectId?: string | null
      title: string
      description?: string
      priority?: TaskPriority
      status?: TaskStatus
      assignedProvider?: AIProviderId | null
      dueDate?: string | null
      notes?: string
    }) => Promise<IpcResult<Task>>
    update: (input: {
      id: string
      projectId?: string | null
      title?: string
      description?: string
      priority?: TaskPriority
      status?: TaskStatus
      assignedProvider?: AIProviderId | null
      dueDate?: string | null
      notes?: string
    }) => Promise<IpcResult<Task | null>>
    delete: (id: string) => Promise<IpcResult<boolean>>
  }
  documents: {
    list: (projectId?: string | null) => Promise<IpcResult<DocumentRecord[]>>
    importFiles: (input: {
      filePaths: string[]
      projectId?: string | null
      category?: string
    }) => Promise<IpcResult<{ created: DocumentRecord[]; errors: string[] }>>
    readContent: (id: string) => Promise<IpcResult<string>>
    update: (input: {
      id: string
      projectId?: string | null
      category?: string
      notes?: string
    }) => Promise<IpcResult<DocumentRecord | null>>
    delete: (id: string) => Promise<IpcResult<boolean>>
  }
  prompts: {
    list: (projectId?: string | null) => Promise<IpcResult<PromptTemplate[]>>
    create: (input: {
      projectId?: string | null
      title: string
      category: PromptCategory
      content: string
      lastResult?: string
    }) => Promise<IpcResult<PromptTemplate>>
    update: (input: {
      id: string
      projectId?: string | null
      title?: string
      category?: PromptCategory
      content?: string
      lastResult?: string
    }) => Promise<IpcResult<PromptTemplate | null>>
    duplicate: (id: string) => Promise<IpcResult<PromptTemplate | null>>
    delete: (id: string) => Promise<IpcResult<boolean>>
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
  api: {
    listConfigs: () => Promise<IpcResult<ApiProviderConfig[]>>
    saveConfig: (input: {
      providerId: AIProviderId
      apiKey?: string
      baseUrl: string
      model: string
      systemPrompt?: string
      temperature?: number
      enabled?: boolean
    }) => Promise<IpcResult<ApiProviderConfig>>
    deleteKey: (providerId: AIProviderId) => Promise<IpcResult<ApiProviderConfig>>
    testConnection: (providerId: AIProviderId) => Promise<IpcResult<ApiTestResult>>
    listConversations: () => Promise<IpcResult<ApiConversation[]>>
    createConversation: (input: {
      title: string
      projectId?: string | null
    }) => Promise<IpcResult<ApiConversation>>
    deleteConversation: (id: string) => Promise<IpcResult<boolean>>
    listMessages: (conversationId: string) => Promise<IpcResult<ApiMessage[]>>
    sendChat: (input: {
      conversationId: string
      providerIds: AIProviderId[]
      prompt: string
      systemOverride?: string
    }) => Promise<IpcResult<ApiChatSendResult>>
  }
  funnel: {
    listItems: () => Promise<IpcResult<FunnelItem[]>>
    addItem: (input: {
      projectId?: string | null
      source: FunnelSource
      sourceUrl?: string | null
      title?: string
      content: string
    }) => Promise<IpcResult<FunnelAddResult>>
    captureFromProvider: (input: {
      providerId: AIProviderId
      projectId?: string | null
    }) => Promise<IpcResult<FunnelAddResult & { usedSelection: boolean }>>
    captureClipboard: (projectId?: string | null) => Promise<IpcResult<FunnelAddResult>>
    updateItem: (input: {
      id: string
      title?: string
      status?: FunnelItemStatus
      selected?: boolean
      projectId?: string | null
    }) => Promise<IpcResult<FunnelItem | null>>
    deleteItem: (id: string) => Promise<IpcResult<boolean>>
    clearItems: () => Promise<IpcResult<number>>
    listRuns: () => Promise<IpcResult<FunnelRun[]>>
    runHarness: (input: {
      itemIds: string[]
      mode: HarnessModeId
      instruction?: string
      customSystemPrompt?: string
      model?: string
      temperature?: number
      projectId?: string | null
    }) => Promise<IpcResult<FunnelRun>>
    deleteRun: (id: string) => Promise<IpcResult<boolean>>
    buildPackage: (input: {
      itemIds: string[]
      mode: HarnessModeId
      instruction?: string
      customSystemPrompt?: string
      model?: string
      temperature?: number
      projectId?: string | null
    }) => Promise<IpcResult<string>>
  }
  dsh: {
    getStatus: () => Promise<IpcResult<DshStatus>>
    start: (mode?: 'source' | 'npx') => Promise<IpcResult<DshStatus>>
    stop: () => Promise<IpcResult<boolean>>
    openWeb: () => Promise<IpcResult<boolean>>
  }
}

declare global {
  interface Window {
    simbiosis: SimbiosisWindowApi
  }
}
