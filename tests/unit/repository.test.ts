import { describe, expect, it, afterEach } from 'vitest'
import { closeDatabase, initDatabase } from '@main/database/db'
import { SimbiosisRepository } from '@main/database/repository'

describe('SQLite repository (in-memory)', () => {
  afterEach(() => {
    closeDatabase()
  })

  it('seeds the 4 AI providers and default settings on initialization', () => {
    const db = initDatabase(':memory:')
    const repo = new SimbiosisRepository(db)

    const providers = repo.listProviders()
    expect(providers).toHaveLength(4)
    expect(providers.map((p) => p.id)).toEqual(['chatgpt', 'claude', 'gemini', 'deepseek'])

    const settings = repo.getSettings()
    expect(settings.defaultWorkspaceMode).toBe('single')
    expect(settings.opencodeServerUrl).toBe('http://127.0.0.1:4096')
  })

  it('performs full CRUD for projects, tasks, notes, decisions and prompts', () => {
    const db = initDatabase(':memory:')
    const repo = new SimbiosisRepository(db)

    const project = repo.createProject({
      name: 'SIMBIOSIS Core',
      description: 'Descripción de prueba',
      objectives: 'Objetivo 1'
    })
    expect(project.id).toBeTruthy()
    expect(repo.listProjects()).toHaveLength(1)

    const copy = repo.duplicateProject(project.id)
    expect(copy?.name).toBe('SIMBIOSIS Core (copia)')

    const archived = repo.archiveProject(copy!.id)
    expect(archived?.status).toBe('archivado')
    expect(repo.listProjects(false)).toHaveLength(1)

    const task = repo.createTask({
      projectId: project.id,
      title: 'Implementar pruebas',
      priority: 'alta',
      assignedProvider: 'chatgpt'
    })
    expect(task.status).toBe('pendiente')

    const updatedTask = repo.updateTask({ id: task.id, status: 'completada' })
    expect(updatedTask?.status).toBe('completada')

    const note = repo.createNote({ projectId: project.id, title: 'Nota 1', content: 'Contenido' })
    expect(repo.listNotes(project.id)).toHaveLength(1)
    expect(repo.updateNote({ id: note.id, content: 'Actualizado' })?.content).toBe('Actualizado')

    repo.createDecision({
      projectId: project.id,
      title: 'Usar WebContentsView',
      rationale: 'Aislamiento superior frente a iframes',
      outcome: 'Aprobado'
    })
    expect(repo.listDecisions(project.id)).toHaveLength(1)

    const prompt = repo.createPrompt({
      projectId: project.id,
      title: 'Revisión técnica',
      category: 'Arquitectura de software',
      content: 'Revisa este módulo'
    })
    const dupPrompt = repo.duplicatePrompt(prompt.id)
    expect(dupPrompt?.title).toBe('Revisión técnica (copia)')

    const summary = repo.getDashboardSummary()
    expect(summary.totalProjects).toBe(1)
    expect(summary.totalTasks).toBe(1)
    expect(summary.completedTasks).toBe(1)
    expect(summary.totalPrompts).toBe(2)

    expect(repo.deleteProject(project.id)).toBe(true)
    expect(repo.listNotes(project.id)).toHaveLength(0)
    expect(repo.listDecisions(project.id)).toHaveLength(0)
    // Task survives with project_id = NULL
    expect(repo.listTasks()[0].projectId).toBeNull()
  })
})
