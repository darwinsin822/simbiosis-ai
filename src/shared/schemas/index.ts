import { z } from 'zod'
import { AI_PROVIDERS } from '../constants/providers'

const providerIds = AI_PROVIDERS.map((p) => p.id) as [string, ...string[]]

export const aiProviderIdSchema = z.enum(providerIds as ['chatgpt', 'claude', 'gemini', 'deepseek'])

export const themeIdSchema = z.enum([
  'white',
  'dark',
  'dopamine-sunset',
  'dopamine-mint',
  'dopamine-berry',
  'dopamine-citrus'
])

export const updateProviderSchema = z.object({
  id: aiProviderIdSchema,
  enabled: z.boolean().optional(),
  preferExternal: z.boolean().optional()
})

export const updateSettingsSchema = z.object({
  theme: themeIdSchema.optional(),
  defaultWorkspaceMode: z.enum(['single', 'dual', 'quad', 'focus']).optional(),
  defaultDualOrientation: z.enum(['horizontal', 'vertical']).optional(),
  preferredExternalBrowser: z.enum(['system', 'google-chrome', 'chromium', 'firefox']).optional(),
  opencodeServerUrl: z.string().max(256).optional(),
  opencodeBinaryPath: z.string().max(1024).optional(),
  antigravityPath: z.string().max(1024).optional(),
  sidebarCollapsed: z.boolean().optional(),
  confirmExternalLinks: z.boolean().optional()
})

export const viewBoundsSchema = z.object({
  x: z.number().finite().min(0),
  y: z.number().finite().min(0),
  width: z.number().finite().min(0),
  height: z.number().finite().min(0)
})

export const workspaceBoundsPayloadSchema = z.object({
  mode: z.enum(['single', 'dual', 'quad', 'focus']),
  orientation: z.enum(['horizontal', 'vertical']),
  slots: z
    .array(
      z.object({
        providerId: aiProviderIdSchema,
        bounds: viewBoundsSchema
      })
    )
    .max(4)
})

export const githubSaveTokenSchema = z.object({
  token: z.string().trim().min(10, 'El token de GitHub es demasiado corto').max(512)
})

export const githubCloneRepoSchema = z.object({
  cloneUrl: z.string().trim().url('URL de clonado inválida').refine(
    (u) => u.startsWith('https://github.com/'),
    'Solo se permiten repositorios HTTPS de github.com'
  ),
  destinationDir: z.string().trim().min(1, 'Selecciona un directorio destino').max(1024)
})

export function isValidSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

export function isHostAllowed(rawUrl: string, allowedHosts: readonly string[]): boolean {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'https:') return false
    const host = parsed.hostname.toLowerCase()
    return allowedHosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))
  } catch {
    return false
  }
}

export function isLocalhostHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
    const host = parsed.hostname.toLowerCase()
    return host === 'localhost' || host === '127.0.0.1' || host === '::1'
  } catch {
    return false
  }
}
