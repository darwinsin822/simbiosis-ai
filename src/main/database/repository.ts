import { randomUUID } from 'crypto'
import { safeStorage } from 'electron'
import type Database from 'better-sqlite3'
import { AI_PROVIDER_MAP, APP_DEFAULT_SETTINGS } from '@shared/constants/providers'
import type {
  ActivityLog,
  AIProviderId,
  AIProviderRecord,
  AppSettings,
  DashboardSummary,
  ProviderUsageStat
} from '@shared/types'

export interface SecretCipher {
  encrypt: (plain: string) => { payload: string; encrypted: boolean }
  decrypt: (payload: string, encrypted: boolean) => string
}

function createElectronCipher(): SecretCipher {
  const assertKeyringReady = () => {
    if (!safeStorage?.isEncryptionAvailable()) {
      throw new Error(
        'El cifrado del sistema operativo (keyring) no está disponible. Usa `gh auth login` en tu terminal o activa gnome-keyring/kwallet para guardar tokens de forma segura.'
      )
    }
    if (typeof safeStorage.getSelectedStorageBackend === 'function') {
      const backend = safeStorage.getSelectedStorageBackend()
      if (backend === 'basic_text') {
        throw new Error(
          'El backend `basic_text` no es seguro (clave fija). Usa `gh auth login` o habilita gnome-keyring/kwallet en Linux.'
        )
      }
    }
  }

  return {
    encrypt: (plain: string) => {
      assertKeyringReady()
      return {
        payload: safeStorage.encryptString(plain).toString('base64'),
        encrypted: true
      }
    },
    decrypt: (payload: string, encrypted: boolean) => {
      if (!encrypted) {
        throw new Error('Se rechazó un secreto almacenado sin cifrar.')
      }
      assertKeyringReady()
      return safeStorage.decryptString(Buffer.from(payload, 'base64'))
    }
  }
}

export function maskSecret(raw: string | null | undefined): string {
  if (!raw) return ''
  const trimmed = raw.trim()
  if (trimmed.length <= 8) return '••••••••'
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`
}

function nowIso(): string {
  return new Date().toISOString()
}

export class SimbiosisRepository {
  constructor(
    private readonly db: Database.Database,
    private readonly cipher: SecretCipher = createElectronCipher()
  ) {}

  // Activity log
  logActivity(entityType: string, entityId: string | null, action: string, summary: string): void {
    this.db
      .prepare(
        `INSERT INTO activity_logs (id, entity_type, entity_id, action, summary, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(randomUUID(), entityType, entityId, action, summary, nowIso())
  }

  listActivity(limit = 20): ActivityLog[] {
    const rows = this.db
      .prepare(
        `SELECT id, entity_type, entity_id, action, summary, created_at
         FROM activity_logs
         ORDER BY created_at DESC
         LIMIT ?`
      )
      .all(limit) as Array<{
      id: string
      entity_type: string
      entity_id: string | null
      action: string
      summary: string
      created_at: string
    }>

    return rows.map((r) => ({
      id: r.id,
      entityType: r.entity_type,
      entityId: r.entity_id,
      action: r.action,
      summary: r.summary,
      createdAt: r.created_at
    }))
  }

  // AI Providers & browser sessions
  listProviders(): AIProviderRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM ai_providers ORDER BY display_order ASC')
      .all() as Array<Record<string, unknown>>
    return rows.map((r) => ({
      id: String(r.id) as AIProviderId,
      name: String(r.name),
      url: String(r.url),
      partition: String(r.partition),
      enabled: Boolean(r.enabled),
      displayOrder: Number(r.display_order ?? 0),
      lastOpenedAt: r.last_opened_at ? String(r.last_opened_at) : null,
      preferExternal: Boolean(r.prefer_external)
    }))
  }

  updateProvider(input: {
    id: AIProviderId
    enabled?: boolean
    preferExternal?: boolean
    lastOpenedAt?: string | null
  }): AIProviderRecord | null {
    const existing = this.listProviders().find((p) => p.id === input.id)
    if (!existing) return null
    this.db
      .prepare(
        `UPDATE ai_providers SET enabled = ?, prefer_external = ?, last_opened_at = ? WHERE id = ?`
      )
      .run(
        input.enabled !== undefined ? (input.enabled ? 1 : 0) : existing.enabled ? 1 : 0,
        input.preferExternal !== undefined
          ? input.preferExternal
            ? 1
            : 0
          : existing.preferExternal
            ? 1
            : 0,
        input.lastOpenedAt !== undefined ? input.lastOpenedAt : existing.lastOpenedAt,
        input.id
      )
    return this.listProviders().find((p) => p.id === input.id) ?? null
  }

  updateBrowserSession(providerId: AIProviderId, lastUrl: string, lastTitle: string, status: string): void {
    this.db
      .prepare(
        `UPDATE browser_sessions SET last_url = ?, last_title = ?, status = ?, updated_at = ? WHERE provider_id = ?`
      )
      .run(lastUrl, lastTitle, status, nowIso(), providerId)
  }

  // Settings
  getSettings(): AppSettings {
    const rows = this.db.prepare('SELECT key, value FROM app_settings').all() as Array<{
      key: string
      value: string
    }>
    const result: AppSettings = { ...APP_DEFAULT_SETTINGS }
    for (const row of rows) {
      try {
        if (row.key in result) {
          ;(result as unknown as Record<string, unknown>)[row.key] = JSON.parse(row.value)
        }
      } catch {
        // Keep default value
      }
    }
    return result
  }

  updateSettings(partial: Partial<AppSettings>): AppSettings {
    const now = nowIso()
    const upsert = this.db.prepare(`
      INSERT INTO app_settings (key, value, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `)
    const tx = this.db.transaction((entries: Array<[string, unknown]>) => {
      for (const [k, v] of entries) {
        if (v !== undefined) {
          upsert.run(k, JSON.stringify(v), now)
        }
      }
    })
    tx(Object.entries(partial))
    return this.getSettings()
  }

  // GitHub encrypted PAT storage
  saveGitHubToken(token: string): { hasToken: boolean; maskedToken: string } {
    const trimmed = token.trim()
    const { payload, encrypted } = this.cipher.encrypt(trimmed)
    this.db
      .prepare(
        `INSERT INTO secure_secrets (key, payload, is_encrypted, updated_at)
         VALUES ('github_token', ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET payload = excluded.payload, is_encrypted = excluded.is_encrypted, updated_at = excluded.updated_at`
      )
      .run(payload, encrypted ? 1 : 0, nowIso())
    this.logActivity('github', null, 'token_saved', 'Token de GitHub guardado')
    return { hasToken: true, maskedToken: maskSecret(trimmed) }
  }

  getGitHubToken(): string {
    const row = this.db
      .prepare("SELECT payload, is_encrypted FROM secure_secrets WHERE key = 'github_token'")
      .get() as { payload: string; is_encrypted: number } | undefined
    if (!row) return ''
    try {
      return this.cipher.decrypt(row.payload, Boolean(row.is_encrypted))
    } catch {
      return ''
    }
  }

  getGitHubTokenMeta(): { hasToken: boolean; maskedToken: string } {
    const raw = this.getGitHubToken()
    return { hasToken: Boolean(raw), maskedToken: maskSecret(raw) }
  }

  deleteGitHubToken(): void {
    this.db.prepare("DELETE FROM secure_secrets WHERE key = 'github_token'").run()
    this.logActivity('github', null, 'token_removed', 'Token de GitHub eliminado')
  }

  // Provider usage metrics (real events, zero fake data)
  recordProviderUsage(
    providerId: AIProviderId,
    eventType: 'open' | 'broadcast' | 'judge',
    estimatedTokens = 0
  ): void {
    const safeTokens = Math.max(0, Math.round(estimatedTokens))
    this.db
      .prepare(
        `INSERT INTO provider_usage_events (id, provider_id, event_type, estimated_tokens, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(randomUUID(), providerId, eventType, safeTokens, nowIso())
  }

  getProviderUsageStats(): ProviderUsageStat[] {
    const providers = this.listProviders()
    const rows = this.db
      .prepare(
        `SELECT
           provider_id,
           SUM(CASE WHEN event_type = 'open' THEN 1 ELSE 0 END) AS opens,
           SUM(CASE WHEN event_type = 'broadcast' THEN 1 ELSE 0 END) AS broadcasts,
           SUM(CASE WHEN event_type = 'judge' THEN 1 ELSE 0 END) AS judge_runs,
           COUNT(*) AS total_interactions,
           SUM(estimated_tokens) AS estimated_tokens,
           MAX(created_at) AS last_used_at
         FROM provider_usage_events
         GROUP BY provider_id`
      )
      .all() as Array<{
      provider_id: string
      opens: number
      broadcasts: number
      judge_runs: number
      total_interactions: number
      estimated_tokens: number
      last_used_at: string | null
    }>

    const byId = new Map(rows.map((r) => [r.provider_id, r]))
    return providers
      .map((p) => {
        const stat = byId.get(p.id)
        const def = AI_PROVIDER_MAP[p.id]
        return {
          providerId: p.id,
          name: p.name,
          shortLabel: def?.shortLabel ?? p.id.slice(0, 3).toUpperCase(),
          opens: Number(stat?.opens ?? 0),
          broadcasts: Number(stat?.broadcasts ?? 0),
          judgeRuns: Number(stat?.judge_runs ?? 0),
          totalInteractions: Number(stat?.total_interactions ?? 0),
          estimatedTokens: Number(stat?.estimated_tokens ?? 0),
          lastUsedAt: stat?.last_used_at ?? p.lastOpenedAt ?? null
        }
      })
      .sort(
        (a, b) =>
          b.totalInteractions - a.totalInteractions ||
          b.estimatedTokens - a.estimatedTokens
      )
  }

  // Dashboard summary
  getDashboardSummary(): DashboardSummary {
    const providerUsage = this.getProviderUsageStats()
    const totalInteractions = providerUsage.reduce((acc, s) => acc + s.totalInteractions, 0)
    const totalEstimatedTokens = providerUsage.reduce((acc, s) => acc + s.estimatedTokens, 0)
    const totalOpens = providerUsage.reduce((acc, s) => acc + s.opens, 0)
    const totalBroadcasts = providerUsage.reduce(
      (acc, s) => acc + s.broadcasts + s.judgeRuns,
      0
    )

    return {
      recentActivity: this.listActivity(10),
      providers: this.listProviders(),
      providerUsage,
      totalInteractions,
      totalEstimatedTokens,
      totalOpens,
      totalBroadcasts
    }
  }
}
