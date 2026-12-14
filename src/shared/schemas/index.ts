import { z } from 'zod'
import { AI_PROVIDERS } from '../constants/providers'
import type { AIProviderId } from '../types'

const providerIds = AI_PROVIDERS.map((p) => p.id) as [AIProviderId, ...AIProviderId[]]

export const aiProviderIdSchema = z.enum(providerIds)

export const themeIdSchema = z.enum([
  'white',
  'dark',
  'dopamine-sunset',
  'dopamine-mint',
  'dopamine-berry',
  'dopamine-citrus'
])

export const workspaceModeSchema = z.enum(['single', 'dual', 'triple', 'quad', 'focus'])

export const updateProviderSchema = z.object({
  id: aiProviderIdSchema,
  enabled: z.boolean().optional(),
  preferExternal: z.boolean().optional()
})

const ALLOWED_TOOL_BASENAMES = new Set(['opencode', 'agy', 'antigravity'])

function isAllowedToolPath(value: string): boolean {
  if (!value.trim()) return true
  if (!value.startsWith('/')) return false
  const base = value.split('/').pop()?.toLowerCase() ?? ''
  return ALLOWED_TOOL_BASENAMES.has(base)
}

export const updateSettingsSchema = z.object({
  theme: themeIdSchema.optional(),
  defaultWorkspaceMode: workspaceModeSchema.optional(),
  defaultDualOrientation: z.enum(['horizontal', 'vertical']).optional(),
  preferredExternalBrowser: z.enum(['system', 'google-chrome', 'chromium', 'firefox']).optional(),
  opencodeServerUrl: z.string().max(256).optional(),
  opencodeBinaryPath: z
    .string()
    .max(1024)
    .refine(isAllowedToolPath, 'Solo se permite ruta absoluta al binario opencode')
    .optional(),
  antigravityPath: z
    .string()
    .max(1024)
    .refine(isAllowedToolPath, 'Solo se permite ruta absoluta a agy o antigravity')
    .optional(),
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
  mode: workspaceModeSchema,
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

export const setZoomSchema = z.object({
  providerId: aiProviderIdSchema,
  zoomFactor: z.number().finite().min(0.5).max(1.5)
})

export const broadcastPromptSchema = z.object({
  providerIds: z.array(aiProviderIdSchema).min(1).max(11),
  prompt: z.string().trim().min(1, 'Escribe un prompt').max(100_000),
  pressEnter: z.boolean().default(true)
})

export const captureResponsesSchema = z.object({
  providerIds: z.array(aiProviderIdSchema).min(1).max(11)
})

export const githubSaveTokenSchema = z.object({
  token: z.string().trim().min(10, 'El token de GitHub es demasiado corto').max(512)
})

export const githubLoginSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9-]{1,39}$/, 'Nombre de usuario de GitHub inválido')

export const githubCloneRepoSchema = z.object({
  cloneUrl: z
    .string()
    .trim()
    .url('URL de clonado inválida')
    .refine((raw) => {
      try {
        const parsed = new URL(raw)
        if (parsed.protocol !== 'https:' || parsed.hostname !== 'github.com') return false
        if (parsed.username || parsed.password || parsed.search || parsed.hash) return false
        return /^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\.git)?$/.test(parsed.pathname)
      } catch {
        return false
      }
    }, 'Solo se permiten repositorios HTTPS válidos de github.com sin credenciales ni parámetros'),
  destinationDir: z
    .string()
    .trim()
    .min(1, 'Selecciona un directorio destino')
    .max(1024)
    .refine((p) => p.startsWith('/'), 'El directorio destino debe ser una ruta absoluta')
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
