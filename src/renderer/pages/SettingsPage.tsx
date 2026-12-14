import React, { useEffect, useState } from 'react'
import { Database, Save } from 'lucide-react'
import { AI_PROVIDER_MAP, DEFAULT_PROVIDER_IDS, WORKSPACE_MODES } from '@shared/constants/providers'
import { APP_THEMES } from '@shared/constants/themes'
import type { AIProviderId, DualOrientation, ThemeId, WorkspaceLayoutMode } from '@shared/types'
import { Badge, Button, Card, Field, Input, Select } from '@renderer/components/ui/primitives'
import { useAppStore } from '@renderer/stores/useAppStore'

export function SettingsPage(): React.ReactElement {
  const settings = useAppStore((s) => s.settings)
  const providers = useAppStore((s) => s.providers)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const refreshProviders = useAppStore((s) => s.refreshProviders)
  const pushToast = useAppStore((s) => s.pushToast)

  const [form, setForm] = useState(settings)
  const [appInfo, setAppInfo] = useState<{
    version: string
    electronVersion: string
    nodeVersion: string
    userDataPath: string
    databasePath: string | null
  } | null>(null)

  useEffect(() => {
    setForm(settings)
  }, [settings])

  useEffect(() => {
    void window.simbiosis.app.getInfo().then((res) => {
      if (res.ok && res.data) setAppInfo(res.data)
    })
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    await updateSettings(form)
    pushToast('Configuración guardada', 'success')
  }

  const handleBackup = async () => {
    const res = await window.simbiosis.app.backupDatabase()
    if (res.ok && res.data) {
      pushToast(`Respaldo guardado en ${res.data.backupPath}`, 'success')
    } else {
      pushToast(res.error ?? 'Error al respaldar la base de datos', 'error')
    }
  }

  const toggleProvider = async (id: AIProviderId, enabled: boolean) => {
    const res = await window.simbiosis.providers.update({ id, enabled })
    if (res.ok) {
      await refreshProviders()
      pushToast(
        enabled
          ? `${AI_PROVIDER_MAP[id].name} habilitado en AI Workspace`
          : `${AI_PROVIDER_MAP[id].name} deshabilitado`,
        'success'
      )
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-6 md:p-8">
      <header className="border-b border-[#E5E7EB] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">Configuración</h1>
        <p className="mt-1 text-sm text-[#737373]">
          Preferencias de espacio de trabajo, navegador externo, rutas de herramientas y base de datos local.
        </p>
      </header>

      <form onSubmit={handleSave} className="space-y-6">
        <Card className="space-y-4 p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#171717]">Temas y apariencia</h2>
            <p className="text-xs text-[#737373]">
              Elige entre Blanco Puro, Modo Oscuro o temas dopamínicos vibrantes.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {APP_THEMES.map((t) => {
              const selected = form.theme === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    const nextTheme = t.id as ThemeId
                    setForm((prev) => ({ ...prev, theme: nextTheme }))
                    void updateSettings({ theme: nextTheme })
                  }}
                  className={`flex flex-col gap-2 rounded-lg border p-3 text-left transition-colors ${
                    selected
                      ? 'border-[#171717] bg-[#F7F7F7]'
                      : 'border-[#E5E7EB] bg-white hover:bg-[#F7F7F7]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#171717]">{t.name}</span>
                    <span className="flex items-center gap-1">
                      {t.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                  </div>
                  <p className="text-xs text-[#737373]">{t.description}</p>
                  <Badge tone={t.category === 'dopamina' ? 'warning' : 'outline'} className="w-fit">
                    {t.category === 'dopamina' ? 'Dopamínico' : 'Clásico'}
                  </Badge>
                </button>
              )
            })}
          </div>
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="text-sm font-semibold text-[#171717]">AI Workspace</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Modo inicial">
              <Select
                value={form.defaultWorkspaceMode}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    defaultWorkspaceMode: e.target.value as WorkspaceLayoutMode
                  }))
                }
              >
                {WORKSPACE_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Orientación modo Dual">
              <Select
                value={form.defaultDualOrientation}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    defaultDualOrientation: e.target.value as DualOrientation
                  }))
                }
              >
                <option value="horizontal">Horizontal (lado a lado)</option>
                <option value="vertical">Vertical (arriba y abajo)</option>
              </Select>
            </Field>
            <Field label="Navegador externo de respaldo">
              <Select
                value={form.preferredExternalBrowser}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    preferredExternalBrowser: e.target.value as typeof form.preferredExternalBrowser
                  }))
                }
              >
                <option value="system">Predeterminado del sistema</option>
                <option value="google-chrome">Google Chrome</option>
                <option value="chromium">Chromium</option>
                <option value="firefox">Firefox</option>
              </Select>
            </Field>
          </div>
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="text-sm font-semibold text-[#171717]">Rutas de herramientas externas</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Binario de OpenCode (opcional)" hint="Déjalo vacío para detección automática.">
              <Input
                value={form.opencodeBinaryPath}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, opencodeBinaryPath: e.target.value }))
                }
                placeholder="/opt/OpenCode/opencode"
              />
            </Field>
            <Field label="Ruta de Antigravity (opcional)" hint="Déjalo vacío para detección automática.">
              <Input
                value={form.antigravityPath}
                onChange={(e) => setForm((prev) => ({ ...prev, antigravityPath: e.target.value }))}
                placeholder="~/.local/bin/agy"
              />
            </Field>
          </div>
          <Field label="Servidor local OpenCode">
            <Input
              value={form.opencodeServerUrl}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, opencodeServerUrl: e.target.value }))
              }
              placeholder="http://127.0.0.1:4096"
            />
          </Field>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" variant="primary">
            <Save className="h-4 w-4" />
            Guardar preferencias
          </Button>
        </div>
      </form>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="text-sm font-semibold text-[#171717]">Modelos web principales (por defecto)</h2>
          <p className="text-xs text-[#737373]">
            Los cuatro proveedores activos por defecto en AI Workspace.
          </p>
        </div>
        <ul className="divide-y divide-[#E5E7EB]">
          {providers
            .filter((p) => DEFAULT_PROVIDER_IDS.includes(p.id))
            .map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="text-sm font-medium text-[#171717]">{p.name}</p>
                  <p className="text-xs text-[#737373]">
                    {p.url} · Partición {p.partition}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={p.enabled ? 'success' : 'outline'}>
                    {p.enabled ? 'Activo' : 'Inactivo'}
                  </Badge>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void toggleProvider(p.id, !p.enabled)}
                  >
                    {p.enabled ? 'Deshabilitar' : 'Habilitar'}
                  </Button>
                </div>
              </li>
            ))}
        </ul>

        <div className="border-t border-[#E5E7EB] pt-4">
          <h3 className="text-sm font-semibold text-[#171717]">
            Más modelos web opcionales (Qwen, Kimi, Perplexity, Grok…)
          </h3>
          <p className="text-xs text-[#737373]">
            Activa solo los que utilices para mantener bajo consumo de RAM y sesiones aisladas por partición.
          </p>
          <ul className="mt-2 divide-y divide-[#E5E7EB]">
            {providers
              .filter((p) => !DEFAULT_PROVIDER_IDS.includes(p.id))
              .map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-[#171717]">{p.name}</p>
                    <p className="text-xs text-[#737373]">
                      {p.url} · {AI_PROVIDER_MAP[p.id].description}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={p.enabled ? 'success' : 'outline'}>
                      {p.enabled ? 'Habilitado' : 'Opcional'}
                    </Badge>
                    <Button
                      size="sm"
                      variant={p.enabled ? 'secondary' : 'primary'}
                      onClick={() => void toggleProvider(p.id, !p.enabled)}
                    >
                      {p.enabled ? 'Deshabilitar' : 'Habilitar'}
                    </Button>
                  </div>
                </li>
              ))}
          </ul>
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#171717]">Base de datos SQLite e información</h2>
            <p className="text-xs text-[#737373]">
              Los datos, temas y claves API (cifradas con el llavero del sistema cuando está disponible) se almacenan localmente en Linux.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void handleBackup()}>
            <Database className="h-3.5 w-3.5" />
            Crear respaldo
          </Button>
        </div>
        {appInfo ? (
          <dl className="grid grid-cols-1 gap-2 rounded-md border border-[#E5E7EB] bg-[#F7F7F7] p-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[#737373]">Versión</dt>
              <dd className="font-mono text-[#171717]">{appInfo.version}</dd>
            </div>
            <div>
              <dt className="text-[#737373]">Electron / Node</dt>
              <dd className="font-mono text-[#171717]">
                {appInfo.electronVersion} / {appInfo.nodeVersion}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[#737373]">Base de datos</dt>
              <dd className="truncate font-mono text-[#171717]">{appInfo.databasePath}</dd>
            </div>
          </dl>
        ) : null}
      </Card>
    </div>
  )
}
