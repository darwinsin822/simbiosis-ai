import { afterEach, describe, expect, it } from 'vitest'
import { closeDatabase, initDatabase } from '@main/database/db'
import { SimbiosisRepository } from '@main/database/repository'
import { maskApiKey, type SecretCipher } from '@main/services/aiApiService'
import { APP_THEMES } from '@shared/constants/themes'

const testCipher: SecretCipher = {
  isEncryptionAvailable: () => true,
  encrypt: (plain) => ({ payload: `ENC:${Buffer.from(plain).toString('base64')}`, encrypted: true }),
  decrypt: (payload) => Buffer.from(payload.replace(/^ENC:/, ''), 'base64').toString('utf-8')
}

describe('Themes & AI API configs', () => {
  afterEach(() => {
    closeDatabase()
  })

  it('includes classic white, dark mode, and dopamine themes', () => {
    const ids = APP_THEMES.map((t) => t.id)
    expect(ids).toContain('white')
    expect(ids).toContain('dark')
    expect(APP_THEMES.filter((t) => t.category === 'dopamina').length).toBeGreaterThanOrEqual(4)
  })

  it('masks API keys safely without exposing full secrets', () => {
    expect(maskApiKey('sk-1234567890abcdef')).toBe('sk-1••••cdef')
    expect(maskApiKey('short')).toBe('••••••••')
    expect(maskApiKey('')).toBe('')
  })

  it('stores encrypted API keys and persists conversations/messages in SQLite v2', () => {
    const db = initDatabase(':memory:')
    const repo = new SimbiosisRepository(db, testCipher)

    const initial = repo.listApiConfigs()
    expect(initial).toHaveLength(4)
    expect(initial[0].providerId).toBe('deepseek')

    const saved = repo.saveApiConfig({
      providerId: 'deepseek',
      apiKey: 'sk-deepseek-secret-9999',
      baseUrl: 'https://api.deepseek.com',
      model: 'deepseek-reasoner',
      systemPrompt: 'Sé directo.',
      temperature: 0.3,
      enabled: true
    })

    expect(saved.hasKey).toBe(true)
    expect(saved.encrypted).toBe(true)
    expect(saved.maskedKey).toBe('sk-d••••9999')
    expect(saved.model).toBe('deepseek-reasoner')

    const secret = repo.getApiConfigWithSecret('deepseek')
    expect(secret.apiKey).toBe('sk-deepseek-secret-9999')

    const conv = repo.createApiConversation({ title: 'Prueba DeepSeek' })
    repo.addApiMessage({
      conversationId: conv.id,
      role: 'user',
      content: 'Hola DeepSeek'
    })
    repo.addApiMessage({
      conversationId: conv.id,
      providerId: 'deepseek',
      role: 'assistant',
      content: 'Hola desde DeepSeek',
      model: 'deepseek-reasoner',
      latencyMs: 320
    })

    const msgs = repo.listApiMessages(conv.id)
    expect(msgs).toHaveLength(2)
    expect(msgs[1].latencyMs).toBe(320)

    const cleared = repo.deleteApiKey('deepseek')
    expect(cleared.hasKey).toBe(false)
    expect(cleared.maskedKey).toBe('')
  })
})
