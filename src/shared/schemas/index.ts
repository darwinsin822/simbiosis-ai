import { z } from 'zod'
import { AI_PROVIDERS, PROMPT_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES } from '../constants/providers'

const providerIds = AI_PROVIDERS.map((p) => p.id) as [string, ...string[]]

export const aiProviderIdSchema = z.enum(providerIds as ['chatgpt', 'claude', 'gemini', 'deepseek'])

export const projectStatusSchema = z.enum(['activo', 'pausado', 'archivado', 'completado'])
export const taskStatusSchema = z.enum(TASK_STATUSES as ['pendiente', 'en_progreso', 'en_revision', 'completada', 'cancelada'])
export const taskPrioritySchema = z.enum(TASK_PRIORITIES as ['baja', 'media', 'alta', 'critica'])
export const promptCategorySchema = z.enum(PROMPT_CATEGORIES as [
  'Programación',
  'Investigación',
  'Arquitectura de software',
  'Diseño',
  'Análisis',
  'Redacción',
  'Automatización',
  'Resolución de problemas'
])

export const createProjectSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
  description: z.string().max(4000).default(''),
  objectives: z.string().max(4000).default(''),
  status: projectStatusSchema.default('activo'),
  rootPath: z.string().max(1024).nullable().optional()
})

export const updateProjectSchema = createProjectSchema.partial().extend({
  id: z.string().min(1)
})

export const createTaskSchema = z.object({
  projectId: z.string().min(1).nullable().optional(),
  title: z.string().trim().min(1, 'El título es obligatorio').max(180),
  description: z.string().max(4000).default(''),
  priority: taskPrioritySchema.default('media'),
  status: taskStatusSchema.default('pendiente'),
  assignedProvider: aiProviderIdSchema.nullable().optional(),
  dueDate: z.string().max(32).nullable().optional(),
  notes: z.string().max(4000).default('')
})

export const updateTaskSchema = createTaskSchema.partial().extend({
  id: z.string().min(1)
})

export const createNoteSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(1, 'El título es obligatorio').max(160),
  content: z.string().max(50000).default('')
})

export const updateNoteSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(160).optional(),
  content: z.string().max(50000).optional()
})

export const createDecisionSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(1, 'El título es obligatorio').max(180),
  rationale: z.string().max(8000).default(''),
  outcome: z.string().max(4000).default('')
})

export const createPromptSchema = z.object({
  projectId: z.string().min(1).nullable().optional(),
  title: z.string().trim().min(1, 'El título es obligatorio').max(180),
  category: promptCategorySchema.default('Programación'),
  content: z.string().max(100000).default(''),
  lastResult: z.string().max(100000).default('')
})

export const updatePromptSchema = createPromptSchema.partial().extend({
  id: z.string().min(1)
})

export const updateDocumentSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1).nullable().optional(),
  category: z.string().max(80).optional(),
  notes: z.string().max(4000).optional()
})

export const updateProviderSchema = z.object({
  id: aiProviderIdSchema,
  enabled: z.boolean().optional(),
  preferExternal: z.boolean().optional()
})

export const themeIdSchema = z.enum([
  'white',
  'dark',
  'dopamine-sunset',
  'dopamine-mint',
  'dopamine-berry',
  'dopamine-citrus'
])

export const updateSettingsSchema = z.object({
  theme: themeIdSchema.optional(),
  defaultWorkspaceMode: z.enum(['single', 'dual', 'quad', 'focus']).optional(),
  defaultDualOrientation: z.enum(['horizontal', 'vertical']).optional(),
  preferredExternalBrowser: z.enum(['system', 'google-chrome', 'chromium', 'firefox']).optional(),
  opencodeServerUrl: z.string().max(256).optional(),
  opencodeBinaryPath: z.string().max(1024).optional(),
  antigravityPath: z.string().max(1024).optional(),
  activeProjectId: z.string().max(128).optional(),
  sidebarCollapsed: z.boolean().optional(),
  confirmExternalLinks: z.boolean().optional()
})

export const saveApiConfigSchema = z.object({
  providerId: aiProviderIdSchema,
  apiKey: z.string().max(512).optional(),
  baseUrl: z.string().trim().url('URL base inválida').max(512),
  model: z.string().trim().min(1, 'Modelo obligatorio').max(128),
  systemPrompt: z.string().max(20000).default(''),
  temperature: z.number().finite().min(0).max(2).default(0.7),
  enabled: z.boolean().default(true)
})

export const createApiConversationSchema = z.object({
  title: z.string().trim().min(1).max(160),
  projectId: z.string().min(1).nullable().optional()
})

export const apiChatSendSchema = z.object({
  conversationId: z.string().min(1),
  providerIds: z.array(aiProviderIdSchema).min(1).max(4),
  prompt: z.string().trim().min(1, 'Escribe un mensaje').max(100000),
  systemOverride: z.string().max(20000).optional()
})

export const funnelSourceSchema = z.enum([
  'chatgpt',
  'claude',
  'gemini',
  'deepseek',
  'manual',
  'clipboard'
])

export const funnelItemStatusSchema = z.enum(['en_cola', 'procesado', 'descartado'])

export const harnessModeSchema = z.enum([
  'sintesis',
  'arbitraje',
  'auditoria_zeus',
  'fusion_codigo',
  'plan_ejecutable',
  'personalizado'
])

export const funnelAddItemSchema = z.object({
  projectId: z.string().min(1).nullable().optional(),
  source: funnelSourceSchema.default('manual'),
  sourceUrl: z.string().max(1024).nullable().optional(),
  title: z.string().trim().min(1).max(160).optional(),
  content: z.string().trim().min(1, 'El contenido no puede estar vacío').max(250_000)
})

export const funnelUpdateItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(160).optional(),
  status: funnelItemStatusSchema.optional(),
  selected: z.boolean().optional(),
  projectId: z.string().min(1).nullable().optional()
})

export const funnelRunHarnessSchema = z.object({
  itemIds: z.array(z.string().min(1)).min(1, 'Selecciona al menos una fuente del embudo').max(20),
  mode: harnessModeSchema.default('sintesis'),
  instruction: z.string().max(20000).default(''),
  customSystemPrompt: z.string().max(20000).default(''),
  model: z.string().trim().min(1).max(128).optional(),
  temperature: z.number().finite().min(0).max(2).default(0.3),
  projectId: z.string().min(1).nullable().optional()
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
  slots: z.array(
    z.object({
      providerId: aiProviderIdSchema,
      bounds: viewBoundsSchema
    })
  ).max(4)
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
