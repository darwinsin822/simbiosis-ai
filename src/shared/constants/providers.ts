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
    description: 'Asistente de Anthropic orientado a razonamiento, arquitectura y documentos.'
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

export const WORKSPACE_MODES: readonly {
  id: WorkspaceLayoutMode
  label: string
  description: string
}[] = [
  { id: 'single', label: 'Single', description: 'Una plataforma en el área principal' },
  { id: 'dual', label: 'Dual', description: 'Dos plataformas simultáneas' },
  { id: 'quad', label: 'Quad', description: 'Las cuatro plataformas en cuadrícula 2×2' },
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
