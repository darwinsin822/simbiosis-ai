import type Database from 'better-sqlite3'
import { AI_PROVIDERS, API_PROVIDER_DEFAULTS, APP_DEFAULT_SETTINGS } from '@shared/constants/providers'

interface Migration {
  version: number
  name: string
  up: (db: Database.Database) => void
}

const INITIAL_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  objectives TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'activo' CHECK (status IN ('activo', 'pausado', 'archivado', 'completado')),
  root_path TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_providers (
  id TEXT PRIMARY KEY CHECK (id IN ('chatgpt', 'claude', 'gemini', 'deepseek')),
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

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'media' CHECK (priority IN ('baja', 'media', 'alta', 'critica')),
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'en_progreso', 'en_revision', 'completada', 'cancelada')),
  assigned_provider TEXT,
  due_date TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
  FOREIGN KEY (assigned_provider) REFERENCES ai_providers(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  kind TEXT NOT NULL DEFAULT 'otro' CHECK (kind IN ('texto', 'markdown', 'pdf', 'imagen', 'codigo', 'nota', 'otro')),
  size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  is_readable_text INTEGER NOT NULL DEFAULT 0,
  category TEXT NOT NULL DEFAULT 'General',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS decisions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  title TEXT NOT NULL,
  rationale TEXT NOT NULL DEFAULT '',
  outcome TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS prompt_templates (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Programación',
  content TEXT NOT NULL DEFAULT '',
  last_result TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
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

CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_documents_project ON documents(project_id);
CREATE INDEX IF NOT EXISTS idx_notes_project ON notes(project_id);
CREATE INDEX IF NOT EXISTS idx_decisions_project ON decisions(project_id);
CREATE INDEX IF NOT EXISTS idx_prompts_project ON prompt_templates(project_id);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at DESC);
`

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema_and_seed',
    up: (db) => {
      db.exec(INITIAL_SCHEMA_SQL)

      const now = new Date().toISOString()
      const insertProvider = db.prepare(`
        INSERT OR IGNORE INTO ai_providers (id, name, url, partition, enabled, display_order, last_opened_at, prefer_external)
        VALUES (?, ?, ?, ?, 1, ?, NULL, 0)
      `)
      AI_PROVIDERS.forEach((p, index) => {
        insertProvider.run(p.id, p.name, p.url, p.partition, index)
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
    version: 2,
    name: 'api_configs_and_conversations',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS api_configs (
          provider_id TEXT PRIMARY KEY CHECK (provider_id IN ('chatgpt', 'claude', 'gemini', 'deepseek')),
          enabled INTEGER NOT NULL DEFAULT 1,
          api_key_encrypted TEXT,
          is_encrypted INTEGER NOT NULL DEFAULT 0,
          base_url TEXT NOT NULL,
          model TEXT NOT NULL,
          system_prompt TEXT NOT NULL DEFAULT '',
          temperature REAL NOT NULL DEFAULT 0.7,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS api_conversations (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          project_id TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS api_messages (
          id TEXT PRIMARY KEY,
          conversation_id TEXT NOT NULL,
          provider_id TEXT,
          role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
          content TEXT NOT NULL,
          model TEXT,
          latency_ms INTEGER,
          prompt_tokens INTEGER,
          completion_tokens INTEGER,
          error TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (conversation_id) REFERENCES api_conversations(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_api_messages_conv ON api_messages(conversation_id, created_at);
      `)

      const now = new Date().toISOString()
      const insertApiConfig = db.prepare(`
        INSERT OR IGNORE INTO api_configs (provider_id, enabled, api_key_encrypted, is_encrypted, base_url, model, system_prompt, temperature, updated_at)
        VALUES (?, 1, NULL, 0, ?, ?, '', 0.7, ?)
      `)
      for (const p of AI_PROVIDERS) {
        const def = API_PROVIDER_DEFAULTS[p.id]
        insertApiConfig.run(p.id, def.baseUrl, def.defaultModel, now)
      }

      db.prepare(`
        INSERT OR IGNORE INTO app_settings (key, value, updated_at)
        VALUES ('theme', ?, ?)
      `).run(JSON.stringify('white'), now)
    }
  },
  {
    version: 3,
    name: 'result_funnel_and_deepseek_harness',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS funnel_items (
          id TEXT PRIMARY KEY,
          project_id TEXT,
          source TEXT NOT NULL CHECK (source IN ('chatgpt', 'claude', 'gemini', 'deepseek', 'manual', 'clipboard')),
          source_url TEXT,
          title TEXT NOT NULL,
          content TEXT NOT NULL,
          content_sha256 TEXT NOT NULL,
          char_count INTEGER NOT NULL DEFAULT 0,
          estimated_tokens INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'en_cola' CHECK (status IN ('en_cola', 'procesado', 'descartado')),
          selected INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS funnel_runs (
          id TEXT PRIMARY KEY,
          project_id TEXT,
          mode TEXT NOT NULL,
          model TEXT NOT NULL,
          item_ids_json TEXT NOT NULL,
          instruction TEXT NOT NULL DEFAULT '',
          output TEXT NOT NULL DEFAULT '',
          latency_ms INTEGER,
          prompt_tokens INTEGER,
          completion_tokens INTEGER,
          error TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
        );

        CREATE INDEX IF NOT EXISTS idx_funnel_items_hash ON funnel_items(content_sha256);
        CREATE INDEX IF NOT EXISTS idx_funnel_items_created ON funnel_items(created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_funnel_runs_created ON funnel_runs(created_at DESC);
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
