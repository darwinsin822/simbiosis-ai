import { safeStorage } from 'electron'
import { API_PROVIDER_DEFAULTS } from '@shared/constants/providers'
import type { AIProviderId, ApiMessage, ApiTestResult } from '@shared/types'

export interface SecretCipher {
  isEncryptionAvailable: () => boolean
  encrypt: (plain: string) => { payload: string; encrypted: boolean }
  decrypt: (payload: string, encrypted: boolean) => string
}

export function createElectronCipher(): SecretCipher {
  return {
    isEncryptionAvailable: () => {
      try {
        return typeof safeStorage?.isEncryptionAvailable === 'function'
          ? safeStorage.isEncryptionAvailable()
          : false
      } catch {
        return false
      }
    },
    encrypt: (plain: string) => {
      try {
        if (safeStorage?.isEncryptionAvailable()) {
          const buf = safeStorage.encryptString(plain)
          return { payload: buf.toString('base64'), encrypted: true }
        }
      } catch {
        // Fallback below if OS keyring is unavailable
      }
      return { payload: Buffer.from(plain, 'utf-8').toString('base64'), encrypted: false }
    },
    decrypt: (payload: string, encrypted: boolean) => {
      if (encrypted) {
        return safeStorage.decryptString(Buffer.from(payload, 'base64'))
      }
      return Buffer.from(payload, 'base64').toString('utf-8')
    }
  }
}

export function maskApiKey(rawKey: string | null | undefined): string {
  if (!rawKey) return ''
  const trimmed = rawKey.trim()
  if (trimmed.length <= 8) return '••••••••'
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`
}

export interface ChatTurnInput {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface ProviderCallParams {
  providerId: AIProviderId
  apiKey: string
  baseUrl: string
  model: string
  systemPrompt?: string
  temperature?: number
  messages: ChatTurnInput[]
}

export interface ProviderCallOutput {
  content: string
  model: string
  latencyMs: number
  promptTokens: number | null
  completionTokens: number | null
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '')
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 60_000
): Promise<{ status: number; data: Record<string, unknown>; rawText: string }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { ...init, signal: controller.signal })
    const rawText = await res.text()
    let data: Record<string, unknown> = {}
    try {
      data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {}
    } catch {
      data = {}
    }
    return { status: res.status, data, rawText }
  } finally {
    clearTimeout(timer)
  }
}

function extractApiError(status: number, data: Record<string, unknown>, rawText: string): string {
  const errObj = data.error as Record<string, unknown> | string | undefined
  if (typeof errObj === 'string' && errObj) return `HTTP ${status}: ${errObj}`
  if (errObj && typeof errObj === 'object' && typeof errObj.message === 'string') {
    return `HTTP ${status}: ${errObj.message}`
  }
  if (typeof data.message === 'string' && data.message) return `HTTP ${status}: ${data.message}`
  return `HTTP ${status}: ${rawText.slice(0, 200) || 'Error del proveedor'}`
}

export async function callAiProviderApi(params: ProviderCallParams): Promise<ProviderCallOutput> {
  const start = Date.now()
  const baseUrl = normalizeBaseUrl(params.baseUrl || API_PROVIDER_DEFAULTS[params.providerId].baseUrl)
  const model = params.model.trim() || API_PROVIDER_DEFAULTS[params.providerId].defaultModel
  const temperature = params.temperature ?? 0.7

  if (!params.apiKey.trim()) {
    throw new Error(`Falta configurar la API key de ${API_PROVIDER_DEFAULTS[params.providerId].name}.`)
  }

  // DeepSeek and OpenAI both use OpenAI-compatible /chat/completions
  if (params.providerId === 'deepseek' || params.providerId === 'chatgpt') {
    const endpoint = baseUrl.endsWith('/chat/completions')
      ? baseUrl
      : `${baseUrl}/chat/completions`

    const payloadMessages: Array<{ role: string; content: string }> = []
    if (params.systemPrompt?.trim()) {
      payloadMessages.push({ role: 'system', content: params.systemPrompt.trim() })
    }
    for (const m of params.messages) {
      payloadMessages.push({ role: m.role, content: m.content })
    }

    const body: Record<string, unknown> = {
      model,
      messages: payloadMessages,
      stream: false
    }
    // Reasoning models may reject custom temperature
    if (!model.startsWith('o1') && !model.startsWith('o3')) {
      body.temperature = temperature
    }

    const { status, data, rawText } = await fetchJsonWithTimeout(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey.trim()}`
      },
      body: JSON.stringify(body)
    })

    if (status < 200 || status >= 300) {
      throw new Error(extractApiError(status, data, rawText))
    }

    const choices = (data.choices as Array<Record<string, unknown>> | undefined) ?? []
    const firstMsg = choices[0]?.message as Record<string, unknown> | undefined
    const content = typeof firstMsg?.content === 'string' ? firstMsg.content : ''
    const reasoning =
      typeof firstMsg?.reasoning_content === 'string' ? firstMsg.reasoning_content : ''
    const finalContent = reasoning ? `**Razonamiento:**\n${reasoning}\n\n---\n\n${content}` : content
    const usage = data.usage as Record<string, unknown> | undefined

    return {
      content: finalContent || '(Respuesta vacía)',
      model: typeof data.model === 'string' ? data.model : model,
      latencyMs: Date.now() - start,
      promptTokens: typeof usage?.prompt_tokens === 'number' ? usage.prompt_tokens : null,
      completionTokens:
        typeof usage?.completion_tokens === 'number' ? usage.completion_tokens : null
    }
  }

  // Anthropic (Claude) Messages API
  if (params.providerId === 'claude') {
    const endpoint = baseUrl.endsWith('/v1/messages')
      ? baseUrl
      : baseUrl.endsWith('/v1')
        ? `${baseUrl}/messages`
        : `${baseUrl}/v1/messages`

    const anthropicMessages = params.messages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({ role: m.role, content: m.content }))

    const body: Record<string, unknown> = {
      model,
      max_tokens: 2048,
      temperature,
      messages: anthropicMessages
    }
    if (params.systemPrompt?.trim()) {
      body.system = params.systemPrompt.trim()
    }

    const { status, data, rawText } = await fetchJsonWithTimeout(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': params.apiKey.trim(),
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify(body)
    })

    if (status < 200 || status >= 300) {
      throw new Error(extractApiError(status, data, rawText))
    }

    const blocks = (data.content as Array<Record<string, unknown>> | undefined) ?? []
    const content = blocks
      .filter((b) => b.type === 'text' && typeof b.text === 'string')
      .map((b) => String(b.text))
      .join('\n')
    const usage = data.usage as Record<string, unknown> | undefined

    return {
      content: content || '(Respuesta vacía)',
      model: typeof data.model === 'string' ? data.model : model,
      latencyMs: Date.now() - start,
      promptTokens: typeof usage?.input_tokens === 'number' ? usage.input_tokens : null,
      completionTokens: typeof usage?.output_tokens === 'number' ? usage.output_tokens : null
    }
  }

  // Google Gemini generateContent API
  const endpoint = `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(
    params.apiKey.trim()
  )}`

  const contents = params.messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }))

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature
    }
  }
  if (params.systemPrompt?.trim()) {
    body.systemInstruction = {
      parts: [{ text: params.systemPrompt.trim() }]
    }
  }

  const { status, data, rawText } = await fetchJsonWithTimeout(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })

  if (status < 200 || status >= 300) {
    throw new Error(extractApiError(status, data, rawText))
  }

  const candidates = (data.candidates as Array<Record<string, unknown>> | undefined) ?? []
  const parts =
    ((candidates[0]?.content as Record<string, unknown> | undefined)?.parts as
      | Array<Record<string, unknown>>
      | undefined) ?? []
  const content = parts
    .filter((p) => typeof p.text === 'string')
    .map((p) => String(p.text))
    .join('\n')
  const usage = data.usageMetadata as Record<string, unknown> | undefined

  return {
    content: content || '(Respuesta vacía)',
    model,
    latencyMs: Date.now() - start,
    promptTokens: typeof usage?.promptTokenCount === 'number' ? usage.promptTokenCount : null,
    completionTokens:
      typeof usage?.candidatesTokenCount === 'number' ? usage.candidatesTokenCount : null
  }
}

export async function testAiProviderConnection(params: Omit<ProviderCallParams, 'messages'>): Promise<ApiTestResult> {
  const start = Date.now()
  try {
    const out = await callAiProviderApi({
      ...params,
      temperature: 0,
      messages: [{ role: 'user', content: 'Responde únicamente: OK' }]
    })
    return {
      ok: true,
      providerId: params.providerId,
      model: out.model,
      latencyMs: out.latencyMs,
      message: `Conexión exitosa (${out.latencyMs} ms) — ${out.content.trim().slice(0, 60)}`
    }
  } catch (err) {
    return {
      ok: false,
      providerId: params.providerId,
      model: params.model,
      latencyMs: Date.now() - start,
      message: err instanceof Error ? err.message : 'Error de conexión desconocido.'
    }
  }
}

export function buildHistoryForProvider(
  messages: ApiMessage[],
  providerId: AIProviderId
): ChatTurnInput[] {
  return messages
    .filter(
      (m) =>
        !m.error &&
        (m.role === 'user' || (m.role === 'assistant' && m.providerId === providerId))
    )
    .slice(-16)
    .map((m) => ({ role: m.role, content: m.content }))
}
