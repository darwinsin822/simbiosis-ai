import { describe, expect, it } from 'vitest'
import { AI_PROVIDER_MAP, AI_PROVIDERS } from '@shared/constants/providers'
import {
  createProjectSchema,
  createTaskSchema,
  isHostAllowed,
  isLocalhostHttpUrl,
  isValidSafeExternalUrl
} from '@shared/schemas'

describe('Security & URL validation', () => {
  it('registers all four required AI providers with isolated persistent partitions', () => {
    expect(AI_PROVIDERS.map((p) => p.id)).toEqual(['chatgpt', 'claude', 'gemini', 'deepseek'])
    const partitions = new Set(AI_PROVIDERS.map((p) => p.partition))
    expect(partitions.size).toBe(4)
    for (const p of AI_PROVIDERS) {
      expect(p.partition).toBe(`persist:${p.id}`)
      expect(p.url.startsWith('https://')).toBe(true)
    }
  })

  it('allows only HTTPS official/OAuth hosts inside provider WebContentsView', () => {
    expect(isHostAllowed('https://chatgpt.com/c/123', AI_PROVIDER_MAP.chatgpt.allowedHosts)).toBe(true)
    expect(isHostAllowed('https://accounts.google.com/o/oauth2', AI_PROVIDER_MAP.gemini.allowedHosts)).toBe(true)
    expect(isHostAllowed('http://chatgpt.com', AI_PROVIDER_MAP.chatgpt.allowedHosts)).toBe(false)
    expect(isHostAllowed('https://evil.example.com', AI_PROVIDER_MAP.chatgpt.allowedHosts)).toBe(false)
    expect(isHostAllowed('https://notchatgpt.com', AI_PROVIDER_MAP.chatgpt.allowedHosts)).toBe(false)
  })

  it('validates safe external URLs and rejects javascript/file schemes', () => {
    expect(isValidSafeExternalUrl('https://github.com')).toBe(true)
    expect(isValidSafeExternalUrl('http://localhost:4096')).toBe(true)
    expect(isValidSafeExternalUrl('javascript:alert(1)')).toBe(false)
    expect(isValidSafeExternalUrl('file:///etc/passwd')).toBe(false)
  })

  it('restricts OpenCode local server checks strictly to loopback addresses', () => {
    expect(isLocalhostHttpUrl('http://127.0.0.1:4096')).toBe(true)
    expect(isLocalhostHttpUrl('http://localhost:3000')).toBe(true)
    expect(isLocalhostHttpUrl('https://example.com:4096')).toBe(false)
  })
})

describe('Zod input schemas', () => {
  it('validates project creation payload', () => {
    const parsed = createProjectSchema.parse({ name: '  Mi Proyecto  ' })
    expect(parsed.name).toBe('Mi Proyecto')
    expect(parsed.status).toBe('activo')
    expect(() => createProjectSchema.parse({ name: '   ' })).toThrow()
  })

  it('validates task creation payload and provider enum', () => {
    const parsed = createTaskSchema.parse({
      title: 'Revisar esquema',
      priority: 'alta',
      assignedProvider: 'claude'
    })
    expect(parsed.status).toBe('pendiente')
    expect(() =>
      createTaskSchema.parse({
        title: 'Tarea inválida',
        assignedProvider: 'otro-no-valido'
      })
    ).toThrow()
  })
})
