import type { AIProviderId, PromptCategory, TaskStatus, TaskPriority, WorkspaceLayoutMode } from '../types'

export interface ProviderDefinition {
  id: AIProviderId
  name: string
  url: string
  partition: string
  allowedHosts: string[]
  description: string
  shortLabel: string
}

export const AI_PROVIDERS: readonly ProviderDefinition[] = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    shortLabel: 'GPT',
    url: 'https://chatgpt.com',
    partition: 'persist:chatgpt',
    allowedHosts: [
      'chatgpt.com',
      'chat.openai.com',
      'auth.openai.com',
      'auth0.openai.com',
      'platform.openai.com',
      'openai.com',
      'accounts.google.com',
      'appleid.apple.com',
      'login.microsoftonline.com'
    ],
    description: 'Asistente conversacional de OpenAI para redacción, análisis y programación.'
  },
  {
    id: 'claude',
    name: 'Claude',
    shortLabel: 'CLD',
    url: 'https://claude.ai',
    partition: 'persist:claude',
    allowedHosts: [
      'claude.ai',
      'anthropic.com',
      'console.anthropic.com',
      'accounts.google.com',
      'auth.anthropic.com'
    ],
    description: 'Asistente de Anthropic orientado a razonamiento, arquitectura y documentos extensos.'
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    shortLabel: 'GEM',
    url: 'https://gemini.google.com',
    partition: 'persist:gemini',
    allowedHosts: [
      'gemini.google.com',
      'accounts.google.com',
      'myaccount.google.com',
      'consent.google.com',
      'ogs.google.com'
    ],
    description: 'Plataforma multimodal de Google para investigación, síntesis y desarrollo.'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    shortLabel: 'DSK',
    url: 'https://chat.deepseek.com',
    partition: 'persist:deepseek',
    allowedHosts: [
      'chat.deepseek.com',
      'deepseek.com',
      'platform.deepseek.com',
      'accounts.google.com'
    ],
    description: 'Modelo de razonamiento y código de DeepSeek.'
  }
] as const

export const AI_PROVIDER_MAP: Record<AIProviderId, ProviderDefinition> = {
  chatgpt: AI_PROVIDERS[0],
  claude: AI_PROVIDERS[1],
  gemini: AI_PROVIDERS[2],
  deepseek: AI_PROVIDERS[3]
}

export const PROMPT_CATEGORIES: readonly PromptCategory[] = [
  'Programación',
  'Investigación',
  'Arquitectura de software',
  'Diseño',
  'Análisis',
  'Redacción',
  'Automatización',
  'Resolución de problemas'
] as const

export const TASK_STATUSES: readonly TaskStatus[] = [
  'pendiente',
  'en_progreso',
  'en_revision',
  'completada',
  'cancelada'
] as const

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pendiente: 'Pendiente',
  en_progreso: 'En progreso',
  en_revision: 'En revisión',
  completada: 'Completada',
  cancelada: 'Cancelada'
}

export const TASK_PRIORITIES: readonly TaskPriority[] = [
  'baja',
  'media',
  'alta',
  'critica'
] as const

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
  critica: 'Crítica'
}

export const WORKSPACE_MODES: readonly {
  id: WorkspaceLayoutMode
  label: string
  description: string
}[] = [
  { id: 'single', label: 'Single', description: 'Una plataforma en el área principal' },
  { id: 'dual', label: 'Dual', description: 'Dos plataformas simultáneas' },
  { id: 'quad', label: 'Quad', description: 'Las cuatro plataformas en cuadrícula 2×2' },
  { id: 'focus', label: 'Focus', description: 'Una plataforma principal con panel de proyecto' }
] as const

export const MAX_DOCUMENT_SIZE_BYTES = 15 * 1024 * 1024 // 15 MB

export const TEXT_DOCUMENT_EXTENSIONS = new Set([
  '.txt', '.md', '.markdown', '.json', '.yaml', '.yml', '.toml', '.xml', '.csv',
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.sh', '.bash', '.sql',
  '.html', '.css', '.scss', '.go', '.rs', '.java', '.c', '.cpp', '.h', '.hpp',
  '.ini', '.conf', '.env.example', '.gitignore'
])

export const IMAGE_DOCUMENT_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif', '.bmp'
])

export const API_PROVIDER_DEFAULTS: Record<
  AIProviderId,
  {
    name: string
    baseUrl: string
    defaultModel: string
    models: string[]
    keyPlaceholder: string
    docsUrl: string
  }
> = {
  deepseek: {
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    keyPlaceholder: 'sk-...',
    docsUrl: 'https://platform.deepseek.com/api_keys'
  },
  chatgpt: {
    name: 'OpenAI (ChatGPT)',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'o3-mini', 'gpt-4.1-mini'],
    keyPlaceholder: 'sk-proj-...',
    docsUrl: 'https://platform.openai.com/api-keys'
  },
  claude: {
    name: 'Anthropic (Claude)',
    baseUrl: 'https://api.anthropic.com',
    defaultModel: 'claude-sonnet-4-20250514',
    models: ['claude-sonnet-4-20250514', 'claude-3-5-haiku-20241022', 'claude-3-7-sonnet-20250219'],
    keyPlaceholder: 'sk-ant-...',
    docsUrl: 'https://console.anthropic.com/settings/keys'
  },
  gemini: {
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    defaultModel: 'gemini-2.0-flash',
    models: ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-1.5-pro'],
    keyPlaceholder: 'AIza...',
    docsUrl: 'https://aistudio.google.com/apikey'
  }
}

export const APP_DEFAULT_SETTINGS = {
  theme: 'white' as import('./themes').ThemeId,
  defaultWorkspaceMode: 'single' as WorkspaceLayoutMode,
  defaultDualOrientation: 'horizontal' as 'horizontal' | 'vertical',
  preferredExternalBrowser: 'system' as 'system' | 'google-chrome' | 'chromium' | 'firefox',
  opencodeServerUrl: 'http://127.0.0.1:4096',
  opencodeBinaryPath: '',
  antigravityPath: '',
  activeProjectId: '',
  sidebarCollapsed: false,
  confirmExternalLinks: true
}
