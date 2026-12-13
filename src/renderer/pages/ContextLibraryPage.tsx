import React, { useEffect, useMemo, useState } from 'react'
import { Copy, ExternalLink, FileText, Library, Plus, Search, Trash2 } from 'lucide-react'
import type { DocumentRecord } from '@shared/types'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  Select
} from '@renderer/components/ui/primitives'
import { useAppStore } from '@renderer/stores/useAppStore'
import { formatBytes, formatDateShort } from '@renderer/utils/cn'

const DOC_CATEGORIES = ['General', 'Especificación', 'Código', 'Investigación', 'Diseño', 'Referencia']

export function ContextLibraryPage(): React.ReactElement {
  const projects = useAppStore((s) => s.projects)
  const activeProjectId = useAppStore((s) => s.settings.activeProjectId)
  const refreshDashboard = useAppStore((s) => s.refreshDashboard)
  const pushToast = useAppStore((s) => s.pushToast)

  const [documents, setDocuments] = useState<DocumentRecord[]>([])
  const [query, setQuery] = useState('')
  const [projectFilter, setProjectFilter] = useState<string>('todos')
  const [importProjectId, setImportProjectId] = useState<string>(activeProjectId || '')
  const [importCategory, setImportCategory] = useState<string>('General')

  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null)
  const [previewText, setPreviewText] = useState<string>('')
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null)

  const loadDocs = async () => {
    const res = await window.simbiosis.documents.list()
    if (res.ok && res.data) setDocuments(res.data)
  }

  useEffect(() => {
    void loadDocs()
  }, [])

  const projectMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of projects) map.set(p.id, p.name)
    return map
  }, [projects])

  const filteredDocs = useMemo(() => {
    return documents.filter((d) => {
      if (projectFilter !== 'todos' && d.projectId !== projectFilter) return false
      if (query.trim()) {
        const q = query.toLowerCase()
        return (
          d.name.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q) ||
          d.filePath.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [documents, projectFilter, query])

  const handleImport = async () => {
    const pick = await window.simbiosis.dialog.selectFiles()
    if (!pick.ok || !pick.data || pick.data.length === 0) return

    const res = await window.simbiosis.documents.importFiles({
      filePaths: pick.data,
      projectId: importProjectId || null,
      category: importCategory
    })
    if (res.ok && res.data) {
      await loadDocs()
      await refreshDashboard()
      const count = res.data.created.length
      if (count > 0) {
        pushToast(`${count} documento${count === 1 ? '' : 's'} registrado${count === 1 ? '' : 's'}`, 'success')
      }
      if (res.data.errors.length > 0) {
        pushToast(res.data.errors[0], 'error')
      }
    } else {
      pushToast(res.error ?? 'Error al importar archivos', 'error')
    }
  }

  const handlePreview = async (doc: DocumentRecord) => {
    setPreviewDoc(doc)
    setPreviewText('Cargando contenido…')
    const res = await window.simbiosis.documents.readContent(doc.id)
    if (res.ok && typeof res.data === 'string') {
      setPreviewText(res.data)
    } else {
      setPreviewText(res.error ?? 'Este archivo no admite lectura de texto.')
    }
  }

  const handleCopyContent = async (doc: DocumentRecord) => {
    const res = await window.simbiosis.documents.readContent(doc.id)
    if (res.ok && typeof res.data === 'string') {
      await window.simbiosis.clipboard.writeText(res.data)
      pushToast(`Contenido de "${doc.name}" copiado al portapapeles`, 'success')
    } else {
      pushToast(res.error ?? 'No se pudo copiar este archivo', 'error')
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    const res = await window.simbiosis.documents.delete(deleteTarget.id)
    if (res.ok) {
      await loadDocs()
      await refreshDashboard()
      pushToast('Referencia eliminada de la biblioteca (archivo original intacto)')
    }
    setDeleteTarget(null)
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
            Biblioteca documental
          </h1>
          <p className="mt-1 text-sm text-[#737373]">
            Indexa archivos de referencia sin modificar tus documentos originales. Límite: 15 MB por archivo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={importProjectId}
            onChange={(e) => setImportProjectId(e.target.value)}
            className="w-44"
            aria-label="Proyecto para nuevos documentos"
          >
            <option value="">Sin proyecto</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Select
            value={importCategory}
            onChange={(e) => setImportCategory(e.target.value)}
            className="w-36"
            aria-label="Categoría para nuevos documentos"
          >
            {DOC_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Button variant="primary" onClick={() => void handleImport()}>
            <Plus className="h-4 w-4" />
            Importar archivos
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#737373]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar documentos por nombre…"
            className="pl-8"
          />
        </div>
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

      {filteredDocs.length === 0 ? (
        <EmptyState
          icon={<Library className="h-5 w-5" />}
          title="Tu biblioteca está vacía"
          description="Importa documentos Markdown, texto, código, PDF o imágenes para asociarlos a tus proyectos y reutilizar su contexto."
          action={
            <Button variant="primary" size="sm" onClick={() => void handleImport()}>
              <Plus className="h-3.5 w-3.5" />
              Seleccionar archivos
            </Button>
          }
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E7EB] bg-[#F7F7F7] text-xs text-[#737373]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Documento</th>
                <th className="px-4 py-2.5 font-medium">Tipo</th>
                <th className="px-4 py-2.5 font-medium">Proyecto</th>
                <th className="px-4 py-2.5 font-medium">Categoría</th>
                <th className="px-4 py-2.5 font-medium">Tamaño</th>
                <th className="px-4 py-2.5 font-medium">Añadido</th>
                <th className="px-4 py-2.5 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredDocs.map((doc) => (
                <tr key={doc.id} className="hover:bg-[#F7F7F7]/50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#171717]">{doc.name}</p>
                    <p className="max-w-xs truncate text-xs text-[#737373]">{doc.filePath}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="outline">{doc.kind}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#737373]">
                    {doc.projectId ? (projectMap.get(doc.projectId) ?? '—') : 'General'}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#171717]">{doc.category}</td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[#737373]">
                    {formatBytes(doc.sizeBytes)}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[#737373]">
                    {formatDateShort(doc.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      {doc.isReadableText ? (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Previsualizar"
                            onClick={() => void handlePreview(doc)}
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Copiar contenido"
                            onClick={() => void handleCopyContent(doc)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title="Abrir con aplicación del sistema"
                        onClick={() => void window.simbiosis.shell.openPath(doc.filePath)}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title="Retirar de la biblioteca"
                        onClick={() => setDeleteTarget(doc)}
                      >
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
        open={Boolean(previewDoc)}
        title={previewDoc?.name ?? 'Vista previa'}
        description={previewDoc?.filePath}
        onClose={() => setPreviewDoc(null)}
        maxWidthClass="max-w-3xl"
      >
        <pre className="max-h-[60vh] overflow-auto rounded-md border border-[#E5E7EB] bg-[#F7F7F7] p-4 font-mono text-xs text-[#171717] whitespace-pre-wrap">
          {previewText}
        </pre>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              void window.simbiosis.clipboard.writeText(previewText)
              pushToast('Contenido copiado al portapapeles', 'success')
            }}
          >
            <Copy className="h-3.5 w-3.5" />
            Copiar
          </Button>
          <Button variant="primary" onClick={() => setPreviewDoc(null)}>
            Cerrar
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Retirar documento"
        description={`Se quitará "${deleteTarget?.name ?? ''}" de la biblioteca de SIMBIOSIS AI. Tu archivo original en disco NO será eliminado.`}
        confirmLabel="Retirar"
        danger
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
