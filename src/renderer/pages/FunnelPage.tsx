import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ClipboardPaste,
  Copy,
  ExternalLink,
  Filter,
  KeyRound,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2
} from 'lucide-react'
import type {
  ApiProviderConfig,
  DshStatus,
  FunnelItem,
  FunnelRun,
  FunnelSource,
  HarnessModeId
} from '@shared/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Textarea
} from '@renderer/components/ui/primitives'
import { useAppStore } from '@renderer/stores/useAppStore'
import { cn, formatDateTime } from '@renderer/utils/cn'

const HARNESS_MODE_OPTIONS: Array<{ id: HarnessModeId; name: string; desc: string }> = [
  {
    id: 'sintesis',
    name: 'Síntesis Maestra',
    desc: 'Consolida respuestas eliminando ruido y redundancia.'
  },
  {
    id: 'arbitraje',
    name: 'Arbitraje y Contradicciones',
    desc: 'Compara fuentes y expone contradicciones o vacíos.'
  },
  {
    id: 'auditoria_zeus',
    name: 'Auditoría Zeus (4 Pilares)',
    desc: 'Puntos ciegos, material crudo, instrumental y oráculos.'
  },
  {
    id: 'fusion_codigo',
    name: 'Fusión de Código',
    desc: 'Une el mejor código de cada IA con tipado y seguridad.'
  },
  {
    id: 'plan_ejecutable',
    name: 'Plan Ejecutable',
    desc: 'Convierte ideas en pasos con criterios de aceptación.'
  },
  {
    id: 'personalizado',
    name: 'Personalizado',
    desc: 'Usa tu propio system prompt para el arnés.'
  }
]

const SOURCE_LABELS: Record<FunnelSource, string> = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  deepseek: 'DeepSeek Web',
  clipboard: 'Portapapeles',
  manual: 'Manual'
}

export function FunnelPage(): React.ReactElement {
  const navigate = useNavigate()
  const activeProjectId = useAppStore((s) => s.settings.activeProjectId)
  const pushToast = useAppStore((s) => s.pushToast)

  const [items, setItems] = useState<FunnelItem[]>([])
  const [runs, setRuns] = useState<FunnelRun[]>([])
  const [deepseekConfig, setDeepseekConfig] = useState<ApiProviderConfig | null>(null)
  const [dshStatus, setDshStatus] = useState<DshStatus | null>(null)
  const [dshBusy, setDshBusy] = useState(false)

  const [manualOpen, setManualOpen] = useState(false)
  const [manualForm, setManualForm] = useState({
    source: 'chatgpt' as FunnelSource,
    title: '',
    content: ''
  })

  const [mode, setMode] = useState<HarnessModeId>('auditoria_zeus')
  const [model, setModel] = useState('deepseek-chat')
  const [temperature, setTemperature] = useState(0.3)
  const [instruction, setInstruction] = useState('')
  const [customSystemPrompt, setCustomSystemPrompt] = useState('')
  const [running, setRunning] = useState(false)
  const [activeRunId, setActiveRunId] = useState<string | null>(null)

  const loadAll = async () => {
    const [itemsRes, runsRes, cfgRes, dshRes] = await Promise.all([
      window.simbiosis.funnel.listItems(),
      window.simbiosis.funnel.listRuns(),
      window.simbiosis.api.listConfigs(),
      window.simbiosis.dsh.getStatus()
    ])
    if (itemsRes.ok && itemsRes.data) setItems(itemsRes.data)
    if (runsRes.ok && runsRes.data) {
      setRuns(runsRes.data)
      if (!activeRunId && runsRes.data.length > 0) {
        setActiveRunId(runsRes.data[0].id)
      }
    }
    if (cfgRes.ok && cfgRes.data) {
      const ds = cfgRes.data.find((c) => c.providerId === 'deepseek') ?? null
      setDeepseekConfig(ds)
      if (ds?.model) setModel(ds.model)
    }
    if (dshRes.ok && dshRes.data) {
      setDshStatus(dshRes.data)
    }
  }

  const refreshDsh = async () => {
    const res = await window.simbiosis.dsh.getStatus()
    if (res.ok && res.data) setDshStatus(res.data)
  }

  const handleCopyPackageForDsh = async () => {
    if (selectedItems.length === 0) {
      pushToast('Selecciona al menos una fuente del embudo.', 'error')
      return
    }
    const res = await window.simbiosis.funnel.buildPackage({
      itemIds: selectedItems.map((i) => i.id),
      mode,
      instruction,
      customSystemPrompt,
      model,
      temperature,
      projectId: activeProjectId || null
    })
    if (res.ok && typeof res.data === 'string') {
      await window.simbiosis.clipboard.writeText(res.data)
      pushToast('Paquete Zeus copiado al portapapeles para pegar en dsh', 'success')
    } else {
      pushToast(res.error ?? 'No se pudo generar el paquete.', 'error')
    }
  }

  const handleStartDsh = async (startMode: 'source' | 'npx') => {
    setDshBusy(true)
    const res = await window.simbiosis.dsh.start(startMode)
    setDshBusy(false)
    if (res.ok && res.data) {
      setDshStatus(res.data)
      pushToast(
        res.data.lastError
          ? res.data.lastError
          : 'DeepSeek Harness (dsh) iniciándose en http://127.0.0.1:3080',
        res.data.lastError ? 'error' : 'success'
      )
    }
  }

  const handleStopDsh = async () => {
    setDshBusy(true)
    await window.simbiosis.dsh.stop()
    await refreshDsh()
    setDshBusy(false)
    pushToast('DeepSeek Harness (dsh) detenido')
  }

  useEffect(() => {
    void loadAll()
  }, [])

  const selectedItems = useMemo(() => items.filter((i) => i.selected), [items])
  const totalSelectedTokens = useMemo(
    () => selectedItems.reduce((acc, i) => acc + i.estimatedTokens, 0),
    [selectedItems]
  )
  const activeRun = useMemo(
    () => runs.find((r) => r.id === activeRunId) ?? runs[0] ?? null,
    [activeRunId, runs]
  )

  const handleCaptureClipboard = async () => {
    const res = await window.simbiosis.funnel.captureClipboard(activeProjectId || null)
    if (res.ok && res.data) {
      await loadAll()
      pushToast(
        res.data.duplicate
          ? 'Duplicado omitido (SHA-256 ya presente en el embudo).'
          : 'Texto del portapapeles añadido al embudo.',
        res.data.duplicate ? 'neutral' : 'success'
      )
    } else {
      pushToast(res.error ?? 'No se pudo leer el portapapeles.', 'error')
    }
  }

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!manualForm.content.trim()) return
    const res = await window.simbiosis.funnel.addItem({
      projectId: activeProjectId || null,
      source: manualForm.source,
      title: manualForm.title.trim() || undefined,
      content: manualForm.content
    })
    if (res.ok && res.data) {
      await loadAll()
      setManualOpen(false)
      setManualForm({ source: 'chatgpt', title: '', content: '' })
      pushToast(
        res.data.duplicate
          ? 'Ese resultado ya estaba en el embudo (SHA-256 duplicado).'
          : 'Resultado añadido al embudo.',
        res.data.duplicate ? 'neutral' : 'success'
      )
    } else {
      pushToast(res.error ?? 'Error al añadir resultado.', 'error')
    }
  }

  const handleToggleItem = async (item: FunnelItem) => {
    const res = await window.simbiosis.funnel.updateItem({ id: item.id, selected: !item.selected })
    if (res.ok && res.data) {
      setItems((prev) => prev.map((x) => (x.id === item.id ? res.data! : x)))
    }
  }

  const handleDeleteItem = async (id: string) => {
    const res = await window.simbiosis.funnel.deleteItem(id)
    if (res.ok) {
      setItems((prev) => prev.filter((x) => x.id !== id))
    }
  }

  const handleRunHarness = async () => {
    if (selectedItems.length === 0) {
      pushToast('Selecciona al menos una fuente del embudo.', 'error')
      return
    }
    setRunning(true)
    const res = await window.simbiosis.funnel.runHarness({
      itemIds: selectedItems.map((i) => i.id),
      mode,
      instruction,
      customSystemPrompt,
      model,
      temperature,
      projectId: activeProjectId || null
    })
    setRunning(false)
    if (res.ok && res.data) {
      await loadAll()
      setActiveRunId(res.data.id)
      pushToast(
        res.data.error
          ? res.data.error
          : `Arnés DeepSeek completado (${res.data.latencyMs ?? 0} ms)`,
        res.data.error ? 'error' : 'success'
      )
    } else {
      pushToast(res.error ?? 'No se pudo ejecutar el arnés.', 'error')
    }
  }

  const handleSaveToPromptStudio = async (run: FunnelRun) => {
    const res = await window.simbiosis.prompts.create({
      projectId: activeProjectId || null,
      title: `Embudo DeepSeek (${run.mode})`,
      category: 'Análisis',
      content: run.instruction || `Ejecución de arnés en modo ${run.mode}`,
      lastResult: run.output
    })
    if (res.ok) {
      pushToast('Guardado en Prompt Studio', 'success')
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-6 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
              Embudo DeepSeek
            </h1>
            <Badge tone="warning">Protocolo Zeus</Badge>
          </div>
          <p className="mt-1 text-sm text-[#737373]">
            Captura resultados desde las webs de IA que elijas, deduplícalos por SHA-256 y refínalos con tu API de DeepSeek dentro de delimitadores seguros.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={deepseekConfig?.hasKey ? 'success' : 'danger'}>
            {deepseekConfig?.hasKey
              ? `DeepSeek API lista (${deepseekConfig.maskedKey})`
              : 'Falta API key DeepSeek'}
          </Badge>
          {!deepseekConfig?.hasKey ? (
            <Button size="sm" variant="secondary" onClick={() => navigate('/api-studio')}>
              <KeyRound className="h-3.5 w-3.5" />
              Configurar clave
            </Button>
          ) : null}
          <Button size="sm" variant="secondary" onClick={() => void handleCaptureClipboard()}>
            <ClipboardPaste className="h-3.5 w-3.5" />
            Pegar portapapeles
          </Button>
          <Button size="sm" variant="primary" onClick={() => setManualOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Añadir fuente
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Captured Funnel Queue */}
        <Card className="flex flex-col space-y-3 p-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2.5">
            <div>
              <h2 className="text-sm font-semibold text-[#171717]">
                Cola del embudo ({selectedItems.length}/{items.length})
              </h2>
              <p className="text-xs tabular-nums text-[#737373]">
                Presupuesto estimado: ~{totalSelectedTokens.toLocaleString('es-ES')} tokens
              </p>
            </div>
            {items.length > 0 ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  void window.simbiosis.funnel.clearItems().then(() => {
                    setItems([])
                    pushToast('Cola vaciada')
                  })
                }
              >
                Vaciar
              </Button>
            ) : null}
          </div>

          {items.length === 0 ? (
            <EmptyState
              icon={<Filter className="h-5 w-5" />}
              title="Sin resultados capturados"
              description="En AI Workspace pulsa el botón de embudo en cualquier web (ChatGPT, Claude, Gemini o DeepSeek), o pega aquí el portapapeles."
            />
          ) : (
            <ul className="max-h-[480px] space-y-2 overflow-y-auto pr-1">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    'rounded-md border p-3 transition-colors',
                    item.selected
                      ? 'border-[#171717] bg-[#F7F7F7]'
                      : 'border-[#E5E7EB] bg-white opacity-75'
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={() => void handleToggleItem(item)}
                      className="mt-1"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <p className="truncate text-xs font-semibold text-[#171717]">
                          {item.title}
                        </p>
                        <div className="flex items-center gap-1">
                          <Badge tone="outline">{SOURCE_LABELS[item.source]}</Badge>
                          <Badge tone={item.status === 'procesado' ? 'success' : 'neutral'}>
                            {item.status === 'procesado' ? 'Procesado' : 'En cola'}
                          </Badge>
                        </div>
                      </div>
                      <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs text-[#737373]">
                        {item.content}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[10px] text-[#737373]">
                        <span className="font-mono">
                          sha256:{item.contentSha256.slice(0, 8)} · ~{item.estimatedTokens} tok
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteItem(item.id)}
                          className="text-[#737373] hover:text-[#991b1b]"
                          title="Eliminar fuente"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Right: DeepSeek Harness Control & Output */}
        <div className="space-y-5 lg:col-span-7">
          <Card className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#171717]">Arnés DeepSeek API</h2>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#737373]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Aislamiento anti-inyección XML
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Field label="Modo quirúrgico del arnés">
                  <Select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as HarnessModeId)}
                  >
                    {HARNESS_MODE_OPTIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} — {m.desc}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="Modelo DeepSeek">
                <Select value={model} onChange={(e) => setModel(e.target.value)}>
                  <option value="deepseek-chat">deepseek-chat</option>
                  <option value="deepseek-reasoner">deepseek-reasoner</option>
                </Select>
              </Field>
            </div>

            {mode === 'personalizado' ? (
              <Field label="System prompt personalizado del arnés">
                <Textarea
                  value={customSystemPrompt}
                  onChange={(e) => setCustomSystemPrompt(e.target.value)}
                  placeholder="Define las reglas exactas con las que DeepSeek procesará las fuentes capturadas…"
                  className="min-h-[84px] text-xs"
                />
              </Field>
            ) : null}

            <Field label="Instrucción adicional para este lote (opcional)">
              <Textarea
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Ej. Prioriza seguridad, detecta contradicciones y entrega una recomendación final lista para implementar…"
                className="min-h-[72px]"
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-[#737373]">
                Temperatura:
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="2"
                  value={temperature}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                  className="h-7 w-16 rounded border border-[#E5E7EB] px-2 text-xs text-[#171717]"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={selectedItems.length === 0}
                  onClick={() => void handleCopyPackageForDsh()}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copiar paquete para dsh
                </Button>
                <Button
                  variant="primary"
                  disabled={running || selectedItems.length === 0}
                  onClick={() => void handleRunHarness()}
                >
                  <Play className="h-4 w-4" />
                  {running ? 'Procesando con DeepSeek…' : 'Ejecutar Arnés DeepSeek'}
                </Button>
              </div>
            </div>
          </Card>

          <Card className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#171717]">
                  DeepSeek Harness oficial (`deepseek-ai/deepseek-harness`)
                </h2>
                <p className="text-xs text-[#737373]">
                  {dshStatus?.repoPresent
                    ? `Repositorio clonado detectado en integrations/deepseek-harness`
                    : 'Repositorio no detectado localmente; puedes iniciarlo vía npx.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={dshStatus?.reachable ? 'success' : dshStatus?.running ? 'warning' : 'outline'}>
                  {dshStatus?.reachable
                    ? 'Activo :3080'
                    : dshStatus?.running
                      ? 'Iniciando…'
                      : 'Detenido'}
                </Badge>
                <Button size="icon" variant="ghost" title="Actualizar estado" onClick={() => void refreshDsh()}>
                  <RefreshCw className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <p className="text-[11px] text-[#737373]">
              Aviso de seguridad (SAFETY.md): `dsh` es software experimental en vista previa. Al iniciarlo desde SIMBIOSIS AI, tu clave `DEEPSEEK_API_KEY` se inyecta únicamente en memoria del proceso (no se escribe en disco).
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {!dshStatus?.running ? (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={dshBusy}
                    onClick={() => void handleStartDsh('npx')}
                  >
                    <Play className="h-3.5 w-3.5" />
                    Iniciar dsh (npx)
                  </Button>
                  {dshStatus?.repoPresent ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={dshBusy || !dshStatus.hasNodeModules}
                      title={
                        dshStatus.hasNodeModules
                          ? 'Iniciar desde el repositorio clonado'
                          : 'Ejecuta pnpm install && pnpm run build en integrations/deepseek-harness'
                      }
                      onClick={() => void handleStartDsh('source')}
                    >
                      Iniciar desde repo local
                    </Button>
                  ) : null}
                </>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => void window.simbiosis.dsh.openWeb()}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Abrir dsh Web (:3080)
                  </Button>
                  {dshStatus.managedByApp ? (
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={dshBusy}
                      onClick={() => void handleStopDsh()}
                    >
                      <Square className="h-3.5 w-3.5" />
                      Detener
                    </Button>
                  ) : null}
                </>
              )}
            </div>
            {dshStatus?.lastError ? (
              <p className="rounded border border-[#fecaca] bg-[#fef2f2] px-2.5 py-1.5 text-xs text-[#991b1b]">
                {dshStatus.lastError}
              </p>
            ) : null}
            {dshStatus && dshStatus.logTail.length > 0 ? (
              <pre className="max-h-28 overflow-auto rounded border border-[#E5E7EB] bg-[#F7F7F7] p-2 font-mono text-[10px] text-[#737373]">
                {dshStatus.logTail.slice(-10).join('\n')}
              </pre>
            ) : null}
          </Card>

          <Card className="space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#171717]">Resultado refinado</h2>
              {runs.length > 0 ? (
                <Select
                  value={activeRun?.id ?? ''}
                  onChange={(e) => setActiveRunId(e.target.value)}
                  className="h-7 w-64 text-xs"
                >
                  {runs.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.mode} · {r.model} · {formatDateTime(r.createdAt)}
                    </option>
                  ))}
                </Select>
              ) : null}
            </div>

            {activeRun ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#737373]">
                  <Badge tone={activeRun.error ? 'danger' : 'success'}>
                    {activeRun.error ? 'Error' : activeRun.model}
                  </Badge>
                  {activeRun.latencyMs !== null ? <span>{activeRun.latencyMs} ms</span> : null}
                  {activeRun.promptTokens !== null || activeRun.completionTokens !== null ? (
                    <span className="tabular-nums">
                      {activeRun.promptTokens ?? 0}↑ / {activeRun.completionTokens ?? 0}↓ tokens
                    </span>
                  ) : null}
                  <span>{activeRun.itemIds.length} fuente(s)</span>
                </div>
                <pre
                  className={cn(
                    'max-h-[380px] overflow-auto whitespace-pre-wrap break-words rounded-md border p-4 font-sans text-sm leading-relaxed',
                    activeRun.error
                      ? 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]'
                      : 'border-[#E5E7EB] bg-[#F7F7F7] text-[#171717]'
                  )}
                >
                  {activeRun.error || activeRun.output}
                </pre>
                {!activeRun.error ? (
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void handleSaveToPromptStudio(activeRun)}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Guardar en Prompt Studio
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        void window.simbiosis.clipboard.writeText(activeRun.output)
                        pushToast('Resultado copiado al portapapeles', 'success')
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copiar resultado
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="py-6 text-center text-xs text-[#737373]">
                Ejecuta el Arnés DeepSeek con las fuentes seleccionadas para ver aquí el resultado estructurado.
              </p>
            )}
          </Card>
        </div>
      </div>

      <Modal
        open={manualOpen}
        title="Añadir resultado al Embudo"
        description="Pega la respuesta generada por una IA web para enviarla al Arnés DeepSeek."
        onClose={() => setManualOpen(false)}
      >
        <form onSubmit={handleAddManual} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Origen">
              <Select
                value={manualForm.source}
                onChange={(e) =>
                  setManualForm((prev) => ({ ...prev, source: e.target.value as FunnelSource }))
                }
              >
                <option value="chatgpt">ChatGPT (Web)</option>
                <option value="claude">Claude (Web)</option>
                <option value="gemini">Google Gemini (Web)</option>
                <option value="deepseek">DeepSeek (Web)</option>
                <option value="manual">Manual</option>
              </Select>
            </Field>
            <Field label="Etiqueta / título (opcional)">
              <Input
                value={manualForm.title}
                onChange={(e) => setManualForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Ej. Propuesta de arquitectura"
              />
            </Field>
          </div>
          <Field label="Contenido capturado">
            <Textarea
              required
              value={manualForm.content}
              onChange={(e) => setManualForm((prev) => ({ ...prev, content: e.target.value }))}
              placeholder="Pega aquí la respuesta exacta…"
              className="min-h-[180px]"
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setManualOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary">
              Enviar al embudo
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
