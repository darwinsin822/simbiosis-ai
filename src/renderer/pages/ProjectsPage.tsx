import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Archive,
  Copy,
  FolderKanban,
  FolderOpen,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2
} from 'lucide-react'
import type { Decision, DocumentRecord, Note, Project, ProjectStatus, Task } from '@shared/types'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Textarea
} from '@renderer/components/ui/primitives'
import { useAppStore } from '@renderer/stores/useAppStore'
import { formatBytes, formatDateShort, formatDateTime } from '@renderer/utils/cn'

type DetailTab = 'resumen' | 'documentos' | 'tareas' | 'notas' | 'decisiones'

export function ProjectsPage(): React.ReactElement {
  const [searchParams, setSearchParams] = useSearchParams()
  const projects = useAppStore((s) => s.projects)
  const activeProjectId = useAppStore((s) => s.settings.activeProjectId)
  const refreshProjects = useAppStore((s) => s.refreshProjects)
  const refreshDashboard = useAppStore((s) => s.refreshDashboard)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const pushToast = useAppStore((s) => s.pushToast)

  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'todos' | ProjectStatus>('todos')
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('selected'))
  const [detailTab, setDetailTab] = useState<DetailTab>('resumen')

  // Create / edit modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Project | null>(null)
  const [form, setForm] = useState({
    name: '',
    description: '',
    objectives: '',
    status: 'activo' as ProjectStatus,
    rootPath: ''
  })

  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null)

  // Detail sub-entities
  const [notes, setNotes] = useState<Note[]>([])
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [documents, setDocuments] = useState<DocumentRecord[]>([])

  const [noteForm, setNoteForm] = useState({ title: '', content: '' })
  const [decisionForm, setDecisionForm] = useState({ title: '', rationale: '', outcome: '' })

  useEffect(() => {
    void refreshProjects()
  }, [refreshProjects])

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedId) ?? null,
    [projects, selectedId]
  )

  useEffect(() => {
    if (!selectedId) return
    void Promise.all([
      window.simbiosis.notes.list(selectedId),
      window.simbiosis.decisions.list(selectedId),
      window.simbiosis.tasks.list(selectedId),
      window.simbiosis.documents.list(selectedId)
    ]).then(([n, d, t, docs]) => {
      if (n.ok && n.data) setNotes(n.data)
      if (d.ok && d.data) setDecisions(d.data)
      if (t.ok && t.data) setTasks(t.data)
      if (docs.ok && docs.data) setDocuments(docs.data)
    })
  }, [selectedId])

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter !== 'todos' && p.status !== statusFilter) return false
      if (query.trim()) {
        const q = query.toLowerCase()
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.objectives.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [projects, query, statusFilter])

  const openCreateModal = () => {
    setEditing(null)
    setForm({ name: '', description: '', objectives: '', status: 'activo', rootPath: '' })
    setModalOpen(true)
  }

  const openEditModal = (project: Project) => {
    setEditing(project)
    setForm({
      name: project.name,
      description: project.description,
      objectives: project.objectives,
      status: project.status,
      rootPath: project.rootPath ?? ''
    })
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) return
    const payload = {
      name: form.name.trim(),
      description: form.description,
      objectives: form.objectives,
      status: form.status,
      rootPath: form.rootPath.trim() || null
    }
    const res = editing
      ? await window.simbiosis.projects.update({ id: editing.id, ...payload })
      : await window.simbiosis.projects.create(payload)

    if (res.ok && res.data) {
      await refreshProjects()
      await refreshDashboard()
      setModalOpen(false)
      if (!editing) {
        setSelectedId(res.data.id)
        if (!activeProjectId) {
          await updateSettings({ activeProjectId: res.data.id })
        }
      }
      pushToast(editing ? 'Proyecto actualizado' : 'Proyecto creado', 'success')
    } else {
      pushToast(res.error ?? 'Error al guardar el proyecto', 'error')
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    const res = await window.simbiosis.projects.delete(deleteTarget.id)
    if (res.ok) {
      if (selectedId === deleteTarget.id) {
        setSelectedId(null)
        setSearchParams({})
      }
      await refreshProjects()
      await refreshDashboard()
      pushToast('Proyecto eliminado', 'neutral')
    } else {
      pushToast(res.error ?? 'No se pudo eliminar', 'error')
    }
    setDeleteTarget(null)
  }

  const handleArchive = async (project: Project) => {
    const res = await window.simbiosis.projects.archive(project.id)
    if (res.ok) {
      await refreshProjects()
      await refreshDashboard()
      pushToast(project.status === 'archivado' ? 'Proyecto restaurado' : 'Proyecto archivado')
    }
  }

  const handleDuplicate = async (project: Project) => {
    const res = await window.simbiosis.projects.duplicate(project.id)
    if (res.ok && res.data) {
      await refreshProjects()
      await refreshDashboard()
      pushToast('Proyecto duplicado', 'success')
    }
  }

  const handlePickDirectory = async () => {
    const res = await window.simbiosis.dialog.selectDirectory()
    if (res.ok && res.data) {
      setForm((prev) => ({ ...prev, rootPath: res.data! }))
    }
  }

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProject || !noteForm.title.trim()) return
    const res = await window.simbiosis.notes.create({
      projectId: selectedProject.id,
      title: noteForm.title.trim(),
      content: noteForm.content
    })
    if (res.ok && res.data) {
      setNotes((prev) => [res.data!, ...prev])
      setNoteForm({ title: '', content: '' })
      pushToast('Nota guardada', 'success')
    }
  }

  const handleAddDecision = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProject || !decisionForm.title.trim()) return
    const res = await window.simbiosis.decisions.create({
      projectId: selectedProject.id,
      title: decisionForm.title.trim(),
      rationale: decisionForm.rationale,
      outcome: decisionForm.outcome
    })
    if (res.ok && res.data) {
      setDecisions((prev) => [res.data!, ...prev])
      setDecisionForm({ title: '', rationale: '', outcome: '' })
      pushToast('Decisión registrada', 'success')
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">Proyectos</h1>
          <p className="mt-1 text-sm text-[#737373]">
            Organiza tus iniciativas, objetivos, documentación, tareas, notas y decisiones.
          </p>
        </div>
        <Button variant="primary" onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Nuevo proyecto
        </Button>
      </header>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#737373]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar proyectos…"
              className="pl-8"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'todos' | ProjectStatus)}
            className="w-40"
          >
            <option value="todos">Todos los estados</option>
            <option value="activo">Activos</option>
            <option value="pausado">Pausados</option>
            <option value="completado">Completados</option>
            <option value="archivado">Archivados</option>
          </Select>
        </div>
        <div className="flex items-center rounded-md border border-[#E5E7EB] bg-[#F7F7F7] p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`rounded p-1.5 ${viewMode === 'cards' ? 'bg-white text-[#171717]' : 'text-[#737373]'}`}
            title="Vista de tarjetas"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`rounded p-1.5 ${viewMode === 'list' ? 'bg-white text-[#171717]' : 'text-[#737373]'}`}
            title="Vista de lista"
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main split */}
      {filteredProjects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="No hay proyectos para mostrar"
          description="Crea tu primer proyecto para comenzar a organizar tareas, documentos y prompts."
          action={
            <Button variant="primary" size="sm" onClick={openCreateModal}>
              <Plus className="h-3.5 w-3.5" />
              Crear proyecto
            </Button>
          }
        />
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project) => (
            <Card
              key={project.id}
              className={`cursor-pointer p-4 transition-colors ${
                selectedId === project.id ? 'border-[#171717]' : 'hover:border-[#D4D4D4]'
              }`}
              onClick={() => {
                setSelectedId(project.id)
                setSearchParams({ selected: project.id })
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="truncate text-sm font-semibold text-[#171717]">{project.name}</h3>
                <div className="flex items-center gap-1">
                  {activeProjectId === project.id ? <Badge tone="success">Activo</Badge> : null}
                  <Badge tone="neutral">{project.status}</Badge>
                </div>
              </div>
              <p className="mt-1.5 line-clamp-2 text-xs text-[#737373]">
                {project.description || 'Sin descripción.'}
              </p>
              <div className="mt-4 flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-[11px] text-[#737373]">
                <span>Actualizado {formatDateShort(project.updatedAt)}</span>
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <Button variant="ghost" size="icon" className="h-6 w-6" title="Editar" onClick={() => openEditModal(project)}>
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-6 w-6" title="Duplicar" onClick={() => void handleDuplicate(project)}>
                    <Copy className="h-3 w-3" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-6 w-6" title="Archivar / Restaurar" onClick={() => void handleArchive(project)}>
                    <Archive className="h-3 w-3" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-6 w-6" title="Eliminar" onClick={() => setDeleteTarget(project)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E7EB] bg-[#F7F7F7] text-xs text-[#737373]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Nombre</th>
                <th className="px-4 py-2.5 font-medium">Estado</th>
                <th className="px-4 py-2.5 font-medium">Ruta</th>
                <th className="px-4 py-2.5 font-medium">Actualizado</th>
                <th className="px-4 py-2.5 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredProjects.map((project) => (
                <tr
                  key={project.id}
                  onClick={() => {
                    setSelectedId(project.id)
                    setSearchParams({ selected: project.id })
                  }}
                  className="cursor-pointer hover:bg-[#F7F7F7]/60"
                >
                  <td className="px-4 py-2.5 font-medium text-[#171717]">{project.name}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone="neutral">{project.status}</Badge>
                  </td>
                  <td className="max-w-xs truncate px-4 py-2.5 text-xs text-[#737373]">
                    {project.rootPath ?? '—'}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-[#737373]">
                    {formatDateShort(project.updatedAt)}
                  </td>
                  <td className="px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditModal(project)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDeleteTarget(project)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Selected Project Detail */}
      {selectedProject ? (
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E7EB] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-[#171717]">{selectedProject.name}</h2>
                <Badge tone="neutral">{selectedProject.status}</Badge>
                {activeProjectId === selectedProject.id ? (
                  <Badge tone="success">Proyecto activo</Badge>
                ) : null}
              </div>
              {selectedProject.rootPath ? (
                <p className="mt-1 text-xs text-[#737373]">{selectedProject.rootPath}</p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {activeProjectId !== selectedProject.id ? (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() =>
                    void updateSettings({ activeProjectId: selectedProject.id }).then(() =>
                      pushToast('Establecido como proyecto activo', 'success')
                    )
                  }
                >
                  Establecer como activo
                </Button>
              ) : null}
              <Button size="sm" variant="secondary" onClick={() => openEditModal(selectedProject)}>
                Editar
              </Button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1 border-b border-[#E5E7EB] pb-3">
            {(
              [
                ['resumen', 'Resumen'],
                ['documentos', `Documentos (${documents.length})`],
                ['tareas', `Tareas (${tasks.length})`],
                ['notas', `Notas (${notes.length})`],
                ['decisiones', `Decisiones (${decisions.length})`]
              ] as Array<[DetailTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDetailTab(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  detailTab === key
                    ? 'bg-[#F7F7F7] text-[#171717]'
                    : 'text-[#737373] hover:text-[#171717]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-4">
            {detailTab === 'resumen' ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#737373]">
                    Descripción
                  </h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-[#171717]">
                    {selectedProject.description || 'Sin descripción registrada.'}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#737373]">
                    Objetivos
                  </h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-[#171717]">
                    {selectedProject.objectives || 'Sin objetivos definidos.'}
                  </p>
                </div>
              </div>
            ) : detailTab === 'documentos' ? (
              documents.length > 0 ? (
                <ul className="divide-y divide-[#E5E7EB]">
                  {documents.map((doc) => (
                    <li key={doc.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-[#171717]">{doc.name}</p>
                        <p className="text-xs text-[#737373]">
                          {doc.kind} · {formatBytes(doc.sizeBytes)} · {doc.filePath}
                        </p>
                      </div>
                      <Badge tone="outline">{doc.category}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-4 text-xs text-[#737373]">
                  No hay documentos vinculados a este proyecto. Añádelos desde Biblioteca.
                </p>
              )
            ) : detailTab === 'tareas' ? (
              tasks.length > 0 ? (
                <ul className="divide-y divide-[#E5E7EB]">
                  {tasks.map((task) => (
                    <li key={task.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-[#171717]">{task.title}</p>
                        <p className="text-xs text-[#737373]">
                          Prioridad {task.priority} · Actualizada {formatDateTime(task.updatedAt)}
                        </p>
                      </div>
                      <Badge tone="neutral">{task.status}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-4 text-xs text-[#737373]">Sin tareas asociadas.</p>
              )
            ) : detailTab === 'notas' ? (
              <div className="space-y-4">
                <form onSubmit={handleAddNote} className="space-y-2 rounded-md border border-[#E5E7EB] bg-[#F7F7F7] p-3">
                  <Input
                    placeholder="Título de la nota"
                    value={noteForm.title}
                    onChange={(e) => setNoteForm((prev) => ({ ...prev, title: e.target.value }))}
                  />
                  <Textarea
                    placeholder="Escribe tus apuntes del proyecto…"
                    value={noteForm.content}
                    onChange={(e) => setNoteForm((prev) => ({ ...prev, content: e.target.value }))}
                    className="min-h-[72px]"
                  />
                  <Button type="submit" size="sm" variant="primary">
                    Guardar nota
                  </Button>
                </form>
                {notes.length > 0 ? (
                  <ul className="space-y-2">
                    {notes.map((n) => (
                      <li key={n.id} className="rounded-md border border-[#E5E7EB] p-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-medium text-[#171717]">{n.title}</h4>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() =>
                              void window.simbiosis.notes.delete(n.id).then(() =>
                                setNotes((prev) => prev.filter((item) => item.id !== n.id))
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-xs text-[#737373]">
                          {n.content}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#737373]">Aún no hay notas.</p>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <form onSubmit={handleAddDecision} className="space-y-2 rounded-md border border-[#E5E7EB] bg-[#F7F7F7] p-3">
                  <Input
                    placeholder="Título de la decisión técnica o estratégica"
                    value={decisionForm.title}
                    onChange={(e) =>
                      setDecisionForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                  />
                  <Textarea
                    placeholder="Justificación / contexto"
                    value={decisionForm.rationale}
                    onChange={(e) =>
                      setDecisionForm((prev) => ({ ...prev, rationale: e.target.value }))
                    }
                    className="min-h-[64px]"
                  />
                  <Input
                    placeholder="Resultado o acuerdo final"
                    value={decisionForm.outcome}
                    onChange={(e) =>
                      setDecisionForm((prev) => ({ ...prev, outcome: e.target.value }))
                    }
                  />
                  <Button type="submit" size="sm" variant="primary">
                    Registrar decisión
                  </Button>
                </form>
                {decisions.length > 0 ? (
                  <ul className="space-y-2">
                    {decisions.map((d) => (
                      <li key={d.id} className="rounded-md border border-[#E5E7EB] p-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-medium text-[#171717]">{d.title}</h4>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-[#737373]">
                              {formatDateShort(d.createdAt)}
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() =>
                                void window.simbiosis.decisions.delete(d.id).then(() =>
                                  setDecisions((prev) => prev.filter((item) => item.id !== d.id))
                                )
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                        {d.rationale ? (
                          <p className="mt-1 text-xs text-[#737373]">{d.rationale}</p>
                        ) : null}
                        {d.outcome ? (
                          <p className="mt-1 text-xs font-medium text-[#171717]">
                            Acuerdo: {d.outcome}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#737373]">Sin decisiones registradas.</p>
                )}
              </div>
            )}
          </div>
        </Card>
      ) : null}

      <Modal
        open={modalOpen}
        title={editing ? 'Editar proyecto' : 'Nuevo proyecto'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Nombre del proyecto">
            <Input
              required
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Ej. Plataforma interna v2"
            />
          </Field>
          <Field label="Descripción">
            <Textarea
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Resumen del alcance del proyecto…"
            />
          </Field>
          <Field label="Objetivos">
            <Textarea
              value={form.objectives}
              onChange={(e) => setForm((prev) => ({ ...prev, objectives: e.target.value }))}
              placeholder="Resultados clave esperados…"
              className="min-h-[72px]"
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Estado">
              <Select
                value={form.status}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, status: e.target.value as ProjectStatus }))
                }
              >
                <option value="activo">Activo</option>
                <option value="pausado">Pausado</option>
                <option value="completado">Completado</option>
                <option value="archivado">Archivado</option>
              </Select>
            </Field>
            <Field label="Directorio local (opcional)">
              <div className="flex gap-2">
                <Input
                  value={form.rootPath}
                  onChange={(e) => setForm((prev) => ({ ...prev, rootPath: e.target.value }))}
                  placeholder="/home/usuario/proyecto"
                />
                <Button variant="secondary" size="icon" onClick={() => void handlePickDirectory()} title="Explorar">
                  <FolderOpen className="h-4 w-4" />
                </Button>
              </div>
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary">
              {editing ? 'Guardar cambios' : 'Crear proyecto'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar proyecto"
        description={`¿Seguro que deseas eliminar "${deleteTarget?.name ?? ''}"? Las notas y decisiones asociadas se eliminarán; las tareas y documentos quedarán sin proyecto.`}
        confirmLabel="Eliminar"
        danger
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
