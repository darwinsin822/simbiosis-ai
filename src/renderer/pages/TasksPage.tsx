import React, { useEffect, useMemo, useState } from 'react'
import { CheckSquare, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import {
  AI_PROVIDERS,
  AI_PROVIDER_MAP,
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS
} from '@shared/constants/providers'
import type { AIProviderId, Task, TaskPriority, TaskStatus } from '@shared/types'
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
import { formatDateShort } from '@renderer/utils/cn'

export function TasksPage(): React.ReactElement {
  const projects = useAppStore((s) => s.projects)
  const refreshDashboard = useAppStore((s) => s.refreshDashboard)
  const pushToast = useAppStore((s) => s.pushToast)

  const [tasks, setTasks] = useState<Task[]>([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'todos' | TaskStatus>('todos')
  const [projectFilter, setProjectFilter] = useState<string>('todos')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null)
  const [form, setForm] = useState({
    title: '',
    description: '',
    projectId: '',
    priority: 'media' as TaskPriority,
    status: 'pendiente' as TaskStatus,
    assignedProvider: '' as '' | AIProviderId,
    dueDate: '',
    notes: ''
  })

  const loadTasks = async () => {
    const res = await window.simbiosis.tasks.list()
    if (res.ok && res.data) setTasks(res.data)
  }

  useEffect(() => {
    void loadTasks()
  }, [])

  const projectNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of projects) map.set(p.id, p.name)
    return map
  }, [projects])

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter !== 'todos' && t.status !== statusFilter) return false
      if (projectFilter !== 'todos' && t.projectId !== projectFilter) return false
      if (query.trim()) {
        const q = query.toLowerCase()
        return (
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [projectFilter, query, statusFilter, tasks])

  const openCreate = () => {
    setEditing(null)
    setForm({
      title: '',
      description: '',
      projectId: '',
      priority: 'media',
      status: 'pendiente',
      assignedProvider: '',
      dueDate: '',
      notes: ''
    })
    setModalOpen(true)
  }

  const openEdit = (task: Task) => {
    setEditing(task)
    setForm({
      title: task.title,
      description: task.description,
      projectId: task.projectId ?? '',
      priority: task.priority,
      status: task.status,
      assignedProvider: task.assignedProvider ?? '',
      dueDate: task.dueDate ?? '',
      notes: task.notes
    })
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) return
    const payload = {
      title: form.title.trim(),
      description: form.description,
      projectId: form.projectId || null,
      priority: form.priority,
      status: form.status,
      assignedProvider: form.assignedProvider || null,
      dueDate: form.dueDate || null,
      notes: form.notes
    }
    const res = editing
      ? await window.simbiosis.tasks.update({ id: editing.id, ...payload })
      : await window.simbiosis.tasks.create(payload)

    if (res.ok) {
      await loadTasks()
      await refreshDashboard()
      setModalOpen(false)
      pushToast(editing ? 'Tarea actualizada' : 'Tarea creada', 'success')
    } else {
      pushToast(res.error ?? 'No se pudo guardar la tarea', 'error')
    }
  }

  const handleStatusChange = async (task: Task, nextStatus: TaskStatus) => {
    const res = await window.simbiosis.tasks.update({ id: task.id, status: nextStatus })
    if (res.ok) {
      await loadTasks()
      await refreshDashboard()
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    const res = await window.simbiosis.tasks.delete(deleteTarget.id)
    if (res.ok) {
      await loadTasks()
      await refreshDashboard()
      pushToast('Tarea eliminada')
    }
    setDeleteTarget(null)
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">Tareas</h1>
          <p className="mt-1 text-sm text-[#737373]">
            Asigna tareas manualmente a tus proyectos y plataformas de IA preferidas.
          </p>
        </div>
        <Button variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Nueva tarea
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#737373]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar tareas…"
            className="pl-8"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'todos' | TaskStatus)}
          className="w-44"
        >
          <option value="todos">Todos los estados</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {TASK_STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
        <Select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="w-48"
        >
          <option value="todos">Todos los proyectos</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </div>

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" />}
          title="No hay tareas registradas"
          description="Crea tareas para organizar el trabajo que realizarás manualmente con ChatGPT, Claude, Gemini o DeepSeek."
          action={
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              Crear tarea
            </Button>
          }
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E7EB] bg-[#F7F7F7] text-xs text-[#737373]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Tarea</th>
                <th className="px-4 py-2.5 font-medium">Proyecto</th>
                <th className="px-4 py-2.5 font-medium">Prioridad</th>
                <th className="px-4 py-2.5 font-medium">Estado</th>
                <th className="px-4 py-2.5 font-medium">IA asignada</th>
                <th className="px-4 py-2.5 font-medium">Vencimiento</th>
                <th className="px-4 py-2.5 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredTasks.map((task) => (
                <tr key={task.id} className="hover:bg-[#F7F7F7]/50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#171717]">{task.title}</p>
                    {task.description ? (
                      <p className="line-clamp-1 text-xs text-[#737373]">{task.description}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#737373]">
                    {task.projectId ? (projectNameById.get(task.projectId) ?? '—') : 'General'}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        task.priority === 'critica'
                          ? 'danger'
                          : task.priority === 'alta'
                            ? 'warning'
                            : 'outline'
                      }
                    >
                      {TASK_PRIORITY_LABELS[task.priority]}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Select
                      value={task.status}
                      onChange={(e) => void handleStatusChange(task, e.target.value as TaskStatus)}
                      className="h-7 w-36 text-xs"
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {TASK_STATUS_LABELS[s]}
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#171717]">
                    {task.assignedProvider ? (
                      <Badge tone="neutral">{AI_PROVIDER_MAP[task.assignedProvider].name}</Badge>
                    ) : (
                      <span className="text-[#737373]">Sin asignar</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[#737373]">
                    {formatDateShort(task.dueDate)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(task)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDeleteTarget(task)}>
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

      <Modal
        open={modalOpen}
        title={editing ? 'Editar tarea' : 'Nueva tarea'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Nombre de la tarea">
            <Input
              required
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Ej. Revisar arquitectura del módulo IPC"
            />
          </Field>
          <Field label="Descripción">
            <Textarea
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="min-h-[72px]"
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Proyecto asociado">
              <Select
                value={form.projectId}
                onChange={(e) => setForm((prev) => ({ ...prev, projectId: e.target.value }))}
              >
                <option value="">General (sin proyecto)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Plataforma de IA (manual)">
              <Select
                value={form.assignedProvider}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    assignedProvider: e.target.value as '' | AIProviderId
                  }))
                }
              >
                <option value="">Sin asignar</option>
                {AI_PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Prioridad">
              <Select
                value={form.priority}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, priority: e.target.value as TaskPriority }))
                }
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Estado">
              <Select
                value={form.status}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, status: e.target.value as TaskStatus }))
                }
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Vencimiento">
              <Input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((prev) => ({ ...prev, dueDate: e.target.value }))}
              />
            </Field>
          </div>
          <Field label="Notas">
            <Textarea
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
              className="min-h-[64px]"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary">
              {editing ? 'Guardar cambios' : 'Crear tarea'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar tarea"
        description={`¿Seguro que deseas eliminar "${deleteTarget?.title ?? ''}"?`}
        confirmLabel="Eliminar"
        danger
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
