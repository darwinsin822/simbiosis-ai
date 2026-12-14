import type { AIProviderId, WorkspaceLayoutMode } from '../types'
import type { ThemeId } from './themes'

export interface ProviderDefinition {
  id: AIProviderId
  name: string
  url: string
  partition: string
  allowedHosts: string[]
  description: string
  shortLabel: string
  defaultEnabled: boolean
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
    description: 'Asistente conversacional de OpenAI.',
    defaultEnabled: true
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
    description: 'Asistente de Anthropic para razonamiento y código.',
    defaultEnabled: true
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
    description: 'Plataforma multimodal de Google.',
    defaultEnabled: true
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
    description: 'Modelo de razonamiento y programación de DeepSeek.',
    defaultEnabled: true
  },
  {
    id: 'qwen',
    name: 'Qwen',
    shortLabel: 'QWN',
    url: 'https://chat.qwen.ai',
    partition: 'persist:qwen',
    allowedHosts: ['chat.qwen.ai', 'qwen.ai', 'chat.qwenlm.ai', 'qwenlm.ai', 'accounts.google.com'],
    description: 'Asistente web de Alibaba Cloud (Qwen).',
    defaultEnabled: false
  },
  {
    id: 'kimi',
    name: 'Kimi',
    shortLabel: 'KMI',
    url: 'https://kimi.ai',
    partition: 'persist:kimi',
    allowedHosts: [
      'kimi.ai',
      'www.kimi.ai',
      'kimi.com',
      'kimi.moonshot.cn',
      'moonshot.cn',
      'moonshot.ai',
      'accounts.google.com'
    ],
    description: 'Asistente de contexto largo de Moonshot AI.',
    defaultEnabled: false
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    shortLabel: 'PPX',
    url: 'https://www.perplexity.ai',
    partition: 'persist:perplexity',
    allowedHosts: ['www.perplexity.ai', 'perplexity.ai', 'accounts.google.com'],
    description: 'Buscador conversacional con citas y fuentes.',
    defaultEnabled: false
  },
  {
    id: 'grok',
    name: 'Grok',
    shortLabel: 'GRK',
    url: 'https://grok.com',
    partition: 'persist:grok',
    allowedHosts: ['grok.com', 'x.ai', 'accounts.x.ai', 'accounts.google.com'],
    description: 'Asistente web de xAI.',
    defaultEnabled: false
  },
  {
    id: 'mistral',
    name: 'Mistral Le Chat',
    shortLabel: 'MST',
    url: 'https://chat.mistral.ai',
    partition: 'persist:mistral',
    allowedHosts: ['chat.mistral.ai', 'mistral.ai', 'auth.mistral.ai', 'accounts.google.com'],
    description: 'Asistente web europeo de Mistral AI.',
    defaultEnabled: false
  },
  {
    id: 'copilot',
    name: 'Microsoft Copilot',
    shortLabel: 'CPL',
    url: 'https://copilot.microsoft.com',
    partition: 'persist:copilot',
    allowedHosts: [
      'copilot.microsoft.com',
      'login.microsoftonline.com',
      'login.live.com',
      'account.microsoft.com'
    ],
    description: 'Asistente web de Microsoft.',
    defaultEnabled: false
  },
  {
    id: 'huggingchat',
    name: 'HuggingChat',
    shortLabel: 'HGC',
    url: 'https://huggingface.co/chat',
    partition: 'persist:huggingchat',
    allowedHosts: ['huggingface.co', 'accounts.google.com'],
    description: 'Chat abierto con múltiples modelos open-weight.',
    defaultEnabled: false
  }
] as const

export const AI_PROVIDER_COLORS: Record<AIProviderId, string> = {
  chatgpt: '#10A37F',
  claude: '#D97757',
  gemini: '#3B82F6',
  deepseek: '#6366F1',
  qwen: '#8B5CF6',
  kimi: '#EC4899',
  perplexity: '#14B8A6',
  grok: '#71717A',
  mistral: '#F97316',
  copilot: '#0EA5E9',
  huggingchat: '#EAB308'
}

export const AI_PROVIDER_MAP: Record<AIProviderId, ProviderDefinition> = Object.fromEntries(
  AI_PROVIDERS.map((p) => [p.id, p])
) as Record<AIProviderId, ProviderDefinition>

export const DEFAULT_PROVIDER_IDS: readonly AIProviderId[] = [
  'chatgpt',
  'claude',
  'gemini',
  'deepseek'
] as const

export const WORKSPACE_MODES: readonly {
  id: WorkspaceLayoutMode
  label: string
  description: string
  shortcut?: string
}[] = [
  { id: 'single', label: 'Single', description: 'Una plataforma en el área principal', shortcut: 'Ctrl+1' },
  { id: 'dual', label: 'Dual', description: 'Dos plataformas simultáneas', shortcut: 'Ctrl+2' },
  { id: 'triple', label: 'Triple', description: 'Tres plataformas simultáneas', shortcut: 'Ctrl+3' },
  { id: 'quad', label: 'Quad', description: 'Cuatro plataformas en cuadrícula 2×2', shortcut: 'Ctrl+4' },
  { id: 'focus', label: 'Focus', description: 'Plataforma principal con panel lateral de GitHub' }
] as const

export const APP_DEFAULT_SETTINGS = {
  theme: 'white' as ThemeId,
  defaultWorkspaceMode: 'single' as WorkspaceLayoutMode,
  defaultDualOrientation: 'horizontal' as 'horizontal' | 'vertical',
  preferredExternalBrowser: 'system' as 'system' | 'google-chrome' | 'chromium' | 'firefox',
  opencodeServerUrl: 'http://127.0.0.1:4096',
  opencodeBinaryPath: '',
  antigravityPath: '',
  sidebarCollapsed: false,
  confirmExternalLinks: true
}
