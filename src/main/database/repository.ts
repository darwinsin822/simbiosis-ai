import { randomUUID } from 'crypto'
import type Database from 'better-sqlite3'
import { API_PROVIDER_DEFAULTS, APP_DEFAULT_SETTINGS } from '@shared/constants/providers'
import type {
  ActivityLog,
  AIProviderId,
  AIProviderRecord,
  ApiConversation,
  ApiMessage,
  ApiProviderConfig,
  AppSettings,
  DashboardSummary,
  Decision,
  DocumentKind,
  DocumentRecord,
  FunnelAddResult,
  FunnelItem,
  FunnelItemStatus,
  FunnelRun,
  FunnelSource,
  HarnessModeId,
  Note,
  Project,
  ProjectStatus,
  PromptCategory,
  PromptTemplate,
  Task,
  TaskPriority,
  TaskStatus
} from '@shared/types'
import { createElectronCipher, maskApiKey, type SecretCipher } from '../services/aiApiService'
import { computeContentHash, estimateTokens } from '../services/funnelHarness'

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

  listActivity(limit = 25): ActivityLog[] {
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

  // Projects
  private mapProject(row: Record<string, unknown>): Project {
    return {
      id: String(row.id),
      name: String(row.name),
      description: String(row.description ?? ''),
      objectives: String(row.objectives ?? ''),
      status: String(row.status) as ProjectStatus,
      rootPath: row.root_path ? String(row.root_path) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at)
    }
  }

  listProjects(includeArchived = true): Project[] {
    const rows = includeArchived
      ? this.db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all()
      : this.db
          .prepare("SELECT * FROM projects WHERE status != 'archivado' ORDER BY updated_at DESC")
          .all()
    return (rows as Array<Record<string, unknown>>).map((r) => this.mapProject(r))
  }

  getProject(id: string): Project | null {
    const row = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined
    return row ? this.mapProject(row) : null
  }

  createProject(input: {
    name: string
    description?: string
    objectives?: string
    status?: ProjectStatus
    rootPath?: string | null
  }): Project {
    const id = randomUUID()
    const now = nowIso()
    this.db
      .prepare(
        `INSERT INTO projects (id, name, description, objectives, status, root_path, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.name,
        input.description ?? '',
        input.objectives ?? '',
        input.status ?? 'activo',
        input.rootPath ?? null,
        now,
        now
      )
    this.logActivity('project', id, 'created', `Proyecto creado: ${input.name}`)
    return this.getProject(id)!
  }

  updateProject(input: {
    id: string
    name?: string
    description?: string
    objectives?: string
    status?: ProjectStatus
    rootPath?: string | null
  }): Project | null {
    const existing = this.getProject(input.id)
    if (!existing) return null
    const now = nowIso()
    this.db
      .prepare(
        `UPDATE projects
         SET name = ?, description = ?, objectives = ?, status = ?, root_path = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        input.name ?? existing.name,
        input.description ?? existing.description,
        input.objectives ?? existing.objectives,
        input.status ?? existing.status,
        input.rootPath !== undefined ? input.rootPath : existing.rootPath,
        now,
        input.id
      )
    this.logActivity('project', input.id, 'updated', `Proyecto actualizado: ${input.name ?? existing.name}`)
    return this.getProject(input.id)
  }

  archiveProject(id: string): Project | null {
    const existing = this.getProject(id)
    if (!existing) return null
    const nextStatus: ProjectStatus = existing.status === 'archivado' ? 'activo' : 'archivado'
    const updated = this.updateProject({ id, status: nextStatus })
    if (updated) {
      this.logActivity(
        'project',
        id,
        nextStatus === 'archivado' ? 'archived' : 'restored',
        nextStatus === 'archivado'
          ? `Proyecto archivado: ${existing.name}`
          : `Proyecto restaurado: ${existing.name}`
      )
    }
    return updated
  }

  duplicateProject(id: string): Project | null {
    const existing = this.getProject(id)
    if (!existing) return null
    return this.createProject({
      name: `${existing.name} (copia)`,
      description: existing.description,
      objectives: existing.objectives,
      status: 'activo',
      rootPath: existing.rootPath
    })
  }

  deleteProject(id: string): boolean {
    const existing = this.getProject(id)
    if (!existing) return false
    const result = this.db.prepare('DELETE FROM projects WHERE id = ?').run(id)
    if (result.changes > 0) {
      const settings = this.getSettings()
      if (settings.activeProjectId === id) {
        this.updateSettings({ activeProjectId: '' })
      }
      this.logActivity('project', id, 'deleted', `Proyecto eliminado: ${existing.name}`)
      return true
    }
    return false
  }

  // Notes
  listNotes(projectId: string): Note[] {
    const rows = this.db
      .prepare('SELECT * FROM notes WHERE project_id = ? ORDER BY updated_at DESC')
      .all(projectId) as Array<Record<string, unknown>>
    return rows.map((r) => ({
      id: String(r.id),
      projectId: String(r.project_id),
      title: String(r.title),
      content: String(r.content ?? ''),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at)
    }))
  }

  createNote(input: { projectId: string; title: string; content?: string }): Note {
    const id = randomUUID()
    const now = nowIso()
    this.db
      .prepare(
        `INSERT INTO notes (id, project_id, title, content, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, input.projectId, input.title, input.content ?? '', now, now)
    this.logActivity('note', id, 'created', `Nota creada: ${input.title}`)
    return {
      id,
      projectId: input.projectId,
      title: input.title,
      content: input.content ?? '',
      createdAt: now,
      updatedAt: now
    }
  }

  updateNote(input: { id: string; title?: string; content?: string }): Note | null {
    const existing = this.db.prepare('SELECT * FROM notes WHERE id = ?').get(input.id) as
      | Record<string, unknown>
      | undefined
    if (!existing) return null
    const now = nowIso()
    const title = input.title ?? String(existing.title)
    const content = input.content ?? String(existing.content ?? '')
    this.db
      .prepare('UPDATE notes SET title = ?, content = ?, updated_at = ? WHERE id = ?')
      .run(title, content, now, input.id)
    return {
      id: input.id,
      projectId: String(existing.project_id),
      title,
      content,
      createdAt: String(existing.created_at),
      updatedAt: now
    }
  }

  deleteNote(id: string): boolean {
    const res = this.db.prepare('DELETE FROM notes WHERE id = ?').run(id)
    return res.changes > 0
  }

  // Decisions
  listDecisions(projectId: string): Decision[] {
    const rows = this.db
      .prepare('SELECT * FROM decisions WHERE project_id = ? ORDER BY created_at DESC')
      .all(projectId) as Array<Record<string, unknown>>
    return rows.map((r) => ({
      id: String(r.id),
      projectId: String(r.project_id),
      title: String(r.title),
      rationale: String(r.rationale ?? ''),
      outcome: String(r.outcome ?? ''),
      createdAt: String(r.created_at)
    }))
  }

  createDecision(input: {
    projectId: string
    title: string
    rationale?: string
    outcome?: string
  }): Decision {
    const id = randomUUID()
    const now = nowIso()
    this.db
      .prepare(
        `INSERT INTO decisions (id, project_id, title, rationale, outcome, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, input.projectId, input.title, input.rationale ?? '', input.outcome ?? '', now)
    this.logActivity('decision', id, 'created', `Decisión registrada: ${input.title}`)
    return {
      id,
      projectId: input.projectId,
      title: input.title,
      rationale: input.rationale ?? '',
      outcome: input.outcome ?? '',
      createdAt: now
    }
  }

  deleteDecision(id: string): boolean {
    const res = this.db.prepare('DELETE FROM decisions WHERE id = ?').run(id)
    return res.changes > 0
  }

  // Tasks
  private mapTask(row: Record<string, unknown>): Task {
    return {
      id: String(row.id),
      projectId: row.project_id ? String(row.project_id) : null,
      title: String(row.title),
      description: String(row.description ?? ''),
      priority: String(row.priority) as TaskPriority,
      status: String(row.status) as TaskStatus,
      assignedProvider: row.assigned_provider ? (String(row.assigned_provider) as AIProviderId) : null,
      dueDate: row.due_date ? String(row.due_date) : null,
      notes: String(row.notes ?? ''),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at)
    }
  }

  listTasks(projectId?: string | null): Task[] {
    const rows = projectId
      ? this.db
          .prepare('SELECT * FROM tasks WHERE project_id = ? ORDER BY updated_at DESC')
          .all(projectId)
      : this.db.prepare('SELECT * FROM tasks ORDER BY updated_at DESC').all()
    return (rows as Array<Record<string, unknown>>).map((r) => this.mapTask(r))
  }

  createTask(input: {
    projectId?: string | null
    title: string
    description?: string
    priority?: TaskPriority
    status?: TaskStatus
    assignedProvider?: AIProviderId | null
    dueDate?: string | null
    notes?: string
  }): Task {
    const id = randomUUID()
    const now = nowIso()
    this.db
      .prepare(
        `INSERT INTO tasks (id, project_id, title, description, priority, status, assigned_provider, due_date, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.projectId ?? null,
        input.title,
        input.description ?? '',
        input.priority ?? 'media',
        input.status ?? 'pendiente',
        input.assignedProvider ?? null,
        input.dueDate ?? null,
        input.notes ?? '',
        now,
        now
      )
    this.logActivity('task', id, 'created', `Tarea creada: ${input.title}`)
    const row = this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as Record<string, unknown>
    return this.mapTask(row)
  }

  updateTask(input: {
    id: string
    projectId?: string | null
    title?: string
    description?: string
    priority?: TaskPriority
    status?: TaskStatus
    assignedProvider?: AIProviderId | null
    dueDate?: string | null
    notes?: string
  }): Task | null {
    const row = this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(input.id) as
      | Record<string, unknown>
      | undefined
    if (!row) return null
    const existing = this.mapTask(row)
    const now = nowIso()
    this.db
      .prepare(
        `UPDATE tasks
         SET project_id = ?, title = ?, description = ?, priority = ?, status = ?, assigned_provider = ?, due_date = ?, notes = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        input.projectId !== undefined ? input.projectId : existing.projectId,
        input.title ?? existing.title,
        input.description ?? existing.description,
        input.priority ?? existing.priority,
        input.status ?? existing.status,
        input.assignedProvider !== undefined ? input.assignedProvider : existing.assignedProvider,
        input.dueDate !== undefined ? input.dueDate : existing.dueDate,
        input.notes ?? existing.notes,
        now,
        input.id
      )
    if (input.status && input.status !== existing.status) {
      this.logActivity('task', input.id, 'status_changed', `Tarea "${existing.title}" → ${input.status}`)
    }
    const updated = this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(input.id) as Record<string, unknown>
    return this.mapTask(updated)
  }

  deleteTask(id: string): boolean {
    const row = this.db.prepare('SELECT title FROM tasks WHERE id = ?').get(id) as
      | { title: string }
      | undefined
    if (!row) return false
    const res = this.db.prepare('DELETE FROM tasks WHERE id = ?').run(id)
    if (res.changes > 0) {
      this.logActivity('task', id, 'deleted', `Tarea eliminada: ${row.title}`)
      return true
    }
    return false
  }

  // Documents
  private mapDocument(row: Record<string, unknown>): DocumentRecord {
    return {
      id: String(row.id),
      projectId: row.project_id ? String(row.project_id) : null,
      name: String(row.name),
      filePath: String(row.file_path),
      mimeType: String(row.mime_type),
      kind: String(row.kind) as DocumentKind,
      sizeBytes: Number(row.size_bytes ?? 0),
      isReadableText: Boolean(row.is_readable_text),
      category: String(row.category ?? 'General'),
      notes: String(row.notes ?? ''),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at)
    }
  }

  listDocuments(projectId?: string | null): DocumentRecord[] {
    const rows = projectId
      ? this.db
          .prepare('SELECT * FROM documents WHERE project_id = ? ORDER BY created_at DESC')
          .all(projectId)
      : this.db.prepare('SELECT * FROM documents ORDER BY created_at DESC').all()
    return (rows as Array<Record<string, unknown>>).map((r) => this.mapDocument(r))
  }

  getDocument(id: string): DocumentRecord | null {
    const row = this.db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined
    return row ? this.mapDocument(row) : null
  }

  createDocument(input: {
    projectId?: string | null
    name: string
    filePath: string
    mimeType: string
    kind: DocumentKind
    sizeBytes: number
    isReadableText: boolean
    category?: string
    notes?: string
  }): DocumentRecord {
    const id = randomUUID()
    const now = nowIso()
    this.db
      .prepare(
        `INSERT INTO documents (id, project_id, name, file_path, mime_type, kind, size_bytes, is_readable_text, category, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.projectId ?? null,
        input.name,
        input.filePath,
        input.mimeType,
        input.kind,
        input.sizeBytes,
        input.isReadableText ? 1 : 0,
        input.category ?? 'General',
        input.notes ?? '',
        now,
        now
      )
    this.logActivity('document', id, 'imported', `Documento añadido: ${input.name}`)
    return this.getDocument(id)!
  }

  updateDocument(input: {
    id: string
    projectId?: string | null
    category?: string
    notes?: string
  }): DocumentRecord | null {
    const existing = this.getDocument(input.id)
    if (!existing) return null
    const now = nowIso()
    this.db
      .prepare(
        `UPDATE documents SET project_id = ?, category = ?, notes = ?, updated_at = ? WHERE id = ?`
      )
      .run(
        input.projectId !== undefined ? input.projectId : existing.projectId,
        input.category ?? existing.category,
        input.notes ?? existing.notes,
        now,
        input.id
      )
    return this.getDocument(input.id)
  }

  deleteDocument(id: string): boolean {
    const existing = this.getDocument(id)
    if (!existing) return false
    const res = this.db.prepare('DELETE FROM documents WHERE id = ?').run(id)
    if (res.changes > 0) {
      this.logActivity('document', id, 'deleted', `Documento retirado de la biblioteca: ${existing.name}`)
      return true
    }
    return false
  }

  // Prompt templates
  private mapPrompt(row: Record<string, unknown>): PromptTemplate {
    return {
      id: String(row.id),
      projectId: row.project_id ? String(row.project_id) : null,
      title: String(row.title),
      category: String(row.category) as PromptCategory,
      content: String(row.content ?? ''),
      lastResult: String(row.last_result ?? ''),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at)
    }
  }

  listPrompts(projectId?: string | null): PromptTemplate[] {
    const rows = projectId
      ? this.db
          .prepare('SELECT * FROM prompt_templates WHERE project_id = ? ORDER BY updated_at DESC')
          .all(projectId)
      : this.db.prepare('SELECT * FROM prompt_templates ORDER BY updated_at DESC').all()
    return (rows as Array<Record<string, unknown>>).map((r) => this.mapPrompt(r))
  }

  createPrompt(input: {
    projectId?: string | null
    title: string
    category: PromptCategory
    content: string
    lastResult?: string
  }): PromptTemplate {
    const id = randomUUID()
    const now = nowIso()
    this.db
      .prepare(
        `INSERT INTO prompt_templates (id, project_id, title, category, content, last_result, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.projectId ?? null,
        input.title,
        input.category,
        input.content,
        input.lastResult ?? '',
        now,
        now
      )
    this.logActivity('prompt', id, 'created', `Plantilla creada: ${input.title}`)
    const row = this.db
      .prepare('SELECT * FROM prompt_templates WHERE id = ?')
      .get(id) as Record<string, unknown>
    return this.mapPrompt(row)
  }

  updatePrompt(input: {
    id: string
    projectId?: string | null
    title?: string
    category?: PromptCategory
    content?: string
    lastResult?: string
  }): PromptTemplate | null {
    const row = this.db.prepare('SELECT * FROM prompt_templates WHERE id = ?').get(input.id) as
      | Record<string, unknown>
      | undefined
    if (!row) return null
    const existing = this.mapPrompt(row)
    const now = nowIso()
    this.db
      .prepare(
        `UPDATE prompt_templates
         SET project_id = ?, title = ?, category = ?, content = ?, last_result = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        input.projectId !== undefined ? input.projectId : existing.projectId,
        input.title ?? existing.title,
        input.category ?? existing.category,
        input.content ?? existing.content,
        input.lastResult ?? existing.lastResult,
        now,
        input.id
      )
    const updated = this.db
      .prepare('SELECT * FROM prompt_templates WHERE id = ?')
      .get(input.id) as Record<string, unknown>
    return this.mapPrompt(updated)
  }

  duplicatePrompt(id: string): PromptTemplate | null {
    const row = this.db.prepare('SELECT * FROM prompt_templates WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined
    if (!row) return null
    const existing = this.mapPrompt(row)
    return this.createPrompt({
      projectId: existing.projectId,
      title: `${existing.title} (copia)`,
      category: existing.category,
      content: existing.content,
      lastResult: ''
    })
  }

  deletePrompt(id: string): boolean {
    const res = this.db.prepare('DELETE FROM prompt_templates WHERE id = ?').run(id)
    return res.changes > 0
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
        // Keep default value if setting JSON is corrupted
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

  // Dashboard summary
  getDashboardSummary(): DashboardSummary {
    const settings = this.getSettings()
    const activeProject = settings.activeProjectId ? this.getProject(settings.activeProjectId) : null
    const recentProjects = this.listProjects(false).slice(0, 5)
    const pendingTasks = (
      this.db
        .prepare(
          `SELECT * FROM tasks WHERE status IN ('pendiente', 'en_progreso', 'en_revision') ORDER BY updated_at DESC LIMIT 8`
        )
        .all() as Array<Record<string, unknown>>
    ).map((r) => this.mapTask(r))

    const totalProjects = (
      this.db.prepare("SELECT COUNT(*) as c FROM projects WHERE status != 'archivado'").get() as {
        c: number
      }
    ).c
    const totalTasks = (this.db.prepare('SELECT COUNT(*) as c FROM tasks').get() as { c: number }).c
    const completedTasks = (
      this.db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status = 'completada'").get() as {
        c: number
      }
    ).c
    const totalDocuments = (
      this.db.prepare('SELECT COUNT(*) as c FROM documents').get() as { c: number }
    ).c
    const totalPrompts = (
      this.db.prepare('SELECT COUNT(*) as c FROM prompt_templates').get() as { c: number }
    ).c

    return {
      activeProject,
      recentProjects,
      pendingTasks,
      totalProjects,
      totalTasks,
      completedTasks,
      totalDocuments,
      totalPrompts,
      recentActivity: this.listActivity(12),
      providers: this.listProviders()
    }
  }

  // API provider configs (encrypted keys stay strictly in main process)
  private decryptStoredKey(row: Record<string, unknown>): string {
    if (!row.api_key_encrypted) return ''
    try {
      return this.cipher.decrypt(String(row.api_key_encrypted), Boolean(row.is_encrypted))
    } catch {
      return ''
    }
  }

  private mapApiConfig(row: Record<string, unknown>): ApiProviderConfig {
    const rawKey = this.decryptStoredKey(row)
    return {
      providerId: String(row.provider_id) as AIProviderId,
      enabled: Boolean(row.enabled),
      hasKey: Boolean(rawKey),
      maskedKey: maskApiKey(rawKey),
      encrypted: Boolean(row.is_encrypted),
      baseUrl: String(row.base_url),
      model: String(row.model),
      systemPrompt: String(row.system_prompt ?? ''),
      temperature: Number(row.temperature ?? 0.7),
      updatedAt: String(row.updated_at)
    }
  }

  listApiConfigs(): ApiProviderConfig[] {
    const rows = this.db
      .prepare('SELECT * FROM api_configs ORDER BY provider_id ASC')
      .all() as Array<Record<string, unknown>>
    const order: Record<string, number> = { deepseek: 0, chatgpt: 1, claude: 2, gemini: 3 }
    return rows
      .map((r) => this.mapApiConfig(r))
      .sort((a, b) => (order[a.providerId] ?? 9) - (order[b.providerId] ?? 9))
  }

  getApiConfigWithSecret(providerId: AIProviderId): {
    config: ApiProviderConfig
    apiKey: string
  } {
    const row = this.db
      .prepare('SELECT * FROM api_configs WHERE provider_id = ?')
      .get(providerId) as Record<string, unknown> | undefined
    if (!row) {
      const def = API_PROVIDER_DEFAULTS[providerId]
      return {
        config: {
          providerId,
          enabled: true,
          hasKey: false,
          maskedKey: '',
          encrypted: false,
          baseUrl: def.baseUrl,
          model: def.defaultModel,
          systemPrompt: '',
          temperature: 0.7,
          updatedAt: nowIso()
        },
        apiKey: ''
      }
    }
    return {
      config: this.mapApiConfig(row),
      apiKey: this.decryptStoredKey(row)
    }
  }

  saveApiConfig(input: {
    providerId: AIProviderId
    apiKey?: string
    baseUrl: string
    model: string
    systemPrompt?: string
    temperature?: number
    enabled?: boolean
  }): ApiProviderConfig {
    const existing = this.db
      .prepare('SELECT * FROM api_configs WHERE provider_id = ?')
      .get(input.providerId) as Record<string, unknown> | undefined

    let encodedKey = existing?.api_key_encrypted ? String(existing.api_key_encrypted) : null
    let isEncrypted = existing?.is_encrypted ? Number(existing.is_encrypted) : 0

    if (input.apiKey !== undefined && input.apiKey.trim() !== '') {
      const result = this.cipher.encrypt(input.apiKey.trim())
      encodedKey = result.payload
      isEncrypted = result.encrypted ? 1 : 0
    }

    const now = nowIso()
    this.db
      .prepare(
        `INSERT INTO api_configs (provider_id, enabled, api_key_encrypted, is_encrypted, base_url, model, system_prompt, temperature, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(provider_id) DO UPDATE SET
           enabled = excluded.enabled,
           api_key_encrypted = excluded.api_key_encrypted,
           is_encrypted = excluded.is_encrypted,
           base_url = excluded.base_url,
           model = excluded.model,
           system_prompt = excluded.system_prompt,
           temperature = excluded.temperature,
           updated_at = excluded.updated_at`
      )
      .run(
        input.providerId,
        input.enabled === false ? 0 : 1,
        encodedKey,
        isEncrypted,
        input.baseUrl.trim(),
        input.model.trim(),
        input.systemPrompt ?? '',
        input.temperature ?? 0.7,
        now
      )

    this.logActivity(
      'api',
      input.providerId,
      'updated',
      `Configuración API actualizada: ${API_PROVIDER_DEFAULTS[input.providerId].name}`
    )
    return this.getApiConfigWithSecret(input.providerId).config
  }

  deleteApiKey(providerId: AIProviderId): ApiProviderConfig {
    this.db
      .prepare(
        `UPDATE api_configs SET api_key_encrypted = NULL, is_encrypted = 0, updated_at = ? WHERE provider_id = ?`
      )
      .run(nowIso(), providerId)
    this.logActivity(
      'api',
      providerId,
      'key_removed',
      `API key eliminada: ${API_PROVIDER_DEFAULTS[providerId].name}`
    )
    return this.getApiConfigWithSecret(providerId).config
  }

  // API Conversations & Messages
  listApiConversations(): ApiConversation[] {
    const rows = this.db
      .prepare('SELECT * FROM api_conversations ORDER BY updated_at DESC')
      .all() as Array<Record<string, unknown>>
    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      projectId: r.project_id ? String(r.project_id) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at)
    }))
  }

  createApiConversation(input: { title: string; projectId?: string | null }): ApiConversation {
    const id = randomUUID()
    const now = nowIso()
    this.db
      .prepare(
        `INSERT INTO api_conversations (id, title, project_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(id, input.title, input.projectId ?? null, now, now)
    return {
      id,
      title: input.title,
      projectId: input.projectId ?? null,
      createdAt: now,
      updatedAt: now
    }
  }

  deleteApiConversation(id: string): boolean {
    const res = this.db.prepare('DELETE FROM api_conversations WHERE id = ?').run(id)
    return res.changes > 0
  }

  private mapApiMessage(row: Record<string, unknown>): ApiMessage {
    return {
      id: String(row.id),
      conversationId: String(row.conversation_id),
      providerId: row.provider_id ? (String(row.provider_id) as AIProviderId) : null,
      role: String(row.role) as ApiMessage['role'],
      content: String(row.content),
      model: row.model ? String(row.model) : null,
      latencyMs: row.latency_ms !== null && row.latency_ms !== undefined ? Number(row.latency_ms) : null,
      promptTokens:
        row.prompt_tokens !== null && row.prompt_tokens !== undefined ? Number(row.prompt_tokens) : null,
      completionTokens:
        row.completion_tokens !== null && row.completion_tokens !== undefined
          ? Number(row.completion_tokens)
          : null,
      error: row.error ? String(row.error) : null,
      createdAt: String(row.created_at)
    }
  }

  listApiMessages(conversationId: string): ApiMessage[] {
    const rows = this.db
      .prepare('SELECT * FROM api_messages WHERE conversation_id = ? ORDER BY created_at ASC')
      .all(conversationId) as Array<Record<string, unknown>>
    return rows.map((r) => this.mapApiMessage(r))
  }

  addApiMessage(input: {
    conversationId: string
    providerId?: AIProviderId | null
    role: ApiMessage['role']
    content: string
    model?: string | null
    latencyMs?: number | null
    promptTokens?: number | null
    completionTokens?: number | null
    error?: string | null
  }): ApiMessage {
    const id = randomUUID()
    const now = nowIso()
    this.db
      .prepare(
        `INSERT INTO api_messages (id, conversation_id, provider_id, role, content, model, latency_ms, prompt_tokens, completion_tokens, error, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.conversationId,
        input.providerId ?? null,
        input.role,
        input.content,
        input.model ?? null,
        input.latencyMs ?? null,
        input.promptTokens ?? null,
        input.completionTokens ?? null,
        input.error ?? null,
        now
      )
    this.db
      .prepare('UPDATE api_conversations SET updated_at = ? WHERE id = ?')
      .run(now, input.conversationId)
    return {
      id,
      conversationId: input.conversationId,
      providerId: input.providerId ?? null,
      role: input.role,
      content: input.content,
      model: input.model ?? null,
      latencyMs: input.latencyMs ?? null,
      promptTokens: input.promptTokens ?? null,
      completionTokens: input.completionTokens ?? null,
      error: input.error ?? null,
      createdAt: now
    }
  }

  // Result Funnel items & DeepSeek harness runs
  private mapFunnelItem(row: Record<string, unknown>): FunnelItem {
    return {
      id: String(row.id),
      projectId: row.project_id ? String(row.project_id) : null,
      source: String(row.source) as FunnelSource,
      sourceUrl: row.source_url ? String(row.source_url) : null,
      title: String(row.title),
      content: String(row.content),
      contentSha256: String(row.content_sha256),
      charCount: Number(row.char_count ?? 0),
      estimatedTokens: Number(row.estimated_tokens ?? 0),
      status: String(row.status) as FunnelItemStatus,
      selected: Boolean(row.selected),
      createdAt: String(row.created_at)
    }
  }

  listFunnelItems(): FunnelItem[] {
    const rows = this.db
      .prepare('SELECT * FROM funnel_items ORDER BY created_at DESC')
      .all() as Array<Record<string, unknown>>
    return rows.map((r) => this.mapFunnelItem(r))
  }

  getFunnelItemsByIds(ids: string[]): FunnelItem[] {
    if (ids.length === 0) return []
    const placeholders = ids.map(() => '?').join(', ')
    const rows = this.db
      .prepare(`SELECT * FROM funnel_items WHERE id IN (${placeholders}) ORDER BY created_at ASC`)
      .all(...ids) as Array<Record<string, unknown>>
    return rows.map((r) => this.mapFunnelItem(r))
  }

  addFunnelItem(input: {
    projectId?: string | null
    source: FunnelSource
    sourceUrl?: string | null
    title?: string
    content: string
  }): FunnelAddResult {
    const trimmed = input.content.trim()
    const hash = computeContentHash(trimmed)

    const existing = this.db
      .prepare("SELECT * FROM funnel_items WHERE content_sha256 = ? AND status != 'descartado' LIMIT 1")
      .get(hash) as Record<string, unknown> | undefined

    if (existing) {
      return { item: this.mapFunnelItem(existing), duplicate: true }
    }

    const id = randomUUID()
    const now = nowIso()
    const firstLine = trimmed.split('\n')[0]?.trim().slice(0, 64) || 'Resultado capturado'
    const title = input.title?.trim() || firstLine
    const charCount = trimmed.length
    const estimatedTokens = estimateTokens(trimmed)

    this.db
      .prepare(
        `INSERT INTO funnel_items (id, project_id, source, source_url, title, content, content_sha256, char_count, estimated_tokens, status, selected, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'en_cola', 1, ?)`
      )
      .run(
        id,
        input.projectId ?? null,
        input.source,
        input.sourceUrl ?? null,
        title,
        trimmed,
        hash,
        charCount,
        estimatedTokens,
        now
      )

    this.logActivity('funnel', id, 'captured', `Resultado añadido al embudo (${input.source})`)
    const row = this.db.prepare('SELECT * FROM funnel_items WHERE id = ?').get(id) as Record<
      string,
      unknown
    >
    return { item: this.mapFunnelItem(row), duplicate: false }
  }

  updateFunnelItem(input: {
    id: string
    title?: string
    status?: FunnelItemStatus
    selected?: boolean
    projectId?: string | null
  }): FunnelItem | null {
    const row = this.db.prepare('SELECT * FROM funnel_items WHERE id = ?').get(input.id) as
      | Record<string, unknown>
      | undefined
    if (!row) return null
    const existing = this.mapFunnelItem(row)
    this.db
      .prepare(
        `UPDATE funnel_items SET title = ?, status = ?, selected = ?, project_id = ? WHERE id = ?`
      )
      .run(
        input.title ?? existing.title,
        input.status ?? existing.status,
        input.selected !== undefined ? (input.selected ? 1 : 0) : existing.selected ? 1 : 0,
        input.projectId !== undefined ? input.projectId : existing.projectId,
        input.id
      )
    const updated = this.db.prepare('SELECT * FROM funnel_items WHERE id = ?').get(input.id) as Record<
      string,
      unknown
    >
    return this.mapFunnelItem(updated)
  }

  deleteFunnelItem(id: string): boolean {
    return this.db.prepare('DELETE FROM funnel_items WHERE id = ?').run(id).changes > 0
  }

  clearFunnelItems(): number {
    return this.db.prepare('DELETE FROM funnel_items').run().changes
  }

  private mapFunnelRun(row: Record<string, unknown>): FunnelRun {
    let itemIds: string[] = []
    try {
      itemIds = JSON.parse(String(row.item_ids_json ?? '[]'))
    } catch {
      itemIds = []
    }
    return {
      id: String(row.id),
      projectId: row.project_id ? String(row.project_id) : null,
      mode: String(row.mode) as HarnessModeId,
      model: String(row.model),
      itemIds,
      instruction: String(row.instruction ?? ''),
      output: String(row.output ?? ''),
      latencyMs: row.latency_ms !== null && row.latency_ms !== undefined ? Number(row.latency_ms) : null,
      promptTokens:
        row.prompt_tokens !== null && row.prompt_tokens !== undefined ? Number(row.prompt_tokens) : null,
      completionTokens:
        row.completion_tokens !== null && row.completion_tokens !== undefined
          ? Number(row.completion_tokens)
          : null,
      error: row.error ? String(row.error) : null,
      createdAt: String(row.created_at)
    }
  }

  listFunnelRuns(): FunnelRun[] {
    const rows = this.db
      .prepare('SELECT * FROM funnel_runs ORDER BY created_at DESC LIMIT 50')
      .all() as Array<Record<string, unknown>>
    return rows.map((r) => this.mapFunnelRun(r))
  }

  createFunnelRun(input: {
    projectId?: string | null
    mode: HarnessModeId
    model: string
    itemIds: string[]
    instruction: string
    output: string
    latencyMs?: number | null
    promptTokens?: number | null
    completionTokens?: number | null
    error?: string | null
  }): FunnelRun {
    const id = randomUUID()
    const now = nowIso()
    this.db
      .prepare(
        `INSERT INTO funnel_runs (id, project_id, mode, model, item_ids_json, instruction, output, latency_ms, prompt_tokens, completion_tokens, error, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.projectId ?? null,
        input.mode,
        input.model,
        JSON.stringify(input.itemIds),
        input.instruction,
        input.output,
        input.latencyMs ?? null,
        input.promptTokens ?? null,
        input.completionTokens ?? null,
        input.error ?? null,
        now
      )
    if (!input.error && input.itemIds.length > 0) {
      const placeholders = input.itemIds.map(() => '?').join(', ')
      this.db
        .prepare(`UPDATE funnel_items SET status = 'procesado' WHERE id IN (${placeholders})`)
        .run(...input.itemIds)
    }
    this.logActivity(
      'funnel_run',
      id,
      input.error ? 'failed' : 'completed',
      input.error
        ? `Arnés DeepSeek falló (${input.mode})`
        : `Arnés DeepSeek ejecutado (${input.mode})`
    )
    const row = this.db.prepare('SELECT * FROM funnel_runs WHERE id = ?').get(id) as Record<
      string,
      unknown
    >
    return this.mapFunnelRun(row)
  }

  deleteFunnelRun(id: string): boolean {
    return this.db.prepare('DELETE FROM funnel_runs WHERE id = ?').run(id).changes > 0
  }
}
