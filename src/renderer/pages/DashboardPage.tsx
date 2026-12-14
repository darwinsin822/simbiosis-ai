import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ExternalLink, Github, MonitorSmartphone, Plug } from 'lucide-react'
import { AI_PROVIDER_MAP } from '@shared/constants/providers'
import type { AIProviderId, GitHubStatus, IntegrationInfo } from '@shared/types'
import { Badge, Button, Card } from '@renderer/components/ui/primitives'
import { useAppStore } from '@renderer/stores/useAppStore'
import { formatDateTime } from '@renderer/utils/cn'

export function DashboardPage(): React.ReactElement {
  const navigate = useNavigate()
  const dashboard = useAppStore((s) => s.dashboard)
  const refreshDashboard = useAppStore((s) => s.refreshDashboard)
  const setSlotProvider = useAppStore((s) => s.setSlotProvider)
  const setWorkspaceMode = useAppStore((s) => s.setWorkspaceMode)

  const [integrations, setIntegrations] = useState<IntegrationInfo[]>([])
  const [github, setGithub] = useState<GitHubStatus | null>(null)

  useEffect(() => {
    void refreshDashboard()
    void window.simbiosis.integrations.detectAll().then((res) => {
      if (res.ok && res.data) setIntegrations(res.data)
    })
    void window.simbiosis.github.getStatus().then((res) => {
      if (res.ok && res.data) setGithub(res.data)
    })
  }, [refreshDashboard])

  const openProvider = (providerId: AIProviderId) => {
    setSlotProvider(0, providerId)
    setWorkspaceMode('single')
    navigate('/workspace')
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-[#737373]">
            Centro de control
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#171717]">
            Bienvenido a SIMBIOSIS AI
          </h1>
          <p className="mt-1 text-sm text-[#737373]">
            Espacio minimalista para tus plataformas de IA, GitHub y herramientas locales.
          </p>
        </div>
        <Button variant="primary" onClick={() => navigate('/workspace')}>
          <MonitorSmartphone className="h-4 w-4" strokeWidth={1.75} />
          Abrir AI Workspace
        </Button>
      </header>

      {/* AI Platforms */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#171717]">Plataformas de IA</h2>
          <span className="text-xs text-[#737373]">Sesiones persistentes aisladas</span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(dashboard?.providers ?? []).filter((p) => p.enabled).map((provider) => {
            const def = AI_PROVIDER_MAP[provider.id]
            return (
              <Card key={provider.id} className="flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E7EB] bg-[#F7F7F7] text-[10px] font-semibold text-[#171717]">
                      {def.shortLabel}
                    </span>
                    <Badge tone={provider.enabled ? 'success' : 'outline'}>
                      {provider.enabled ? 'Activa' : 'Inactiva'}
                    </Badge>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-[#171717]">{provider.name}</h3>
                  <p className="mt-0.5 truncate text-xs text-[#737373]">{provider.url}</p>
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="flex-1"
                    onClick={() => openProvider(provider.id)}
                  >
                    Abrir
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    title="Abrir en navegador externo"
                    onClick={() => void window.simbiosis.browser.openExternal(provider.id)}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      </section>

      {/* GitHub + Local Integrations */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card className="flex flex-col justify-between p-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
                <Github className="h-4 w-4" strokeWidth={1.75} />
                GitHub
              </h2>
              <Badge tone={github?.connected ? 'success' : 'outline'}>
                {github?.connected ? 'Conectado' : 'Desconectado'}
              </Badge>
            </div>
            {github?.connected && github.user ? (
              <div className="space-y-1 text-sm">
                <p className="font-medium text-[#171717]">
                  {github.user.name || github.user.login}
                </p>
                <p className="text-xs text-[#737373]">
                  @{github.user.login} · {github.user.publicRepos} repos públicos
                  {github.user.totalPrivateRepos !== null
                    ? ` · ${github.user.totalPrivateRepos} privados`
                    : ''}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#737373]">
                Conecta tu cuenta mediante `gh auth login` o un token personal para ver tus repositorios, PRs e issues.
              </p>
            )}
          </div>
          <div className="mt-4">
            <Button size="sm" variant="secondary" onClick={() => navigate('/github')}>
              Abrir GitHub
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <Plug className="h-4 w-4" strokeWidth={1.75} />
              Entorno local
            </h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/integrations')}>
              Ver todo
            </Button>
          </div>
          {integrations.length > 0 ? (
            <ul className="divide-y divide-[#E5E7EB]">
              {integrations.slice(0, 4).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-sm text-[#171717]">{item.name}</span>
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
                      ? 'Detectado'
                      : item.status === 'parcial'
                        ? 'Parcial'
                        : 'No detectado'}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-xs text-[#737373]">Comprobando entorno local…</p>
          )}
        </Card>
      </section>

      {/* Recent Activity */}
      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold text-[#171717]">Actividad reciente</h2>
        {dashboard && dashboard.recentActivity.length > 0 ? (
          <ul className="divide-y divide-[#E5E7EB]">
            {dashboard.recentActivity.slice(0, 6).map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                <span className="truncate text-xs text-[#171717]">{item.summary}</span>
                <span className="shrink-0 text-[11px] tabular-nums text-[#737373]">
                  {formatDateTime(item.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-4 text-center text-xs text-[#737373]">
            Sin actividad registrada todavía.
          </p>
        )}
      </Card>
    </div>
  )
}
