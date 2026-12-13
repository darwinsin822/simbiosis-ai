import React, { useEffect, useMemo, useState } from 'react'
import { Copy, Layers, Plus, Save, Sparkles, Trash2 } from 'lucide-react'
import { PROMPT_CATEGORIES } from '@shared/constants/providers'
import type { DocumentRecord, PromptCategory, PromptTemplate, Task } from '@shared/types'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Select,
  Textarea
} from '@renderer/components/ui/primitives'
import { useAppStore } from '@renderer/stores/useAppStore'

export function PromptStudioPage(): React.ReactElement {
  const projects = useAppStore((s) => s.projects)
  const refreshDashboard = useAppStore((s) => s.refreshDashboard)
  const pushToast = useAppStore((s) => s.pushToast)

  const [tab, setTab] = useState<'plantillas' | 'compositor'>('plantillas')
  const [prompts, setPrompts] = useState<PromptTemplate[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [categoryFilter, setCategoryFilter] = useState<'todas' | PromptCategory>('todas')
  const [deleteTarget, setDeleteTarget] = useState<PromptTemplate | null>(null)

  const [draft, setDraft] = useState({
    title: '',
    category: 'Programación' as PromptCategory,
    projectId: '',
    content: '',
    lastResult: ''
  })

  // Context Composer state
  const [composeProjectId, setComposeProjectId] = useState<string>('')
  const [composeTaskId, setComposeTaskId] = useState<string>('')
  const [composeDocs, setComposeDocs] = useState<DocumentRecord[]>([])
  const [composeTasks, setComposeTasks] = useState<Task[]>([])
  const [selectedDocIds, setSelectedDocIds] = useState<Record<string, boolean>>({})
  const [composeInstructions, setComposeInstructions] = useState('')
  const [composedOutput, setComposedOutput] = useState('')
  const [composing, setComposing] = useState(false)

  const loadPrompts = async () => {
    const res = await window.simbiosis.prompts.list()
    if (res.ok && res.data) setPrompts(res.data)
  }

  useEffect(() => {
    void loadPrompts()
  }, [])

  useEffect(() => {
    void Promise.all([
      window.simbiosis.documents.list(composeProjectId || undefined),
      window.simbiosis.tasks.list(composeProjectId || undefined)
    ]).then(([dRes, tRes]) => {
      if (dRes.ok && dRes.data) setComposeDocs(dRes.data.filter((d) => d.isReadableText))
      if (tRes.ok && tRes.data) setComposeTasks(tRes.data)
    })
  }, [composeProjectId])

  const filteredPrompts = useMemo(() => {
    if (categoryFilter === 'todas') return prompts
    return prompts.filter((p) => p.category === categoryFilter)
  }, [categoryFilter, prompts])

  const selectTemplate = (tpl: PromptTemplate) => {
    setSelectedId(tpl.id)
    setDraft({
      title: tpl.title,
      category: tpl.category,
      projectId: tpl.projectId ?? '',
      content: tpl.content,
      lastResult: tpl.lastResult
    })
  }

  const startNewTemplate = () => {
    setSelectedId(null)
    setDraft({
      title: '',
      category: 'Programación',
      projectId: '',
      content: '',
      lastResult: ''
    })
  }

  const handleSave = async () => {
    if (!draft.title.trim()) {
      pushToast('Escribe un título para la plantilla.', 'error')
      return
    }
    const payload = {
      title: draft.title.trim(),
      category: draft.category,
      projectId: draft.projectId || null,
      content: draft.content,
      lastResult: draft.lastResult
    }
    const res = selectedId
      ? await window.simbiosis.prompts.update({ id: selectedId, ...payload })
      : await window.simbiosis.prompts.create(payload)
    if (res.ok && res.data) {
      await loadPrompts()
      await refreshDashboard()
      setSelectedId(res.data.id)
      pushToast(selectedId ? 'Plantilla actualizada' : 'Plantilla guardada', 'success')
    } else {
      pushToast(res.error ?? 'Error al guardar la plantilla', 'error')
    }
  }

  const handleDuplicate = async (id: string) => {
    const res = await window.simbiosis.prompts.duplicate(id)
    if (res.ok && res.data) {
      await loadPrompts()
      selectTemplate(res.data)
      pushToast('Plantilla duplicada', 'success')
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    const res = await window.simbiosis.prompts.delete(deleteTarget.id)
    if (res.ok) {
      await loadPrompts()
      await refreshDashboard()
      if (selectedId === deleteTarget.id) startNewTemplate()
      pushToast('Plantilla eliminada')
    }
    setDeleteTarget(null)
  }

  const handleBuildContext = async () => {
    setComposing(true)
    const parts: string[] = []
    const project = projects.find((p) => p.id === composeProjectId)
    if (project) {
      parts.push(
        `## CONTEXTO DEL PROYECTO: ${project.name}\n` +
          (project.description ? `${project.description}\n` : '') +
          (project.objectives ? `\nObjetivos:\n${project.objectives}\n` : '')
      )
    }
    const task = composeTasks.find((t) => t.id === composeTaskId)
    if (task) {
      parts.push(
        `## TAREA ASOCIADA: ${task.title}\nEstado: ${task.status} | Prioridad: ${task.priority}\n` +
          (task.description ? `${task.description}\n` : '')
      )
    }
    const chosenDocs = composeDocs.filter((d) => selectedDocIds[d.id])
    for (const doc of chosenDocs) {
      const contentRes = await window.simbiosis.documents.readContent(doc.id)
      if (contentRes.ok && typeof contentRes.data === 'string') {
        parts.push(`## DOCUMENTO: ${doc.name}\n\`\`\`\n${contentRes.data}\n\`\`\``)
      }
    }
    if (composeInstructions.trim()) {
      parts.push(`## INSTRUCCIONES\n${composeInstructions.trim()}`)
    }
    setComposedOutput(parts.join('\n\n---\n\n'))
    setComposing(false)
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">Prompt Studio</h1>
          <p className="mt-1 text-sm text-[#737373]">
            Prepara plantillas y combina contexto manualmente para copiarlo a cualquier IA. No se envía información automáticamente.
          </p>
        </div>
        <div className="flex items-center rounded-md border border-[#E5E7EB] bg-[#F7F7F7] p-0.5">
          <button
            type="button"
            onClick={() => setTab('plantillas')}
            className={`inline-flex h-8 items-center gap-1.5 rounded px-3 text-xs font-medium ${
              tab === 'plantillas' ? 'bg-white text-[#171717]' : 'text-[#737373]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Plantillas
          </button>
          <button
            type="button"
            onClick={() => setTab('compositor')}
            className={`inline-flex h-8 items-center gap-1.5 rounded px-3 text-xs font-medium ${
              tab === 'compositor' ? 'bg-white text-[#171717]' : 'text-[#737373]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Compositor de contexto
          </button>
        </div>
      </header>

      {tab === 'plantillas' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Sidebar list */}
          <Card className="flex flex-col p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'todas' | PromptCategory)}
                className="h-8 text-xs"
              >
                <option value="todas">Todas las categorías</option>
                {PROMPT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
              <Button size="sm" variant="primary" onClick={startNewTemplate}>
                <Plus className="h-3.5 w-3.5" />
                Nueva
              </Button>
            </div>
            {filteredPrompts.length === 0 ? (
              <EmptyState
                icon={<Sparkles className="h-4 w-4" />}
                title="Sin plantillas"
                description="Crea tu primera plantilla reutilizable."
              />
            ) : (
              <ul className="space-y-1.5 overflow-y-auto">
                {filteredPrompts.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => selectTemplate(p)}
                      className={`w-full rounded-md border px-3 py-2 text-left transition-colors ${
                        selectedId === p.id
                          ? 'border-[#171717] bg-[#F7F7F7]'
                          : 'border-[#E5E7EB] bg-white hover:bg-[#F7F7F7]/60'
                      }`}
                    >
                      <p className="truncate text-sm font-medium text-[#171717]">{p.title}</p>
                      <Badge tone="outline" className="mt-1">
                        {p.category}
                      </Badge>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Editor */}
          <Card className="space-y-4 p-5 lg:col-span-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <Field label="Título">
                  <Input
                    value={draft.title}
                    onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="Ej. Auditoría de código"
                  />
                </Field>
              </div>
              <Field label="Categoría">
                <Select
                  value={draft.category}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, category: e.target.value as PromptCategory }))
                  }
                >
                  {PROMPT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Proyecto">
                <Select
                  value={draft.projectId}
                  onChange={(e) => setDraft((prev) => ({ ...prev, projectId: e.target.value }))}
                >
                  <option value="">General</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label="Instrucciones del prompt">
              <Textarea
                value={draft.content}
                onChange={(e) => setDraft((prev) => ({ ...prev, content: e.target.value }))}
                placeholder="Redacta las instrucciones claras y estructuradas para la IA…"
                className="min-h-[200px] font-mono text-xs"
              />
            </Field>

            <Field label="Resultado guardado manualmente (opcional)">
              <Textarea
                value={draft.lastResult}
                onChange={(e) => setDraft((prev) => ({ ...prev, lastResult: e.target.value }))}
                placeholder="Pega aquí la respuesta útil obtenida de una plataforma para conservarla…"
                className="min-h-[110px]"
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-4">
              <div className="flex items-center gap-2">
                {selectedId ? (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void handleDuplicate(selectedId)}
                    >
                      Duplicar
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        const found = prompts.find((p) => p.id === selectedId)
                        if (found) setDeleteTarget(found)
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar
                    </Button>
                  </>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!draft.content}
                  onClick={() => {
                    void window.simbiosis.clipboard.writeText(draft.content)
                    pushToast('Prompt copiado al portapapeles', 'success')
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copiar
                </Button>
                <Button size="sm" variant="primary" onClick={() => void handleSave()}>
                  <Save className="h-3.5 w-3.5" />
                  Guardar plantilla
                </Button>
              </div>
            </div>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="space-y-4 p-5">
            <h2 className="text-sm font-semibold text-[#171717]">
              Seleccionar elementos del contexto
            </h2>
            <Field label="Proyecto">
              <Select
                value={composeProjectId}
                onChange={(e) => {
                  setComposeProjectId(e.target.value)
                  setSelectedDocIds({})
                  setComposeTaskId('')
                }}
              >
                <option value="">Ninguno</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tarea asociada">
              <Select value={composeTaskId} onChange={(e) => setComposeTaskId(e.target.value)}>
                <option value="">Ninguna</option>
                {composeTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </Select>
            </Field>
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#171717]">
                Documentos de texto legibles ({composeDocs.length})
              </span>
              {composeDocs.length > 0 ? (
                <div className="max-h-44 space-y-1 overflow-y-auto rounded-md border border-[#E5E7EB] p-2">
                  {composeDocs.map((d) => (
                    <label
                      key={d.id}
                      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-[#F7F7F7]"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(selectedDocIds[d.id])}
                        onChange={(e) =>
                          setSelectedDocIds((prev) => ({ ...prev, [d.id]: e.target.checked }))
                        }
                      />
                      <span className="truncate text-[#171717]">{d.name}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#737373]">
                  No hay documentos de texto disponibles en este filtro.
                </p>
              )}
            </div>
            <Field label="Instrucciones adicionales">
              <Textarea
                value={composeInstructions}
                onChange={(e) => setComposeInstructions(e.target.value)}
                placeholder="Describe qué necesitas que analice o produzca la IA…"
                className="min-h-[120px]"
              />
            </Field>
            <Button
              variant="primary"
              onClick={() => void handleBuildContext()}
              disabled={composing}
            >
              {composing ? 'Combinando…' : 'Generar paquete de contexto'}
            </Button>
          </Card>

          <Card className="flex flex-col space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#171717]">Vista previa combinada</h2>
              <Button
                size="sm"
                variant="primary"
                disabled={!composedOutput}
                onClick={() => {
                  void window.simbiosis.clipboard.writeText(composedOutput)
                  pushToast('Paquete de contexto copiado al portapapeles', 'success')
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                Copiar todo
              </Button>
            </div>
            <Textarea
              readOnly
              value={composedOutput}
              placeholder="El contexto combinado aparecerá aquí listo para pegar manualmente en ChatGPT, Claude, Gemini o DeepSeek."
              className="min-h-[380px] flex-1 bg-[#F7F7F7] font-mono text-xs"
            />
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar plantilla"
        description={`¿Deseas eliminar la plantilla "${deleteTarget?.title ?? ''}"?`}
        confirmLabel="Eliminar"
        danger
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
