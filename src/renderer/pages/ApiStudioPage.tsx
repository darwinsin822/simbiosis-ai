import React, { useEffect, useState } from 'react'
import {
  CheckCircle2,
  Copy,
  KeyRound,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Zap
} from 'lucide-react'
import { API_PROVIDER_DEFAULTS } from '@shared/constants/providers'
import type {
  AIProviderId,
  ApiConversation,
  ApiMessage,
  ApiProviderConfig,
  ApiTestResult
} from '@shared/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Textarea
} from '@renderer/components/ui/primitives'
import { useAppStore } from '@renderer/stores/useAppStore'
import { cn, formatDateTime } from '@renderer/utils/cn'

const ORDERED_IDS: AIProviderId[] = ['deepseek', 'chatgpt', 'claude', 'gemini']

export function ApiStudioPage(): React.ReactElement {
  const pushToast = useAppStore((s) => s.pushToast)
  const [tab, setTab] = useState<'chat' | 'keys'>('chat')
  const [configs, setConfigs] = useState<ApiProviderConfig[]>([])
  const [conversations, setConversations] = useState<ApiConversation[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ApiMessage[]>([])

  const [selectedProviders, setSelectedProviders] = useState<AIProviderId[]>(['deepseek'])
  const [promptInput, setPromptInput] = useState('')
  const [systemOverride, setSystemOverride] = useState('')
  const [sending, setSending] = useState(false)

  // Key editing state per provider
  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({})
  const [formDrafts, setFormDrafts] = useState<
    Record<
      string,
      { baseUrl: string; model: string; systemPrompt: string; temperature: number; enabled: boolean }
    >
  >({})
  const [testingId, setTestingId] = useState<AIProviderId | null>(null)
  const [testResults, setTestResults] = useState<Record<string, ApiTestResult>>({})

  const loadConfigs = async () => {
    const res = await window.simbiosis.api.listConfigs()
    if (res.ok && res.data) {
      setConfigs(res.data)
      const nextForms: typeof formDrafts = {}
      for (const c of res.data) {
        nextForms[c.providerId] = {
          baseUrl: c.baseUrl,
          model: c.model,
          systemPrompt: c.systemPrompt,
          temperature: c.temperature,
          enabled: c.enabled
        }
      }
      setFormDrafts(nextForms)
    }
  }

  const loadConversations = async () => {
    const res = await window.simbiosis.api.listConversations()
    if (res.ok && res.data) {
      setConversations(res.data)
      if (!activeConvId && res.data.length > 0) {
        setActiveConvId(res.data[0].id)
      }
    }
  }

  useEffect(() => {
    void loadConfigs()
    void loadConversations()
  }, [])

  useEffect(() => {
    if (!activeConvId) {
      setMessages([])
      return
    }
    void window.simbiosis.api.listMessages(activeConvId).then((res) => {
      if (res.ok && res.data) setMessages(res.data)
    })
  }, [activeConvId])

  const configuredIds = new Set(configs.filter((c) => c.hasKey).map((c) => c.providerId))

  const toggleProvider = (id: AIProviderId) => {
    setSelectedProviders((prev) => {
      if (prev.includes(id)) {
        return prev.length === 1 ? prev : prev.filter((item) => item !== id)
      }
      return [...prev, id]
    })
  }

  const handleNewConversation = async () => {
    const title = `Conversación ${new Date().toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit'
    })}`
    const res = await window.simbiosis.api.createConversation({ title })
    if (res.ok && res.data) {
      setConversations((prev) => [res.data!, ...prev])
      setActiveConvId(res.data.id)
      setMessages([])
    }
  }

  const handleDeleteConversation = async (id: string) => {
    const res = await window.simbiosis.api.deleteConversation(id)
    if (res.ok) {
      setConversations((prev) => prev.filter((c) => c.id !== id))
      if (activeConvId === id) {
        setActiveConvId(null)
        setMessages([])
      }
    }
  }

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const prompt = promptInput.trim()
    if (!prompt || sending) return

    let targetConvId = activeConvId
    if (!targetConvId) {
      const title = prompt.slice(0, 48)
      const created = await window.simbiosis.api.createConversation({ title })
      if (!created.ok || !created.data) {
        pushToast(created.error ?? 'No se pudo crear la conversación', 'error')
        return
      }
      targetConvId = created.data.id
      setConversations((prev) => [created.data!, ...prev])
      setActiveConvId(targetConvId)
    }

    setSending(true)
    setPromptInput('')
    const res = await window.simbiosis.api.sendChat({
      conversationId: targetConvId,
      providerIds: selectedProviders,
      prompt,
      systemOverride: systemOverride.trim() || undefined
    })
    setSending(false)

    if (res.ok && res.data) {
      setMessages((prev) => [...prev, res.data!.userMessage, ...res.data!.replies])
      void loadConversations()
    } else {
      pushToast(res.error ?? 'Error al enviar el mensaje', 'error')
      setPromptInput(prompt)
    }
  }

  const handleSaveConfig = async (providerId: AIProviderId) => {
    const draft = formDrafts[providerId]
    if (!draft) return
    const res = await window.simbiosis.api.saveConfig({
      providerId,
      apiKey: keyDrafts[providerId]?.trim() || undefined,
      baseUrl: draft.baseUrl,
      model: draft.model,
      systemPrompt: draft.systemPrompt,
      temperature: Number(draft.temperature),
      enabled: draft.enabled
    })
    if (res.ok && res.data) {
      setKeyDrafts((prev) => ({ ...prev, [providerId]: '' }))
      await loadConfigs()
      pushToast(`Configuración de ${API_PROVIDER_DEFAULTS[providerId].name} guardada`, 'success')
    } else {
      pushToast(res.error ?? 'Error al guardar configuración', 'error')
    }
  }

  const handleDeleteKey = async (providerId: AIProviderId) => {
    const res = await window.simbiosis.api.deleteKey(providerId)
    if (res.ok) {
      await loadConfigs()
      pushToast(`API key de ${API_PROVIDER_DEFAULTS[providerId].name} eliminada`)
    }
  }

  const handleTestConnection = async (providerId: AIProviderId) => {
    setTestingId(providerId)
    // Save unsaved edits before testing if user entered a key
    if (keyDrafts[providerId]?.trim()) {
      await handleSaveConfig(providerId)
    }
    const res = await window.simbiosis.api.testConnection(providerId)
    setTestingId(null)
    if (res.ok && res.data) {
      setTestResults((prev) => ({ ...prev, [providerId]: res.data! }))
      pushToast(res.data.message, res.data.ok ? 'success' : 'error')
    } else {
      pushToast(res.error ?? 'Error al probar conexión', 'error')
    }
  }

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-5 p-6 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">API Studio</h1>
          <p className="mt-1 text-sm text-[#737373]">
            Conecta tus APIs oficiales de DeepSeek, OpenAI, Claude y Google Gemini con claves protegidas en el proceso principal.
          </p>
        </div>
        <div className="flex items-center rounded-md border border-[#E5E7EB] bg-[#F7F7F7] p-0.5">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded px-3 text-xs font-medium',
              tab === 'chat' ? 'bg-white text-[#171717]' : 'text-[#737373]'
            )}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat Multi-API
          </button>
          <button
            type="button"
            onClick={() => setTab('keys')}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded px-3 text-xs font-medium',
              tab === 'keys' ? 'bg-white text-[#171717]' : 'text-[#737373]'
            )}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Claves y Modelos ({configuredIds.size}/4)
          </button>
        </div>
      </header>

      {tab === 'chat' ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 lg:grid-cols-4">
          {/* Conversation list */}
          <Card className="flex flex-col p-3 lg:col-span-1">
            <Button
              size="sm"
              variant="primary"
              className="mb-3 w-full"
              onClick={() => void handleNewConversation()}
            >
              <Plus className="h-3.5 w-3.5" />
              Nueva conversación
            </Button>
            <div className="flex-1 space-y-1 overflow-y-auto">
              {conversations.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#737373]">
                  Aún no hay conversaciones API.
                </p>
              ) : (
                conversations.map((c) => (
                  <div
                    key={c.id}
                    className={cn(
                      'group flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs',
                      activeConvId === c.id
                        ? 'border-[#171717] bg-[#F7F7F7] font-medium text-[#171717]'
                        : 'border-transparent hover:bg-[#F7F7F7]'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveConvId(c.id)}
                      className="min-w-0 flex-1 truncate text-left"
                    >
                      {c.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteConversation(c.id)}
                      className="text-[#737373] opacity-0 hover:text-[#991b1b] group-hover:opacity-100"
                      title="Eliminar conversación"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Chat panel */}
          <Card className="flex min-h-[520px] flex-col p-4 lg:col-span-3">
            {/* Provider chips */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs text-[#737373]">Enviar a:</span>
                {ORDERED_IDS.map((id) => {
                  const active = selectedProviders.includes(id)
                  const ready = configuredIds.has(id)
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleProvider(id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'border-[#171717] bg-[#171717] text-white'
                          : 'border-[#E5E7EB] bg-white text-[#171717] hover:bg-[#F7F7F7]'
                      )}
                    >
                      <span>{API_PROVIDER_DEFAULTS[id].name.split(' ')[0]}</span>
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          ready ? 'bg-emerald-400' : 'bg-amber-400'
                        )}
                        title={ready ? 'API key configurada' : 'Falta API key'}
                      />
                    </button>
                  )
                })}
              </div>
              {configuredIds.size === 0 ? (
                <Button size="sm" variant="secondary" onClick={() => setTab('keys')}>
                  <KeyRound className="h-3.5 w-3.5" />
                  Configurar API key
                </Button>
              ) : null}
            </div>

            {/* Messages */}
            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <EmptyState
                  icon={<Zap className="h-5 w-5" />}
                  title="Listo para consultar tus APIs"
                  description="Selecciona una o varias plataformas arriba (por ejemplo DeepSeek + Claude) para enviar la misma consulta y comparar sus respuestas al instante."
                />
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={cn(
                      'rounded-lg border p-3.5 text-sm',
                      m.role === 'user'
                        ? 'ml-auto max-w-[85%] border-[#171717] bg-[#F7F7F7]'
                        : m.error
                          ? 'border-[#fecaca] bg-[#fef2f2]'
                          : 'border-[#E5E7EB] bg-white'
                    )}
                  >
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#737373]">
                      <div className="flex items-center gap-2">
                        <strong className="text-[#171717]">
                          {m.role === 'user'
                            ? 'Tú'
                            : m.providerId
                              ? API_PROVIDER_DEFAULTS[m.providerId].name
                              : 'Asistente'}
                        </strong>
                        {m.model ? <Badge tone="outline">{m.model}</Badge> : null}
                        {m.latencyMs !== null ? (
                          <span className="tabular-nums">{m.latencyMs} ms</span>
                        ) : null}
                        {m.promptTokens !== null || m.completionTokens !== null ? (
                          <span className="tabular-nums">
                            {m.promptTokens ?? 0}↑ / {m.completionTokens ?? 0}↓ tok
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <span>{formatDateTime(m.createdAt)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            void window.simbiosis.clipboard.writeText(m.content)
                            pushToast('Respuesta copiada', 'success')
                          }}
                          className="text-[#737373] hover:text-[#171717]"
                          title="Copiar"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div
                      className={cn(
                        'whitespace-pre-wrap break-words text-sm leading-relaxed',
                        m.error ? 'text-[#991b1b]' : 'text-[#171717]'
                      )}
                    >
                      {m.content}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Composer */}
            <form onSubmit={handleSend} className="mt-3 space-y-2 border-t border-[#E5E7EB] pt-3">
              <Input
                value={systemOverride}
                onChange={(e) => setSystemOverride(e.target.value)}
                placeholder="System prompt opcional para esta consulta…"
                className="h-8 text-xs"
              />
              <div className="flex items-end gap-2">
                <Textarea
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      void handleSend()
                    }
                  }}
                  placeholder="Escribe tu mensaje… (Ctrl+Enter para enviar)"
                  className="min-h-[64px] flex-1"
                />
                <Button type="submit" variant="primary" disabled={sending || !promptInput.trim()}>
                  <Send className="h-4 w-4" />
                  {sending ? 'Enviando…' : 'Enviar'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-md border border-[#E5E7EB] bg-[#F7F7F7] px-3.5 py-2.5 text-xs text-[#737373]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#171717]" />
            <span>
              Las API keys se guardan únicamente en SQLite del proceso principal usando cifrado del sistema (`safeStorage` cuando está disponible en Linux) y nunca se exponen a las vistas web externas.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {ORDERED_IDS.map((providerId) => {
              const def = API_PROVIDER_DEFAULTS[providerId]
              const cfg = configs.find((c) => c.providerId === providerId)
              const draft = formDrafts[providerId] ?? {
                baseUrl: def.baseUrl,
                model: def.defaultModel,
                systemPrompt: '',
                temperature: 0.7,
                enabled: true
              }
              const testRes = testResults[providerId]

              return (
                <Card key={providerId} className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-[#171717]">{def.name}</h2>
                      <p className="text-xs text-[#737373]">
                        {cfg?.hasKey
                          ? `Clave guardada: ${cfg.maskedKey}${cfg.encrypted ? ' (cifrada)' : ''}`
                          : 'Sin API key configurada'}
                      </p>
                    </div>
                    <Badge tone={cfg?.hasKey ? 'success' : 'outline'}>
                      {cfg?.hasKey ? 'Configurada' : 'Pendiente'}
                    </Badge>
                  </div>

                  <Field label="API Key (dejar vacío para conservar la actual)">
                    <Input
                      type="password"
                      autoComplete="off"
                      value={keyDrafts[providerId] ?? ''}
                      onChange={(e) =>
                        setKeyDrafts((prev) => ({ ...prev, [providerId]: e.target.value }))
                      }
                      placeholder={def.keyPlaceholder}
                    />
                  </Field>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Modelo">
                      <Input
                        list={`models-${providerId}`}
                        value={draft.model}
                        onChange={(e) =>
                          setFormDrafts((prev) => ({
                            ...prev,
                            [providerId]: { ...draft, model: e.target.value }
                          }))
                        }
                      />
                      <datalist id={`models-${providerId}`}>
                        {def.models.map((m) => (
                          <option key={m} value={m} />
                        ))}
                      </datalist>
                    </Field>
                    <Field label="Temperatura (0–2)">
                      <Input
                        type="number"
                        step="0.1"
                        min="0"
                        max="2"
                        value={draft.temperature}
                        onChange={(e) =>
                          setFormDrafts((prev) => ({
                            ...prev,
                            [providerId]: {
                              ...draft,
                              temperature: Number(e.target.value)
                            }
                          }))
                        }
                      />
                    </Field>
                  </div>

                  <Field label="URL Base de la API">
                    <Input
                      value={draft.baseUrl}
                      onChange={(e) =>
                        setFormDrafts((prev) => ({
                          ...prev,
                          [providerId]: { ...draft, baseUrl: e.target.value }
                        }))
                      }
                    />
                  </Field>

                  <Field label="System prompt por defecto">
                    <Textarea
                      value={draft.systemPrompt}
                      onChange={(e) =>
                        setFormDrafts((prev) => ({
                          ...prev,
                          [providerId]: { ...draft, systemPrompt: e.target.value }
                        }))
                      }
                      className="min-h-[64px] text-xs"
                      placeholder="Instrucciones base opcionales…"
                    />
                  </Field>

                  {testRes ? (
                    <div
                      className={cn(
                        'flex items-start gap-2 rounded-md border px-3 py-2 text-xs',
                        testRes.ok
                          ? 'border-[#d1fae5] bg-[#f0fdf4] text-[#166534]'
                          : 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]'
                      )}
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{testRes.message}</span>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3">
                    <div className="flex items-center gap-2">
                      {cfg?.hasKey ? (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => void handleDeleteKey(providerId)}
                        >
                          Borrar clave
                        </Button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void window.simbiosis.shell.openExternal(def.docsUrl)}
                        className="text-xs text-[#737373] underline hover:text-[#171717]"
                      >
                        Obtener clave
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={testingId === providerId}
                        onClick={() => void handleTestConnection(providerId)}
                      >
                        {testingId === providerId ? 'Probando…' : 'Probar'}
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => void handleSaveConfig(providerId)}
                      >
                        Guardar
                      </Button>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
