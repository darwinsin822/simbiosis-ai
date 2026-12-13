import React, { useEffect, useState } from 'react'
import { ExternalLink, FolderOpen, GitBranch, RefreshCw, Terminal } from 'lucide-react'
import type { GitRepoStatus, IntegrationInfo } from '@shared/types'
import { Badge, Button, Card, Field, Input } from '@renderer/components/ui/primitives'
import { useAppStore } from '@renderer/stores/useAppStore'

export function IntegrationsPage(): React.ReactElement {
  const settings = useAppStore((s) => s.settings)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const pushToast = useAppStore((s) => s.pushToast)

  const [integrations, setIntegrations] = useState<IntegrationInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [serverUrl, setServerUrl] = useState(settings.opencodeServerUrl)
  const [serverCheck, setServerCheck] = useState<string | null>(null)
  const [workDir, setWorkDir] = useState('')
  const [gitStatus, setGitStatus] = useState<GitRepoStatus | null>(null)

  const refreshIntegrations = async () => {
    setLoading(true)
    const res = await window.simbiosis.integrations.detectAll()
    if (res.ok && res.data) setIntegrations(res.data)
    setLoading(false)
  }

  useEffect(() => {
    void refreshIntegrations()
  }, [])

  useEffect(() => {
    setServerUrl(settings.opencodeServerUrl)
  }, [settings.opencodeServerUrl])

  useEffect(() => {
    if (!workDir.trim()) {
      setGitStatus(null)
      return
    }
    void window.simbiosis.integrations.getGitStatus(workDir.trim()).then((res) => {
      if (res.ok && res.data) setGitStatus(res.data)
    })
  }, [workDir])

  const handlePickDir = async () => {
    const res = await window.simbiosis.dialog.selectDirectory()
    if (res.ok && res.data) setWorkDir(res.data)
  }

  const handleCheckServer = async () => {
    await updateSettings({ opencodeServerUrl: serverUrl })
    const res = await window.simbiosis.integrations.checkOpenCodeServer(serverUrl)
    if (res.ok && res.data) {
      setServerCheck(res.data.details)
      pushToast(res.data.details, res.data.reachable ? 'success' : 'neutral')
      void refreshIntegrations()
    }
  }

  const handleLaunch = async (tool: 'opencode' | 'antigravity' | 'terminal') => {
    const target = workDir.trim() || null
    const res =
      tool === 'opencode'
        ? await window.simbiosis.integrations.openOpenCode(target)
        : tool === 'antigravity'
          ? await window.simbiosis.integrations.openAntigravity(target)
          : await window.simbiosis.integrations.openTerminal(target)
    if (res.ok && res.data) {
      pushToast(res.data.message, res.data.ok ? 'success' : 'error')
    } else {
      pushToast(res.error ?? 'Error al abrir la herramienta', 'error')
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">Integraciones</h1>
          <p className="mt-1 text-sm text-[#737373]">
            Conexiones locales con OpenCode, Antigravity, Git, Terminal y MCP.
          </p>
        </div>
        <Button variant="secondary" onClick={() => void refreshIntegrations()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Re-detectar entorno
        </Button>
      </header>

      <Card className="p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex w-full max-w-md items-end gap-2">
            <div className="flex-1">
              <Field label="Directorio de trabajo opcional">
                <Input
                  value={workDir}
                  onChange={(e) => setWorkDir(e.target.value)}
                  placeholder="/home/usuario/mi-repo"
                />
              </Field>
            </div>
            <Button variant="secondary" size="icon" onClick={() => void handlePickDir()} title="Explorar">
              <FolderOpen className="h-4 w-4" />
            </Button>
          </div>
          {gitStatus ? (
            <div className="flex items-center gap-2 rounded-md border border-[#E5E7EB] bg-[#F7F7F7] px-3 py-2 text-xs">
              <GitBranch className="h-3.5 w-3.5 text-[#737373]" />
              {gitStatus.isRepo ? (
                <span>
                  Rama <strong>{gitStatus.branch}</strong> ·{' '}
                  {gitStatus.clean ? 'limpio' : `${gitStatus.changedFiles} cambios`}
                </span>
              ) : (
                <span className="text-[#737373]">{gitStatus.error}</span>
              )}
            </div>
          ) : null}
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-sm font-semibold text-[#171717]">Servidor local de OpenCode</h2>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-full max-w-md">
            <Field label="Dirección (solo localhost / 127.0.0.1)">
              <Input
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                placeholder="http://127.0.0.1:4096"
              />
            </Field>
          </div>
          <Button variant="secondary" onClick={() => void handleCheckServer()}>
            Comprobar conexión
          </Button>
        </div>
        {serverCheck ? <p className="text-xs text-[#737373]">{serverCheck}</p> : null}
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {integrations.map((item) => (
          <Card key={item.id} className="flex flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#171717]">{item.name}</h3>
                  {item.version ? <p className="text-xs text-[#737373]">{item.version}</p> : null}
                </div>
                <Badge
                  tone={
                    item.status === 'disponible'
                      ? 'success'
                      : item.status === 'parcial'
                        ? 'warning'
                        : 'outline'
                  }
                >
                  {item.status === 'disponible'
                    ? 'Disponible'
                    : item.status === 'parcial'
                      ? 'Parcial'
                      : 'No detectado'}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-[#737373]">{item.details}</p>
              {item.path ? (
                <p className="mt-2 truncate rounded bg-[#F7F7F7] px-2 py-1 font-mono text-[11px] text-[#171717]">
                  {item.path}
                </p>
              ) : null}
            </div>

            {item.id === 'opencode' || item.id === 'antigravity' || item.id === 'terminal' ? (
              <div className="mt-4 flex items-center gap-2 border-t border-[#E5E7EB] pt-3">
                <Button
                  size="sm"
                  variant="primary"
                  disabled={!item.available}
                  onClick={() => void handleLaunch(item.id as 'opencode' | 'antigravity' | 'terminal')}
                >
                  {item.id === 'terminal' ? (
                    <Terminal className="h-3.5 w-3.5" />
                  ) : (
                    <ExternalLink className="h-3.5 w-3.5" />
                  )}
                  Abrir {item.name}
                </Button>
              </div>
            ) : null}
          </Card>
        ))}
      </div>
    </div>
  )
}
