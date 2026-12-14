import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import Database from 'better-sqlite3'
import { afterEach, describe, expect, it } from 'vitest'
import { backupDatabase, closeDatabase, initDatabase } from '@main/database/db'
import { maskSecret, SimbiosisRepository, type SecretCipher } from '@main/database/repository'

const testCipher: SecretCipher = {
  encrypt: (plain) => ({ payload: `ENC:${Buffer.from(plain).toString('base64')}`, encrypted: true }),
  decrypt: (payload) => Buffer.from(payload.replace(/^ENC:/, ''), 'base64').toString('utf-8')
}

describe('Minimalist SQLite repository, migrations & credential security', () => {
  afterEach(() => {
    closeDatabase()
  })

  it('seeds 11 providers with only the 4 defaults enabled', () => {
    const db = initDatabase(':memory:')
    const repo = new SimbiosisRepository(db, testCipher)

    const providers = repo.listProviders()
    expect(providers).toHaveLength(11)
    expect(providers.filter((p) => p.enabled).map((p) => p.id)).toEqual([
      'chatgpt',
      'claude',
      'gemini',
      'deepseek'
    ])

    const qwen = repo.updateProvider({ id: 'qwen', enabled: true })
    expect(qwen?.enabled).toBe(true)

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
    expect(summary.totalInteractions).toBe(0)

    repo.recordProviderUsage('chatgpt', 'open', 0)
    repo.recordProviderUsage('deepseek', 'broadcast', 150)
    repo.recordProviderUsage('deepseek', 'judge', 280)
    repo.recordProviderUsage('claude', 'broadcast', 120)

    const after = repo.getDashboardSummary()
    expect(after.totalInteractions).toBe(4)
    expect(after.totalOpens).toBe(1)
    expect(after.totalBroadcasts).toBe(3)
    expect(after.totalEstimatedTokens).toBe(550)
    expect(after.providerUsage[0].providerId).toBe('deepseek')
    expect(after.providerUsage[0].estimatedTokens).toBe(430)
  })

  it('strips secure_secrets from SQLite backups (Splinter #6)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'simbiosis-sec-'))
    try {
      const dbFile = join(dir, 'live.db')
      const db = initDatabase(dbFile)
      const repo = new SimbiosisRepository(db, testCipher)
      repo.saveGitHubToken('ghp_never_leak_into_backup_12345')

      const backupPath = await backupDatabase(join(dir, 'backups'))
      const verifyDb = new Database(backupPath, { readonly: true })
      const count = (
        verifyDb.prepare('SELECT COUNT(*) as c FROM secure_secrets').get() as { c: number }
      ).c
      verifyDb.close()
      expect(count).toBe(0)
    } finally {
      closeDatabase()
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
