import type { ThemeId } from '../constants/themes'

export type { ThemeId }

export type AIProviderId = 'chatgpt' | 'claude' | 'gemini' | 'deepseek'

export type WorkspaceLayoutMode = 'single' | 'dual' | 'quad' | 'focus'

export type DualOrientation = 'horizontal' | 'vertical'

export type ProjectStatus = 'activo' | 'pausado' | 'archivado' | 'completado'

export type TaskStatus = 'pendiente' | 'en_progreso' | 'en_revision' | 'completada' | 'cancelada'

export type TaskPriority = 'baja' | 'media' | 'alta' | 'critica'

export type PromptCategory =
  | 'Programación'
  | 'Investigación'
  | 'Arquitectura de software'
  | 'Diseño'
  | 'Análisis'
  | 'Redacción'
  | 'Automatización'
  | 'Resolución de problemas'

export type DocumentKind = 'texto' | 'markdown' | 'pdf' | 'imagen' | 'codigo' | 'nota' | 'otro'

export interface Project {
  id: string
  name: string
  description: string
  objectives: string
  status: ProjectStatus
  rootPath: string | null
  createdAt: string
  updatedAt: string
}

export interface Task {
  id: string
  projectId: string | null
  title: string
  description: string
  priority: TaskPriority
  status: TaskStatus
  assignedProvider: AIProviderId | null
  dueDate: string | null
  notes: string
  createdAt: string
  updatedAt: string
}

export interface DocumentRecord {
  id: string
  projectId: string | null
  name: string
  filePath: string
  mimeType: string
  kind: DocumentKind
  sizeBytes: number
  isReadableText: boolean
  category: string
  notes: string
  createdAt: string
  updatedAt: string
}

export interface Note {
  id: string
  projectId: string
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

export interface Decision {
  id: string
  projectId: string
  title: string
  rationale: string
  outcome: string
  createdAt: string
}

export interface PromptTemplate {
  id: string
  projectId: string | null
  title: string
  category: PromptCategory
  content: string
  lastResult: string
  createdAt: string
  updatedAt: string
}

export interface AIProviderRecord {
  id: AIProviderId
  name: string
  url: string
  partition: string
  enabled: boolean
  displayOrder: number
  lastOpenedAt: string | null
  preferExternal: boolean
}

export interface BrowserViewStatus {
  providerId: AIProviderId
  isMounted: boolean
  isVisible: boolean
  isLoading: boolean
  currentUrl: string
  title: string
  canGoBack: boolean
  canGoForward: boolean
  lastError: string | null
  compatibilityState: 'idle' | 'ok' | 'warning' | 'error' | 'external'
}

export interface ActivityLog {
  id: string
  entityType: string
  entityId: string | null
  action: string
  summary: string
  createdAt: string
}

export interface AppSettings {
  theme: ThemeId
  defaultWorkspaceMode: WorkspaceLayoutMode
  defaultDualOrientation: DualOrientation
  preferredExternalBrowser: 'system' | 'google-chrome' | 'chromium' | 'firefox'
  opencodeServerUrl: string
  opencodeBinaryPath: string
  antigravityPath: string
  activeProjectId: string
  sidebarCollapsed: boolean
  confirmExternalLinks: boolean
}

export interface ApiProviderConfig {
  providerId: AIProviderId
  enabled: boolean
  hasKey: boolean
  maskedKey: string
  encrypted: boolean
  baseUrl: string
  model: string
  systemPrompt: string
  temperature: number
  updatedAt: string
}

export interface ApiConversation {
  id: string
  title: string
  projectId: string | null
  createdAt: string
  updatedAt: string
}

export interface ApiMessage {
  id: string
  conversationId: string
  providerId: AIProviderId | null
  role: 'user' | 'assistant' | 'system'
  content: string
  model: string | null
  latencyMs: number | null
  promptTokens: number | null
  completionTokens: number | null
  error: string | null
  createdAt: string
}

export interface ApiTestResult {
  ok: boolean
  providerId: AIProviderId
  model: string
  latencyMs: number
  message: string
}

export interface ApiChatSendResult {
  userMessage: ApiMessage
  replies: ApiMessage[]
}

export type FunnelSource = AIProviderId | 'manual' | 'clipboard'

export type FunnelItemStatus = 'en_cola' | 'procesado' | 'descartado'

export type HarnessModeId =
  | 'sintesis'
  | 'arbitraje'
  | 'auditoria_zeus'
  | 'fusion_codigo'
  | 'plan_ejecutable'
  | 'personalizado'

export interface FunnelItem {
  id: string
  projectId: string | null
  source: FunnelSource
  sourceUrl: string | null
  title: string
  content: string
  contentSha256: string
  charCount: number
  estimatedTokens: number
  status: FunnelItemStatus
  selected: boolean
  createdAt: string
}

export interface FunnelRun {
  id: string
  projectId: string | null
  mode: HarnessModeId
  model: string
  itemIds: string[]
  instruction: string
  output: string
  latencyMs: number | null
  promptTokens: number | null
  completionTokens: number | null
  error: string | null
  createdAt: string
}

export interface FunnelAddResult {
  item: FunnelItem
  duplicate: boolean
}

export interface DshStatus {
  repoPresent: boolean
  repoPath: string
  hasNodeModules: boolean
  pnpmAvailable: boolean
  running: boolean
  managedByApp: boolean
  url: string
  reachable: boolean
  pid: number | null
  lastError: string | null
  logTail: string[]
}

export interface IntegrationInfo {
  id: 'opencode' | 'antigravity' | 'git' | 'terminal' | 'mcp'
  name: string
  available: boolean
  path: string | null
  version: string | null
  status: 'disponible' | 'parcial' | 'no_detectado' | 'error'
  details: string
  serverReachable?: boolean
  serverUrl?: string
  capabilities: string[]
}

export interface GitRepoStatus {
  isRepo: boolean
  rootPath: string
  branch: string | null
  clean: boolean
  changedFiles: number
  lastCommit: string | null
  error?: string
}

export interface DashboardSummary {
  activeProject: Project | null
  recentProjects: Project[]
  pendingTasks: Task[]
  totalProjects: number
  totalTasks: number
  completedTasks: number
  totalDocuments: number
  totalPrompts: number
  recentActivity: ActivityLog[]
  providers: AIProviderRecord[]
}

export interface ViewBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface WorkspaceBoundsPayload {
  mode: WorkspaceLayoutMode
  orientation: DualOrientation
  slots: Array<{
    providerId: AIProviderId
    bounds: ViewBounds
  }>
}

export interface IpcResult<T> {
  ok: boolean
  data?: T
  error?: string
}
