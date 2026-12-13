import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CheckSquare,
  ExternalLink,
  FolderKanban,
  Library,
  MonitorSmartphone,
  Plug,
  Plus,
  Sparkles
} from 'lucide-react'
import { AI_PROVIDER_MAP, TASK_STATUS_LABELS } from '@shared/constants/providers'
import type { IntegrationInfo } from '@shared/types'
import { Badge, Button, Card, EmptyState } from '@renderer/components/ui/primitives'
import { useAppStore } from '@renderer/stores/useAppStore'
import { formatDateShort, formatDateTime } from '@renderer/utils/cn'

export function DashboardPage(): React.ReactElement {
  const navigate = useNavigate()
  const dashboard = useAppStore((s) => s.dashboard)
  const refreshDashboard = useAppStore((s) => s.refreshDashboard)
  const setSlotProvider = useAppStore((s) => s.setSlotProvider)
  const setWorkspaceMode = useAppStore((s) => s.setWorkspaceMode)
  const [integrations, setIntegrations] = useState<IntegrationInfo[]>([])

  useEffect(() => {
    void refreshDashboard()
    void window.simbiosis.integrations.detectAll().then((res) => {
      if (res.ok && res.data) setIntegrations(res.data)
    })
  }, [refreshDashboard])

  const openProviderInWorkspace = (providerId: 'chatgpt' | 'claude' | 'gemini' | 'deepseek') => {
    setSlotProvider(0, providerId)
    setWorkspaceMode('single')
    navigate('/workspace')
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-[#737373]">
            Centro de control
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#171717]">
            Bienvenido a SIMBIOSIS AI
          </h1>
          <p className="mt-1 text-sm text-[#737373]">
            Organiza tus proyectos, prepara contexto y trabaja con múltiples plataformas de IA bajo tu dirección.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => navigate('/prompts')}>
            <Sparkles className="h-4 w-4" strokeWidth={1.75} />
            Prompt Studio
          </Button>
          <Button variant="primary" onClick={() => navigate('/workspace')}>
            <MonitorSmartphone className="h-4 w-4" strokeWidth={1.75} />
            Abrir AI Workspace
          </Button>
        </div>
      </header>

      {/* Metrics grounded strictly in SQLite */}
      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-[#737373]">Proyectos activos</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#171717]">
            {dashboard?.totalProjects ?? 0}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#737373]">Tareas pendientes</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#171717]">
            {dashboard ? dashboard.totalTasks - dashboard.completedTasks : 0}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#737373]">Documentos</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#171717]">
            {dashboard?.totalDocuments ?? 0}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#737373]">Plantillas de prompt</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#171717]">
            {dashboard?.totalPrompts ?? 0}
          </p>
        </Card>
      </section>

      {/* Active project + Quick access */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#171717]">Proyecto activo</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/projects')}>
              Gestionar
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          {dashboard?.activeProject ? (
            <div className="rounded-md border border-[#E5E7EB] bg-[#F7F7F7] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-medium text-[#171717]">
                  {dashboard.activeProject.name}
                </h3>
                <Badge tone="neutral">{dashboard.activeProject.status}</Badge>
              </div>
              {dashboard.activeProject.description ? (
                <p className="mt-1.5 text-sm text-[#737373]">
                  {dashboard.activeProject.description}
                </p>
              ) : null}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigate(`/projects?selected=${dashboard.activeProject!.id}`)}
                >
                  Ver detalle
                </Button>
                <Button size="sm" variant="secondary" onClick={() => navigate('/tasks')}>
                  Ver tareas
                </Button>
                <Button size="sm" variant="secondary" onClick={() => navigate('/context')}>
                  Documentos
                </Button>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" strokeWidth={1.75} />}
              title="Ningún proyecto activo seleccionado"
              description="Crea tu primer proyecto o selecciona uno existente para vincular tareas, notas, documentos y contexto."
              action={
                <Button variant="primary" size="sm" onClick={() => navigate('/projects')}>
                  <Plus className="h-3.5 w-3.5" />
                  Ir a Proyectos
                </Button>
              }
            />
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold text-[#171717]">Accesos rápidos</h2>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="flex w-full items-center justify-between rounded-md border border-[#E5E7EB] bg-white px-3 py-2.5 text-left text-sm transition-colors hover:bg-[#F7F7F7]"
            >
              <span className="flex items-center gap-2.5">
                <FolderKanban className="h-4 w-4 text-[#737373]" strokeWidth={1.75} />
                Nuevo proyecto
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#737373]" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/tasks')}
              className="flex w-full items-center justify-between rounded-md border border-[#E5E7EB] bg-white px-3 py-2.5 text-left text-sm transition-colors hover:bg-[#F7F7F7]"
            >
              <span className="flex items-center gap-2.5">
                <CheckSquare className="h-4 w-4 text-[#737373]" strokeWidth={1.75} />
                Registrar tarea
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#737373]" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/context')}
              className="flex w-full items-center justify-between rounded-md border border-[#E5E7EB] bg-white px-3 py-2.5 text-left text-sm transition-colors hover:bg-[#F7F7F7]"
            >
              <span className="flex items-center gap-2.5">
                <Library className="h-4 w-4 text-[#737373]" strokeWidth={1.75} />
                Importar documento
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#737373]" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/prompts')}
              className="flex w-full items-center justify-between rounded-md border border-[#E5E7EB] bg-white px-3 py-2.5 text-left text-sm transition-colors hover:bg-[#F7F7F7]"
            >
              <span className="flex items-center gap-2.5">
                <Sparkles className="h-4 w-4 text-[#737373]" strokeWidth={1.75} />
                Preparar contexto
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#737373]" />
            </button>
          </div>
        </Card>
      </section>

      {/* AI Platforms */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#171717]">Plataformas de IA disponibles</h2>
          <span className="text-xs text-[#737373]">Sesiones persistentes e independientes</span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(dashboard?.providers ?? []).map((provider) => {
            const def = AI_PROVIDER_MAP[provider.id]
            return (
              <Card key={provider.id} className="flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E7EB] bg-[#F7F7F7] text-[10px] font-semibold text-[#171717]">
                      {def.shortLabel}
                    </span>
                    <Badge tone={provider.enabled ? 'success' : 'outline'}>
                      {provider.enabled ? 'Habilitada' : 'Inactiva'}
                    </Badge>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-[#171717]">{provider.name}</h3>
                  <p className="mt-1 text-xs text-[#737373]">{provider.url}</p>
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="flex-1"
                    onClick={() => openProviderInWorkspace(provider.id)}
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

      {/* Pending tasks, recent projects, activity, integrations */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#171717]">Tareas pendientes</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/tasks')}>
              Ver todas
            </Button>
          </div>
          {dashboard && dashboard.pendingTasks.length > 0 ? (
            <ul className="divide-y divide-[#E5E7EB]">
              {dashboard.pendingTasks.slice(0, 6).map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#171717]">{task.title}</p>
                    <p className="text-xs text-[#737373]">
                      {TASK_STATUS_LABELS[task.status]} · Prioridad {task.priority}
                      {task.dueDate ? ` · Vence ${formatDateShort(task.dueDate)}` : ''}
                    </p>
                  </div>
                  {task.assignedProvider ? (
                    <Badge tone="outline">{AI_PROVIDER_MAP[task.assignedProvider].shortLabel}</Badge>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-xs text-[#737373]">
              No hay tareas pendientes. Crea una en la sección de Tareas para hacer seguimiento.
            </p>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#171717]">Proyectos recientes</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/projects')}>
              Ver todos
            </Button>
          </div>
          {dashboard && dashboard.recentProjects.length > 0 ? (
            <ul className="divide-y divide-[#E5E7EB]">
              {dashboard.recentProjects.map((project) => (
                <li key={project.id} className="flex items-center justify-between gap-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => navigate(`/projects?selected=${project.id}`)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-medium text-[#171717] hover:underline">
                      {project.name}
                    </p>
                    <p className="text-xs text-[#737373]">
                      Actualizado {formatDateTime(project.updatedAt)}
                    </p>
                  </button>
                  <Badge tone="neutral">{project.status}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-xs text-[#737373]">
              Aún no hay proyectos registrados.
            </p>
          )}
        </Card>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#171717]">Estado de integraciones</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/integrations')}>
              <Plug className="h-3.5 w-3.5" />
              Configurar
            </Button>
          </div>
          {integrations.length > 0 ? (
            <ul className="divide-y divide-[#E5E7EB]">
              {integrations.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#171717]">{item.name}</p>
                    <p className="truncate text-xs text-[#737373]">{item.path ?? item.details}</p>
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
                      ? 'Detectado'
                      : item.status === 'parcial'
                        ? 'Parcial'
                        : 'No detectado'}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-xs text-[#737373]">Comprobando entorno local…</p>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold text-[#171717]">Actividad reciente</h2>
          {dashboard && dashboard.recentActivity.length > 0 ? (
            <ul className="divide-y divide-[#E5E7EB]">
              {dashboard.recentActivity.slice(0, 8).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="truncate text-xs text-[#171717]">{item.summary}</span>
                  <span className="shrink-0 text-[11px] tabular-nums text-[#737373]">
                    {formatDateTime(item.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-xs text-[#737373]">
              Sin actividad registrada todavía.
            </p>
          )}
        </Card>
      </section>
    </div>
  )
}
