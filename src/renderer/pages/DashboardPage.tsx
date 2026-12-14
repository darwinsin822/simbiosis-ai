import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Award,
  ExternalLink,
  Github,
  Layers,
  MonitorSmartphone,
  Plug,
  Send,
  Zap
} from 'lucide-react'
import { AI_PROVIDER_COLORS, AI_PROVIDER_MAP } from '@shared/constants/providers'
import type { AIProviderId, GitHubStatus, IntegrationInfo } from '@shared/types'
import { UsageDonutChart } from '@renderer/components/UsageDonutChart'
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

  const enabledProviders = useMemo(
    () => (dashboard?.providers ?? []).filter((p) => p.enabled),
    [dashboard?.providers]
  )

  const usageById = useMemo(() => {
    const map = new Map<string, { total: number; tokens: number }>()
    for (const u of dashboard?.providerUsage ?? []) {
      map.set(u.providerId, { total: u.totalInteractions, tokens: u.estimatedTokens })
    }
    return map
  }, [dashboard?.providerUsage])

  const topProvider = useMemo(() => {
    const first = (dashboard?.providerUsage ?? []).find((u) => u.totalInteractions > 0)
    return first ?? null
  }, [dashboard?.providerUsage])

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6 md:p-8">
      {/* Elevated hero header */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E7EB] bg-[#F7F7F7]/50 p-5 md:p-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="outline">Centro de control</Badge>
            <Badge tone={github?.connected ? 'success' : 'outline'}>
              GitHub {github?.connected ? `@${github.user?.login ?? 'ok'}` : 'sin conectar'}
            </Badge>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
            Bienvenido a SIMBIOSIS AI
          </h1>
          <p className="text-sm text-[#737373]">
            Monitorea el uso real de tus plataformas de IA, lanza Broadcast multi-IA y gestiona tu entorno Linux.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => navigate('/github')}>
            <Github className="h-4 w-4" strokeWidth={1.75} />
            GitHub
          </Button>
          <Button variant="primary" onClick={() => navigate('/workspace')}>
            <MonitorSmartphone className="h-4 w-4" strokeWidth={1.75} />
            Abrir AI Workspace
          </Button>
        </div>
      </header>

      {/* KPI Strip with subtle color accents */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[#737373]">
            <span>Interacciones totales</span>
            <Activity className="h-3.5 w-3.5" style={{ color: '#6366F1' }} />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#171717]">
            {(dashboard?.totalInteractions ?? 0).toLocaleString('es-ES')}
          </p>
          <p className="mt-0.5 text-[11px] text-[#737373]">
            {dashboard?.totalOpens ?? 0} aperturas · {dashboard?.totalBroadcasts ?? 0} envíos
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[#737373]">
            <span>Tokens estimados</span>
            <Zap className="h-3.5 w-3.5" style={{ color: '#10A37F' }} />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#171717]">
            {(dashboard?.totalEstimatedTokens ?? 0).toLocaleString('es-ES')}
          </p>
          <p className="mt-0.5 text-[11px] text-[#737373]">Broadcast + Juez (~chars/4)</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[#737373]">
            <span>IAs habilitadas</span>
            <Layers className="h-3.5 w-3.5" style={{ color: '#3B82F6' }} />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#171717]">
            {enabledProviders.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#737373]">
            de {(dashboard?.providers ?? []).length} disponibles en catálogo
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[#737373]">
            <span>Más utilizada</span>
            <Award className="h-3.5 w-3.5" style={{ color: '#D97757' }} />
          </div>
          <p className="mt-2 flex items-center gap-2 truncate text-xl font-bold text-[#171717]">
            {topProvider ? (
              <>
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: AI_PROVIDER_COLORS[topProvider.providerId] }}
                />
                <span className="truncate">{topProvider.name}</span>
              </>
            ) : (
              '—'
            )}
          </p>
          <p className="mt-0.5 text-[11px] text-[#737373]">
            {topProvider ? `${topProvider.totalInteractions} usos registrados` : 'Sin uso aún'}
          </p>
        </Card>
      </section>

      {/* Main Analytics Grid: Donut Chart + GitHub / Local */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <UsageDonutChart
            stats={dashboard?.providerUsage ?? []}
            onSelectProvider={(id) => openProvider(id)}
          />
        </Card>

        <div className="flex flex-col gap-5 lg:col-span-5">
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
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#171717]">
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
                  Conecta tu cuenta mediante `gh auth login` o un token personal para ver tus repositorios y PRs.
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

          <Card className="flex-1 p-5">
            <div className="mb-2.5 flex items-center justify-between">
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
                    <span className="text-xs font-medium text-[#171717]">{item.name}</span>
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
        </div>
      </section>

      {/* AI Platforms Grid with color identities & live counts */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#171717]">Plataformas de IA activas</h2>
          <Button variant="ghost" size="sm" onClick={() => navigate('/settings')}>
            Gestionar modelos
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {enabledProviders.map((provider) => {
            const def = AI_PROVIDER_MAP[provider.id]
            const color = AI_PROVIDER_COLORS[provider.id] ?? '#6366F1'
            const stat = usageById.get(provider.id)
            return (
              <Card
                key={provider.id}
                className="flex flex-col justify-between overflow-hidden transition-colors hover:border-[#D4D4D4]"
              >
                <div className="h-1 w-full" style={{ backgroundColor: color }} />
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[10px] font-bold text-white"
                        style={{ backgroundColor: color }}
                      >
                        {def.shortLabel}
                      </span>
                      <Badge tone="outline">
                        {stat?.total ?? 0} usos
                      </Badge>
                    </div>
                    <h3 className="mt-3 text-sm font-semibold text-[#171717]">{provider.name}</h3>
                    <p className="mt-0.5 truncate text-xs text-[#737373]">
                      {stat?.tokens ? `~${stat.tokens.toLocaleString('es-ES')} tok est.` : provider.url}
                    </p>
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
                </div>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Recent Activity */}
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <Send className="h-3.5 w-3.5 text-[#737373]" />
            Actividad reciente
          </h2>
          <span className="text-[11px] text-[#737373]">Últimos eventos locales</span>
        </div>
        {dashboard && dashboard.recentActivity.length > 0 ? (
          <ul className="divide-y divide-[#E5E7EB]">
            {dashboard.recentActivity.slice(0, 6).map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex min-w-0 items-center gap-2.5 text-xs text-[#171717]">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        (item.entityId &&
                          AI_PROVIDER_COLORS[item.entityId as AIProviderId]) ||
                        '#6366F1'
                    }}
                  />
                  <span className="truncate">{item.summary}</span>
                </span>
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
