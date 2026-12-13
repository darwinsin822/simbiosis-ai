import React, { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  CheckSquare,
  Filter,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  Library,
  MonitorSmartphone,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Settings,
  Sparkles,
  X
} from 'lucide-react'
import { APP_THEMES } from '@shared/constants/themes'
import { BrandLogo } from '@renderer/components/BrandLogo'
import { cn } from '@renderer/utils/cn'
import { useAppStore } from '@renderer/stores/useAppStore'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/workspace', label: 'AI Workspace', icon: MonitorSmartphone },
  { to: '/funnel', label: 'Embudo DeepSeek', icon: Filter },
  { to: '/api-studio', label: 'API Studio', icon: KeyRound },
  { to: '/projects', label: 'Proyectos', icon: FolderKanban },
  { to: '/tasks', label: 'Tareas', icon: CheckSquare },
  { to: '/context', label: 'Biblioteca', icon: Library },
  { to: '/prompts', label: 'Prompt Studio', icon: Sparkles },
  { to: '/integrations', label: 'Integraciones', icon: Plug },
  { to: '/settings', label: 'Configuración', icon: Settings }
]

export function AppShell(): React.ReactElement {
  const location = useLocation()
  const collapsed = useAppStore((s) => s.settings.sidebarCollapsed)
  const theme = useAppStore((s) => s.settings.theme)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const toasts = useAppStore((s) => s.toasts)
  const dismissToast = useAppStore((s) => s.dismissToast)
  const [themeOpen, setThemeOpen] = useState(false)

  const isWorkspace = location.pathname === '/workspace'

  return (
    <div className="flex h-full w-full overflow-hidden bg-white text-[#171717]">
      <aside
        className={cn(
          'flex h-full shrink-0 flex-col border-r border-[#E5E7EB] bg-white transition-[width] duration-150',
          collapsed ? 'w-[64px]' : 'w-[232px]'
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#E5E7EB] px-3.5">
          {!collapsed ? (
            <div className="flex items-center gap-2.5 overflow-hidden">
              <BrandLogo size={30} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold tracking-tight text-[#171717]">
                  SIMBIOSIS AI
                </p>
                <p className="truncate text-[10px] text-[#737373]">Escritorio multi-IA</p>
              </div>
            </div>
          ) : (
            <div className="mx-auto">
              <BrandLogo size={30} />
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-2.5" aria-label="Navegación principal">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={collapsed ? label : undefined}
              className={({ isActive }) =>
                cn(
                  'flex h-9 items-center gap-2.5 rounded-md border px-2.5 text-sm transition-colors',
                  isActive
                    ? 'border-[#E5E7EB] bg-[#F7F7F7] font-medium text-[#171717]'
                    : 'border-transparent text-[#737373] hover:bg-[#F7F7F7] hover:text-[#171717]',
                  collapsed && 'justify-center px-0'
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              {!collapsed ? <span className="truncate">{label}</span> : null}
            </NavLink>
          ))}
        </nav>

        <div className="relative space-y-1 border-t border-[#E5E7EB] p-2.5">
          <button
            type="button"
            onClick={() => setThemeOpen((v) => !v)}
            title="Cambiar tema visual"
            className={cn(
              'flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-xs text-[#737373] transition-colors hover:bg-[#F7F7F7] hover:text-[#171717]',
              collapsed && 'justify-center px-0'
            )}
          >
            <Palette className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            {!collapsed ? <span>Temas</span> : null}
          </button>

          {themeOpen ? (
            <div className="absolute bottom-20 left-2 z-50 w-56 rounded-lg border border-[#E5E7EB] bg-white p-2 shadow-lg">
              <div className="mb-1.5 flex items-center justify-between px-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#737373]">
                  Apariencia
                </span>
                <button
                  type="button"
                  onClick={() => setThemeOpen(false)}
                  className="text-[#737373] hover:text-[#171717]"
                  aria-label="Cerrar selector de temas"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-1">
                {APP_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      void updateSettings({ theme: t.id })
                      setThemeOpen(false)
                    }}
                    className={cn(
                      'flex w-full items-center justify-between rounded-md border px-2 py-1.5 text-left text-xs transition-colors',
                      theme === t.id
                        ? 'border-[#171717] bg-[#F7F7F7] font-medium text-[#171717]'
                        : 'border-transparent text-[#171717] hover:bg-[#F7F7F7]'
                    )}
                  >
                    <span className="truncate">{t.name}</span>
                    <span className="flex items-center gap-0.5">
                      {t.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="h-3 w-3 rounded-full border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => void updateSettings({ sidebarCollapsed: !collapsed })}
            title={collapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
            className={cn(
              'flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-xs text-[#737373] transition-colors hover:bg-[#F7F7F7] hover:text-[#171717]',
              collapsed && 'justify-center px-0'
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>Contraer</span>
              </>
            )}
          </button>
        </div>
      </aside>

      <main className={cn('flex h-full min-w-0 flex-1 flex-col bg-white', isWorkspace ? 'overflow-hidden' : 'overflow-y-auto')}>
        <Outlet />
      </main>

      {toasts.length > 0 ? (
        <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={cn(
                'pointer-events-auto flex items-center justify-between gap-3 rounded-md border bg-white px-3.5 py-2.5 text-xs',
                t.tone === 'error' && 'border-[#fecaca] text-[#991b1b]',
                t.tone === 'success' && 'border-[#d1fae5] text-[#166534]',
                t.tone === 'neutral' && 'border-[#E5E7EB] text-[#171717]'
              )}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-[#737373] hover:text-[#171717]"
                aria-label="Cerrar notificación"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
