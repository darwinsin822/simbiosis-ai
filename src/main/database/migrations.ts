import type Database from 'better-sqlite3'
import { AI_PROVIDERS, APP_DEFAULT_SETTINGS } from '@shared/constants/providers'

interface Migration {
  version: number
  name: string
  up: (db: Database.Database) => void
}

const ALL_PROVIDER_IDS_SQL = AI_PROVIDERS.map((p) => `'${p.id}'`).join(', ')

const INITIAL_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS ai_providers (
  id TEXT PRIMARY KEY CHECK (id IN (${ALL_PROVIDER_IDS_SQL})),
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  partition TEXT NOT NULL UNIQUE,
  enabled INTEGER NOT NULL DEFAULT 1,
  display_order INTEGER NOT NULL DEFAULT 0,
  last_opened_at TEXT,
  prefer_external INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS browser_sessions (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  partition TEXT NOT NULL,
  last_url TEXT,
  last_title TEXT,
  status TEXT NOT NULL DEFAULT 'idle',
  updated_at TEXT NOT NULL,
  FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS secure_secrets (
  key TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  is_encrypted INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at DESC);
`

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'minimalist_core_schema',
    up: (db) => {
      db.exec(INITIAL_SCHEMA_SQL)

      const now = new Date().toISOString()
      const insertProvider = db.prepare(`
        INSERT OR IGNORE INTO ai_providers (id, name, url, partition, enabled, display_order, last_opened_at, prefer_external)
        VALUES (?, ?, ?, ?, ?, ?, NULL, 0)
      `)
      AI_PROVIDERS.forEach((p, index) => {
        insertProvider.run(p.id, p.name, p.url, p.partition, p.defaultEnabled ? 1 : 0, index)
      })

      const insertSession = db.prepare(`
        INSERT OR IGNORE INTO browser_sessions (id, provider_id, partition, last_url, last_title, status, updated_at)
        VALUES (?, ?, ?, ?, ?, 'idle', ?)
      `)
      AI_PROVIDERS.forEach((p) => {
        insertSession.run(`session-${p.id}`, p.id, p.partition, p.url, p.name, now)
      })

      const insertSetting = db.prepare(`
        INSERT OR IGNORE INTO app_settings (key, value, updated_at)
        VALUES (?, ?, ?)
      `)
      for (const [key, value] of Object.entries(APP_DEFAULT_SETTINGS)) {
        insertSetting.run(key, JSON.stringify(value), now)
      }
    }
  },
  {
    version: 4,
    name: 'ensure_secure_secrets_table',
    up: (db) => {
      // Safe upgrade for existing databases created on earlier v1/v2/v3 schemas
      db.exec(`
        CREATE TABLE IF NOT EXISTS secure_secrets (
          key TEXT PRIMARY KEY,
          payload TEXT NOT NULL,
          is_encrypted INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL
        );
      `)
    }
  },
  {
    version: 5,
    name: 'expand_ai_providers_catalog',
    up: (db) => {
      // Recreate ai_providers with expanded CHECK constraint while keeping existing rows intact
      db.pragma('foreign_keys = OFF')
      try {
        db.exec(`
          CREATE TABLE IF NOT EXISTS ai_providers_new (
            id TEXT PRIMARY KEY CHECK (id IN (${ALL_PROVIDER_IDS_SQL})),
            name TEXT NOT NULL,
            url TEXT NOT NULL,
            partition TEXT NOT NULL UNIQUE,
            enabled INTEGER NOT NULL DEFAULT 1,
            display_order INTEGER NOT NULL DEFAULT 0,
            last_opened_at TEXT,
            prefer_external INTEGER NOT NULL DEFAULT 0
          );
          INSERT OR IGNORE INTO ai_providers_new (id, name, url, partition, enabled, display_order, last_opened_at, prefer_external)
          SELECT id, name, url, partition, enabled, display_order, last_opened_at, prefer_external FROM ai_providers;
          DROP TABLE ai_providers;
          ALTER TABLE ai_providers_new RENAME TO ai_providers;
        `)

        const now = new Date().toISOString()
        const insertProvider = db.prepare(`
          INSERT OR IGNORE INTO ai_providers (id, name, url, partition, enabled, display_order, last_opened_at, prefer_external)
          VALUES (?, ?, ?, ?, ?, ?, NULL, 0)
        `)
        const insertSession = db.prepare(`
          INSERT OR IGNORE INTO browser_sessions (id, provider_id, partition, last_url, last_title, status, updated_at)
          VALUES (?, ?, ?, ?, ?, 'idle', ?)
        `)
        AI_PROVIDERS.forEach((p, index) => {
          insertProvider.run(p.id, p.name, p.url, p.partition, p.defaultEnabled ? 1 : 0, index)
          insertSession.run(`session-${p.id}`, p.id, p.partition, p.url, p.name, now)
        })
      } finally {
        db.pragma('foreign_keys = ON')
      }
    }
  },
  {
    version: 6,
    name: 'provider_usage_metrics',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS provider_usage_events (
          id TEXT PRIMARY KEY,
          provider_id TEXT NOT NULL,
          event_type TEXT NOT NULL CHECK (event_type IN ('open', 'broadcast', 'judge')),
          estimated_tokens INTEGER NOT NULL DEFAULT 0 CHECK (estimated_tokens >= 0),
          created_at TEXT NOT NULL,
          FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_usage_provider ON provider_usage_events(provider_id);
        CREATE INDEX IF NOT EXISTS idx_usage_created ON provider_usage_events(created_at DESC);
      `)
    }
  }
]

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `)

  const getApplied = db.prepare('SELECT version FROM schema_migrations')
  const appliedVersions = new Set(
    (getApplied.all() as Array<{ version: number }>).map((r) => r.version)
  )

  const recordMigration = db.prepare(
    'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
  )

  const applyTx = db.transaction((migration: Migration) => {
    migration.up(db)
    recordMigration.run(migration.version, migration.name, new Date().toISOString())
  })

  for (const migration of MIGRATIONS) {
    if (!appliedVersions.has(migration.version)) {
      applyTx(migration)
    }
  }
}
