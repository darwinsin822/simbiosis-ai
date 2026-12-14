import type { ThemeId } from '../constants/themes'

export type { ThemeId }

export type AIProviderId =
  | 'chatgpt'
  | 'claude'
  | 'gemini'
  | 'deepseek'
  | 'qwen'
  | 'kimi'
  | 'perplexity'
  | 'grok'
  | 'mistral'
  | 'copilot'
  | 'huggingchat'

export type WorkspaceLayoutMode = 'single' | 'dual' | 'triple' | 'quad' | 'focus'

export type DualOrientation = 'horizontal' | 'vertical'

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
  zoomFactor: number
  lastError: string | null
  compatibilityState: 'idle' | 'ok' | 'warning' | 'error' | 'external'
}

export interface BroadcastResultItem {
  providerId: AIProviderId
  ok: boolean
  method: 'inserted' | 'clipboard_fallback' | 'not_mounted'
  message: string
}

export interface CapturedResponseItem {
  providerId: AIProviderId
  name: string
  content: string
  usedSelection: boolean
}

export type JudgeMode = 'single_judge' | 'consensus_all'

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
  sidebarCollapsed: boolean
  confirmExternalLinks: boolean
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

export interface ProviderUsageStat {
  providerId: AIProviderId
  name: string
  shortLabel: string
  opens: number
  broadcasts: number
  judgeRuns: number
  totalInteractions: number
  estimatedTokens: number
  lastUsedAt: string | null
}

export interface DashboardSummary {
  recentActivity: ActivityLog[]
  providers: AIProviderRecord[]
  providerUsage: ProviderUsageStat[]
  totalInteractions: number
  totalEstimatedTokens: number
  totalOpens: number
  totalBroadcasts: number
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

// GitHub integration types
export interface GitHubUser {
  login: string
  name: string | null
  avatarUrl: string | null
  htmlUrl: string
  publicRepos: number
  totalPrivateRepos: number | null
  followers: number
}

export interface GitHubStatus {
  connected: boolean
  source: 'gh_cli' | 'token' | 'none'
  ghAvailable: boolean
  ghAuthenticated: boolean
  hasToken: boolean
  maskedToken: string
  user: GitHubUser | null
  error: string | null
}

export interface GitHubRepo {
  id: number
  name: string
  fullName: string
  description: string | null
  htmlUrl: string
  cloneUrl: string
  defaultBranch: string
  language: string | null
  stargazersCount: number
  forksCount: number
  openIssuesCount: number
  isPrivate: boolean
  isFork: boolean
  pushedAt: string
}

export interface GitHubIssueOrPr {
  id: number
  number: number
  title: string
  state: string
  isPullRequest: boolean
  repoFullName: string
  htmlUrl: string
  author: string
  createdAt: string
  updatedAt: string
}
