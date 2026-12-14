import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Columns2,
  Columns3,
  ExternalLink,
  Grid2x2,
  Minus,
  PanelRight,
  Plus,
  RotateCw,
  Rows2,
  Send,
  Square,
  Trash2,
  X
} from 'lucide-react'
import { AI_PROVIDERS, AI_PROVIDER_MAP, WORKSPACE_MODES } from '@shared/constants/providers'
import type { AIProviderId, GitHubRepo, WorkspaceLayoutMode } from '@shared/types'
import { Badge, Button, Select } from '@renderer/components/ui/primitives'
import { useAppStore } from '@renderer/stores/useAppStore'
import { cn } from '@renderer/utils/cn'

function getSlotCount(mode: WorkspaceLayoutMode): number {
  if (mode === 'dual') return 2
  if (mode === 'triple') return 3
  if (mode === 'quad') return 4
  return 1
}

export function WorkspacePage(): React.ReactElement {
  const workspaceMode = useAppStore((s) => s.workspaceMode)
  const dualOrientation = useAppStore((s) => s.dualOrientation)
  const workspaceSlots = useAppStore((s) => s.workspaceSlots)
  const browserStatuses = useAppStore((s) => s.browserStatuses)
  const providers = useAppStore((s) => s.providers)
  const setWorkspaceMode = useAppStore((s) => s.setWorkspaceMode)
  const setDualOrientation = useAppStore((s) => s.setDualOrientation)
  const setSlotProvider = useAppStore((s) => s.setSlotProvider)
  const pushToast = useAppStore((s) => s.pushToast)

  const slotRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null])
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [closedSlots, setClosedSlots] = useState<Record<number, boolean>>({})
  const [focusRepos, setFocusRepos] = useState<GitHubRepo[]>([])

  // ChatHub-inspired Prompt Broadcast bar
  const [broadcastOpen, setBroadcastOpen] = useState(false)
  const [broadcastText, setBroadcastText] = useState('')
  const [broadcastPressEnter, setBroadcastPressEnter] = useState(false)
  const [broadcastBusy, setBroadcastBusy] = useState(false)
  const [broadcastTargets, setBroadcastTargets] = useState<Record<string, boolean>>({})

  const enabledProviders = useMemo(() => {
    const enabled = providers.filter((p) => p.enabled)
    if (enabled.length > 0) {
      return enabled.map((p) => AI_PROVIDER_MAP[p.id]).filter(Boolean)
    }
    return AI_PROVIDERS.filter((p) => p.defaultEnabled)
  }, [providers])

  useEffect(() => {
    if (workspaceMode !== 'focus') return
    void window.simbiosis.github.listRepos().then((res) => {
      if (res.ok && res.data) setFocusRepos(res.data.slice(0, 10))
    })
  }, [workspaceMode])

  const slotCount = getSlotCount(workspaceMode)

  const visibleProviderIds = useMemo(() => {
    const ids: AIProviderId[] = []
    for (let i = 0; i < slotCount; i++) {
      if (!closedSlots[i] && !ids.includes(workspaceSlots[i])) {
        ids.push(workspaceSlots[i])
      }
    }
    return ids
  }, [closedSlots, slotCount, workspaceSlots])

  // Keyboard shortcuts (Ctrl+1..4 layouts, Ctrl+B broadcast bar)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inEditable =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (!e.ctrlKey && !e.metaKey) return
      if (e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setBroadcastOpen((v) => !v)
        return
      }
      if (inEditable) return
      if (e.key === '1') {
        e.preventDefault()
        setWorkspaceMode('single')
      } else if (e.key === '2') {
        e.preventDefault()
        setWorkspaceMode('dual')
      } else if (e.key === '3') {
        e.preventDefault()
        setWorkspaceMode('triple')
      } else if (e.key === '4') {
        e.preventDefault()
        setWorkspaceMode('quad')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setWorkspaceMode])

  const syncBounds = useCallback(() => {
    const slots: Array<{
      providerId: AIProviderId
      bounds: { x: number; y: number; width: number; height: number }
    }> = []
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
  }, [syncBounds, broadcastOpen])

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

  const handleSwapWithNext = (index: number) => {
    const nextIndex = (index + 1) % slotCount
    const a = workspaceSlots[index]
    const b = workspaceSlots[nextIndex]
    setSlotProvider(index, b)
    setSlotProvider(nextIndex, a)
  }

  const handleZoom = (providerId: AIProviderId, delta: number | 'reset') => {
    const current = browserStatuses[providerId]?.zoomFactor ?? 1
    const next = delta === 'reset' ? 1 : Math.max(0.5, Math.min(1.5, Number((current + delta).toFixed(2))))
    void window.simbiosis.browser.setZoom(providerId, next)
  }

  const handleClearSession = async (providerId: AIProviderId) => {
    const res = await window.simbiosis.browser.clearSession(providerId)
    if (res.ok) {
      pushToast(`Sesión reiniciada para ${AI_PROVIDER_MAP[providerId].name}`, 'success')
    } else {
      pushToast(res.error ?? 'No se pudo reiniciar la sesión', 'error')
    }
  }

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault()
    const prompt = broadcastText.trim()
    if (!prompt || broadcastBusy) return
    const targetIds = visibleProviderIds.filter((id) => broadcastTargets[id] !== false)
    if (targetIds.length === 0) {
      pushToast('Selecciona al menos una vista activa para enviar.', 'error')
      return
    }
    setBroadcastBusy(true)
    const res = await window.simbiosis.browser.broadcastPrompt({
      providerIds: targetIds,
      prompt,
      pressEnter: broadcastPressEnter
    })
    setBroadcastBusy(false)
    if (res.ok && res.data) {
      const inserted = res.data.filter((r) => r.method === 'inserted').length
      const fallback = res.data.filter((r) => r.method === 'clipboard_fallback').length
      setBroadcastText('')
      pushToast(
        `Broadcast: ${inserted} insertado(s)${fallback > 0 ? `, ${fallback} en portapapeles (Ctrl+V)` : ''}`,
        'success'
      )
    } else {
      pushToast(res.error ?? 'Error al enviar el prompt simultáneo', 'error')
    }
  }

  const gridClass =
    workspaceMode === 'quad'
      ? 'grid-cols-2 grid-rows-2'
      : workspaceMode === 'triple'
        ? 'grid-cols-3 grid-rows-1'
        : workspaceMode === 'dual'
          ? dualOrientation === 'horizontal'
            ? 'grid-cols-2 grid-rows-1'
            : 'grid-cols-1 grid-rows-2'
          : 'grid-cols-1 grid-rows-1'

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-white">
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] bg-white px-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          <h1 className="text-sm font-semibold text-[#171717] whitespace-nowrap">AI Workspace</h1>
          <span className="h-4 w-px bg-[#D4D4D4]" />
          <div className="flex items-center rounded-md border border-[#E5E7EB] bg-[#F7F7F7] p-0.5">
            {WORKSPACE_MODES.map((m) => {
              const Icon =
                m.id === 'single'
                  ? Square
                  : m.id === 'dual'
                    ? Columns2
                    : m.id === 'triple'
                      ? Columns3
                      : m.id === 'quad'
                        ? Grid2x2
                        : PanelRight
              return (
                <button
                  key={m.id}
                  type="button"
                  title={`${m.description}${m.shortcut ? ` (${m.shortcut})` : ''}`}
                  onClick={() => setWorkspaceMode(m.id)}
                  className={cn(
                    'inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors whitespace-nowrap',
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

        <Button
          size="sm"
          variant={broadcastOpen ? 'primary' : 'secondary'}
          onClick={() => setBroadcastOpen((v) => !v)}
          title="Envío simultáneo a múltiples paneles (Ctrl+B)"
        >
          <Send className="h-3.5 w-3.5" />
          Broadcast
        </Button>
      </header>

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
            const zoomPct = Math.round((status?.zoomFactor ?? 1) * 100)

            return (
              <div key={idx} className="flex min-h-0 min-w-0 flex-col bg-white">
                <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F7F7F7] px-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <Select
                      aria-label={`Seleccionar plataforma para panel ${idx + 1}`}
                      value={providerId}
                      onChange={(e) => {
                        setClosedSlots((prev) => ({ ...prev, [idx]: false }))
                        setSlotProvider(idx, e.target.value as AIProviderId)
                      }}
                      className="h-6 w-36 border-[#E5E7EB] bg-white px-2 py-0 text-xs"
                    >
                      {enabledProviders.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                      {!enabledProviders.some((p) => p.id === providerId) ? (
                        <option value={providerId}>{def.name}</option>
                      ) : null}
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
                    {slotCount > 1 ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        title="Intercambiar con siguiente panel"
                        onClick={() => handleSwapWithNext(idx)}
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      title="Reducir zoom"
                      disabled={isClosed}
                      onClick={() => handleZoom(providerId, -0.1)}
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <button
                      type="button"
                      onClick={() => handleZoom(providerId, 'reset')}
                      title="Restablecer zoom a 100%"
                      className="px-0.5 text-[10px] tabular-nums text-[#737373] hover:text-[#171717]"
                    >
                      {zoomPct}%
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      title="Aumentar zoom"
                      disabled={isClosed}
                      onClick={() => handleZoom(providerId, 0.1)}
                    >
                      <Plus className="h-3 w-3" />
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
                        La sesión persistente se conserva intacta.
                      </p>
                      <div className="mt-4 flex items-center justify-center gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => setClosedSlots((prev) => ({ ...prev, [idx]: false }))}
                        >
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

        {workspaceMode === 'focus' ? (
          <aside className="flex h-full w-72 shrink-0 flex-col border-l border-[#E5E7EB] bg-white">
            <div className="border-b border-[#E5E7EB] p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#737373]">
                GitHub reciente
              </p>
              <h2 className="mt-1 text-sm font-semibold text-[#171717]">Repositorios</h2>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {focusRepos.length > 0 ? (
                focusRepos.map((repo) => (
                  <button
                    key={repo.id}
                    type="button"
                    onClick={() => void window.simbiosis.shell.openExternal(repo.htmlUrl)}
                    className="w-full rounded-md border border-[#E5E7EB] bg-[#F7F7F7] px-3 py-2 text-left text-xs transition-colors hover:border-[#171717]"
                  >
                    <p className="truncate font-medium text-[#171717]">{repo.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#737373]">
                      {repo.language || repo.defaultBranch}
                    </p>
                  </button>
                ))
              ) : (
                <p className="p-2 text-xs text-[#737373]">
                  Conecta GitHub para ver tus repositorios recientes aquí.
                </p>
              )}
            </div>
          </aside>
        ) : null}
      </div>

      {/* ChatHub-style unified Prompt Broadcast bar */}
      {broadcastOpen ? (
        <form
          onSubmit={handleBroadcast}
          className="shrink-0 space-y-2 border-t border-[#E5E7EB] bg-[#F7F7F7] px-4 py-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#737373]">Enviar a:</span>
              {visibleProviderIds.map((id) => {
                const checked = broadcastTargets[id] !== false
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      setBroadcastTargets((prev) => ({ ...prev, [id]: !checked }))
                    }
                    className={cn(
                      'rounded border px-2 py-0.5 text-[11px] font-medium transition-colors',
                      checked
                        ? 'border-[#171717] bg-[#171717] text-white'
                        : 'border-[#E5E7EB] bg-white text-[#737373]'
                    )}
                  >
                    {AI_PROVIDER_MAP[id].name}
                  </button>
                )
              })}
            </div>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[#737373]">
              <input
                type="checkbox"
                checked={broadcastPressEnter}
                onChange={(e) => setBroadcastPressEnter(e.target.checked)}
              />
              Presionar Enter automáticamente
            </label>
          </div>
          <div className="flex items-end gap-2">
            <textarea
              value={broadcastText}
              onChange={(e) => setBroadcastText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  void handleBroadcast(e)
                }
              }}
              placeholder="Escribe un solo prompt para enviarlo a las vistas seleccionadas… (Ctrl+Enter)"
              className="min-h-[44px] max-h-28 flex-1 rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={broadcastBusy || !broadcastText.trim()}
            >
              <Send className="h-4 w-4" />
              {broadcastBusy ? 'Enviando…' : 'Enviar'}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  )
}
