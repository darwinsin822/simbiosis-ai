import { afterEach, describe, expect, it } from 'vitest'
import { closeDatabase, initDatabase } from '@main/database/db'
import { maskSecret, SimbiosisRepository, type SecretCipher } from '@main/database/repository'

const testCipher: SecretCipher = {
  encrypt: (plain) => ({ payload: `ENC:${Buffer.from(plain).toString('base64')}`, encrypted: true }),
  decrypt: (payload) => Buffer.from(payload.replace(/^ENC:/, ''), 'base64').toString('utf-8')
}

describe('Minimalist SQLite repository & GitHub secrets', () => {
  afterEach(() => {
    closeDatabase()
  })

  it('seeds the 4 AI providers and default theme/settings', () => {
    const db = initDatabase(':memory:')
    const repo = new SimbiosisRepository(db, testCipher)

    const providers = repo.listProviders()
    expect(providers).toHaveLength(4)
    expect(providers.map((p) => p.id)).toEqual(['chatgpt', 'claude', 'gemini', 'deepseek'])

    const settings = repo.getSettings()
    expect(settings.theme).toBe('white')
    expect(settings.defaultWorkspaceMode).toBe('single')
  })

  it('persists theme changes, activity logs, and encrypted GitHub token', () => {
    const db = initDatabase(':memory:')
    const repo = new SimbiosisRepository(db, testCipher)

    const updated = repo.updateSettings({ theme: 'dopamine-mint' })
    expect(updated.theme).toBe('dopamine-mint')

    expect(maskSecret('ghp_1234567890abcdef')).toBe('ghp_••••cdef')
    const saved = repo.saveGitHubToken('ghp_super_secret_token_99')
    expect(saved.hasToken).toBe(true)
    expect(saved.maskedToken).toBe('ghp_••••n_99')
    expect(repo.getGitHubToken()).toBe('ghp_super_secret_token_99')

    repo.deleteGitHubToken()
    expect(repo.getGitHubToken()).toBe('')
    expect(repo.getGitHubTokenMeta().hasToken).toBe(false)

    const summary = repo.getDashboardSummary()
    expect(summary.providers).toHaveLength(4)
    expect(summary.recentActivity.length).toBeGreaterThanOrEqual(2)
  })
})
