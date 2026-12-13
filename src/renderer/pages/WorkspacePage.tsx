import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Columns2,
  ExternalLink,
  Filter,
  Grid2x2,
  PanelRight,
  RotateCw,
  Rows2,
  Square,
  Trash2,
  X
} from 'lucide-react'
import { AI_PROVIDERS, AI_PROVIDER_MAP, WORKSPACE_MODES } from '@shared/constants/providers'
import type { AIProviderId, Note, Project, Task, WorkspaceLayoutMode } from '@shared/types'
import { Badge, Button, Select } from '@renderer/components/ui/primitives'
import { useAppStore } from '@renderer/stores/useAppStore'
import { cn } from '@renderer/utils/cn'

function getSlotCount(mode: WorkspaceLayoutMode): number {
  if (mode === 'dual') return 2
  if (mode === 'quad') return 4
  return 1
}

export function WorkspacePage(): React.ReactElement {
  const workspaceMode = useAppStore((s) => s.workspaceMode)
  const dualOrientation = useAppStore((s) => s.dualOrientation)
  const workspaceSlots = useAppStore((s) => s.workspaceSlots)
  const browserStatuses = useAppStore((s) => s.browserStatuses)
  const projects = useAppStore((s) => s.projects)
  const activeProjectId = useAppStore((s) => s.settings.activeProjectId)
  const setWorkspaceMode = useAppStore((s) => s.setWorkspaceMode)
  const setDualOrientation = useAppStore((s) => s.setDualOrientation)
  const setSlotProvider = useAppStore((s) => s.setSlotProvider)
  const pushToast = useAppStore((s) => s.pushToast)

  const slotRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null])
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [closedSlots, setClosedSlots] = useState<Record<number, boolean>>({})
  const [focusTasks, setFocusTasks] = useState<Task[]>([])
  const [focusNotes, setFocusNotes] = useState<Note[]>([])

  const activeProject: Project | undefined = projects.find((p) => p.id === activeProjectId)

  useEffect(() => {
    if (workspaceMode !== 'focus' || !activeProjectId) return
    void Promise.all([
      window.simbiosis.tasks.list(activeProjectId),
      window.simbiosis.notes.list(activeProjectId)
    ]).then(([tRes, nRes]) => {
      if (tRes.ok && tRes.data) setFocusTasks(tRes.data)
      if (nRes.ok && nRes.data) setFocusNotes(nRes.data)
    })
  }, [workspaceMode, activeProjectId])

  const slotCount = getSlotCount(workspaceMode)

  const syncBounds = useCallback(() => {
    const slots: Array<{ providerId: AIProviderId; bounds: { x: number; y: number; width: number; height: number } }> = []
    for (let i = 0; i < slotCount; i++) {
      if (closedSlots[i]) continue
      const el = slotRefs.current[i]
      if (!el) continue
      const rect = el.getBoundingClientRect()
      if (rect.width < 10 || rect.height < 10) continue
      slots.push({
        providerId: workspaceSlots[i],
        bounds: {
          x: Math.round(rect.left),
          y: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height)
        }
      })
    }
    void window.simbiosis.browser.syncLayout({
      mode: workspaceMode,
      orientation: dualOrientation,
      slots
    })
  }, [closedSlots, dualOrientation, slotCount, workspaceMode, workspaceSlots])

  useEffect(() => {
    const raf = requestAnimationFrame(syncBounds)
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(syncBounds)
    })
    if (containerRef.current) observer.observe(containerRef.current)
    window.addEventListener('resize', syncBounds)

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      window.removeEventListener('resize', syncBounds)
    }
  }, [syncBounds])

  // Hide all native WebContentsViews when leaving AI Workspace
  useEffect(() => {
    return () => {
      void window.simbiosis.browser.hideAll()
    }
  }, [])

  const handleCloseSlot = (index: number) => {
    const providerId = workspaceSlots[index]
    setClosedSlots((prev) => ({ ...prev, [index]: true }))
    void window.simbiosis.browser.closeView(providerId)
  }

  const handleReopenSlot = (index: number) => {
    setClosedSlots((prev) => ({ ...prev, [index]: false }))
  }

  const handleClearSession = async (providerId: AIProviderId) => {
    const res = await window.simbiosis.browser.clearSession(providerId)
    if (res.ok) {
      pushToast(`Sesión reiniciada para ${AI_PROVIDER_MAP[providerId].name}`, 'success')
    } else {
      pushToast(res.error ?? 'No se pudo reiniciar la sesión', 'error')
    }
  }

  const gridClass =
    workspaceMode === 'quad'
      ? 'grid-cols-2 grid-rows-2'
      : workspaceMode === 'dual'
        ? dualOrientation === 'horizontal'
          ? 'grid-cols-2 grid-rows-1'
          : 'grid-cols-1 grid-rows-2'
        : 'grid-cols-1 grid-rows-1'

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-white">
      {/* Top workspace toolbar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] bg-white px-4">
        <div className="flex items-center gap-2">
          <h1 className="text-sm font-semibold text-[#171717]">AI Workspace</h1>
          <span className="h-4 w-px bg-[#D4D4D4]" />
          <div className="flex items-center rounded-md border border-[#E5E7EB] bg-[#F7F7F7] p-0.5">
            {WORKSPACE_MODES.map((m) => {
              const Icon =
                m.id === 'single'
                  ? Square
                  : m.id === 'dual'
                    ? Columns2
                    : m.id === 'quad'
                      ? Grid2x2
                      : PanelRight
              return (
                <button
                  key={m.id}
                  type="button"
                  title={m.description}
                  onClick={() => setWorkspaceMode(m.id)}
                  className={cn(
                    'inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors',
                    workspaceMode === m.id
                      ? 'bg-white text-[#171717] shadow-subtle'
                      : 'text-[#737373] hover:text-[#171717]'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {m.label}
                </button>
              )
            })}
          </div>

          {workspaceMode === 'dual' ? (
            <div className="flex items-center rounded-md border border-[#E5E7EB] bg-white p-0.5">
              <button
                type="button"
                title="División horizontal"
                onClick={() => setDualOrientation('horizontal')}
                className={cn(
                  'rounded p-1',
                  dualOrientation === 'horizontal'
                    ? 'bg-[#F7F7F7] text-[#171717]'
                    : 'text-[#737373]'
                )}
              >
                <Columns2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="División vertical"
                onClick={() => setDualOrientation('vertical')}
                className={cn(
                  'rounded p-1',
                  dualOrientation === 'vertical'
                    ? 'bg-[#F7F7F7] text-[#171717]'
                    : 'text-[#737373]'
                )}
              >
                <Rows2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}
        </div>

        <div className="hidden items-center gap-2 text-xs text-[#737373] md:flex">
          <span>WebContentsView · Sesiones aisladas</span>
        </div>
      </header>

      {/* Main area */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          ref={containerRef}
          className={cn('grid min-h-0 min-w-0 flex-1 gap-px bg-[#E5E7EB]', gridClass)}
        >
          {Array.from({ length: slotCount }).map((_, idx) => {
            const providerId = workspaceSlots[idx]
            const def = AI_PROVIDER_MAP[providerId]
            const status = browserStatuses[providerId]
            const isClosed = Boolean(closedSlots[idx])

            return (
              <div key={idx} className="flex min-h-0 min-w-0 flex-col bg-white">
                {/* Per-panel bar */}
                <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F7F7F7] px-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <Select
                      aria-label={`Seleccionar plataforma para panel ${idx + 1}`}
                      value={providerId}
                      onChange={(e) => {
                        setClosedSlots((prev) => ({ ...prev, [idx]: false }))
                        setSlotProvider(idx, e.target.value as AIProviderId)
                      }}
                      className="h-6 w-36 border-[#E5E7EB] bg-white px-2 py-0 text-xs"
                    >
                      {AI_PROVIDERS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                    {status?.isLoading ? (
                      <Badge tone="outline">Cargando…</Badge>
                    ) : status?.compatibilityState === 'error' ? (
                      <Badge tone="danger">Error</Badge>
                    ) : isClosed ? (
                      <Badge tone="outline">Cerrada</Badge>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      title={`Enviar selección o portapapeles de ${def.name} al Embudo DeepSeek`}
                      onClick={() => {
                        void window.simbiosis.funnel
                          .captureFromProvider({
                            providerId,
                            projectId: activeProjectId || null
                          })
                          .then((res) => {
                            if (res.ok && res.data) {
                              pushToast(
                                res.data.duplicate
                                  ? 'Duplicado omitido en el Embudo DeepSeek.'
                                  : `Capturado desde ${def.name} (${res.data.usedSelection ? 'selección' : 'portapapeles'}) → Embudo DeepSeek`,
                                res.data.duplicate ? 'neutral' : 'success'
                              )
                            } else {
                              pushToast(
                                res.error ?? 'Selecciona o copia texto antes de capturar.',
                                'error'
                              )
                            }
                          })
                      }}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      title="Atrás"
                      disabled={!status?.canGoBack || isClosed}
                      onClick={() => void window.simbiosis.browser.goBack(providerId)}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      title="Adelante"
                      disabled={!status?.canGoForward || isClosed}
                      onClick={() => void window.simbiosis.browser.goForward(providerId)}
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      title="Recargar"
                      disabled={isClosed}
                      onClick={() => void window.simbiosis.browser.reload(providerId)}
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      title="Abrir en navegador externo"
                      onClick={() => void window.simbiosis.browser.openExternal(providerId)}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      title="Reiniciar sesión de esta plataforma"
                      onClick={() => void handleClearSession(providerId)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                    {!isClosed ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        title="Cerrar vista y liberar memoria"
                        onClick={() => handleCloseSlot(idx)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                  </div>
                </div>

                {/* Native WebContentsView target rect */}
                <div
                  ref={(el) => {
                    slotRefs.current[idx] = el
                  }}
                  className="relative flex min-h-0 flex-1 items-center justify-center bg-white"
                >
                  {isClosed ? (
                    <div className="max-w-xs p-6 text-center">
                      <p className="text-sm font-medium text-[#171717]">
                        Vista de {def.name} cerrada
                      </p>
                      <p className="mt-1 text-xs text-[#737373]">
                        La sesión persistente se conserva intacta. Puedes volver a abrirla cuando lo necesites.
                      </p>
                      <div className="mt-4 flex items-center justify-center gap-2">
                        <Button size="sm" variant="primary" onClick={() => handleReopenSlot(idx)}>
                          Reabrir vista
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void window.simbiosis.browser.openExternal(providerId)}
                        >
                          Externo
                        </Button>
                      </div>
                    </div>
                  ) : status?.lastError ? (
                    <div className="max-w-md p-6 text-center">
                      <p className="text-sm font-medium text-[#991b1b]">
                        No se pudo cargar {def.name}
                      </p>
                      <p className="mt-1 text-xs text-[#737373]">{status.lastError}</p>
                      <p className="mt-2 text-xs text-[#737373]">
                        Algunas plataformas restringen navegadores embebidos. Puedes reintentar o abrirla en Chrome/Firefox.
                      </p>
                      <div className="mt-4 flex items-center justify-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void window.simbiosis.browser.reload(providerId)}
                        >
                          Reintentar
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => void window.simbiosis.browser.openExternal(providerId)}
                        >
                          Abrir en navegador externo
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center text-xs text-[#737373]">
                      <p className="font-medium text-[#171717]">{def.name}</p>
                      <p className="mt-0.5">{def.url}</p>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Focus mode side context panel */}
        {workspaceMode === 'focus' ? (
          <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[#E5E7EB] bg-white">
            <div className="border-b border-[#E5E7EB] p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#737373]">
                Contexto de Focus
              </p>
              <h2 className="mt-1 truncate text-sm font-semibold text-[#171717]">
                {activeProject ? activeProject.name : 'Sin proyecto activo'}
              </h2>
              {activeProject?.description ? (
                <p className="mt-1 text-xs text-[#737373]">{activeProject.description}</p>
              ) : (
                <p className="mt-1 text-xs text-[#737373]">
                  Selecciona un proyecto activo desde la sección Proyectos para ver sus tareas y notas aquí.
                </p>
              )}
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-4">
              {activeProject?.objectives ? (
                <div>
                  <h3 className="text-xs font-semibold text-[#171717]">Objetivos</h3>
                  <p className="mt-1 whitespace-pre-wrap text-xs text-[#737373]">
                    {activeProject.objectives}
                  </p>
                </div>
              ) : null}

              <div>
                <h3 className="text-xs font-semibold text-[#171717]">
                  Tareas del proyecto ({focusTasks.length})
                </h3>
                {focusTasks.length > 0 ? (
                  <ul className="mt-2 space-y-1.5">
                    {focusTasks.slice(0, 8).map((t) => (
                      <li
                        key={t.id}
                        className="rounded border border-[#E5E7EB] bg-[#F7F7F7] px-2.5 py-1.5 text-xs text-[#171717]"
                      >
                        <p className="font-medium">{t.title}</p>
                        <p className="text-[11px] text-[#737373]">{t.status}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-[#737373]">Sin tareas asociadas.</p>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#171717]">
                  Notas ({focusNotes.length})
                </h3>
                {focusNotes.length > 0 ? (
                  <ul className="mt-2 space-y-1.5">
                    {focusNotes.slice(0, 6).map((n) => (
                      <li
                        key={n.id}
                        className="rounded border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs"
                      >
                        <p className="font-medium text-[#171717]">{n.title}</p>
                        {n.content ? (
                          <p className="mt-0.5 line-clamp-3 text-[#737373]">{n.content}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-[#737373]">Sin notas registradas.</p>
                )}
              </div>
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  )
}
