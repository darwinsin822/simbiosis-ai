import { BrowserWindow, WebContentsView, session, shell } from 'electron'
import { spawn } from 'child_process'
import { AI_PROVIDER_MAP, AI_PROVIDERS } from '@shared/constants/providers'
import { isHostAllowed, isValidSafeExternalUrl } from '@shared/schemas'
import type { AIProviderId, BrowserViewStatus, ViewBounds, WorkspaceBoundsPayload } from '@shared/types'
import type { SimbiosisRepository } from '../database/repository'

type StatusListener = (status: BrowserViewStatus) => void

export class BrowserManager {
  private views = new Map<AIProviderId, WebContentsView>()
  private statuses = new Map<AIProviderId, BrowserViewStatus>()
  private listeners = new Set<StatusListener>()

  constructor(
    private readonly mainWindow: BrowserWindow,
    private readonly repo: SimbiosisRepository
  ) {
    for (const p of AI_PROVIDERS) {
      this.statuses.set(p.id, {
        providerId: p.id,
        isMounted: false,
        isVisible: false,
        isLoading: false,
        currentUrl: p.url,
        title: p.name,
        canGoBack: false,
        canGoForward: false,
        lastError: null,
        compatibilityState: 'idle'
      })
    }
  }

  onStatusChange(listener: StatusListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emitStatus(providerId: AIProviderId, patch: Partial<BrowserViewStatus>): void {
    const current = this.statuses.get(providerId)
    if (!current) return
    const next: BrowserViewStatus = { ...current, ...patch }
    this.statuses.set(providerId, next)
    for (const listener of this.listeners) {
      listener(next)
    }
  }

  getStatuses(): BrowserViewStatus[] {
    return Array.from(this.statuses.values())
  }

  private ensureView(providerId: AIProviderId): WebContentsView {
    const existing = this.views.get(providerId)
    if (existing) return existing

    const def = AI_PROVIDER_MAP[providerId]
    const providerSession = session.fromPartition(def.partition, { cache: true })

    // Restrict unexpected permissions on third-party web pages
    providerSession.setPermissionRequestHandler((_webContents, permission, callback) => {
      const allowedPermissions = new Set(['clipboard-read', 'clipboard-sanitized-write', 'notifications'])
      callback(allowedPermissions.has(permission))
    })

    const view = new WebContentsView({
      webPreferences: {
        partition: def.partition,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: true,
        devTools: true
      }
    })

    view.setBackgroundColor('#FFFFFF')
    const wc = view.webContents

    // Update navigation state safely
    const syncNavState = () => {
      const currentUrl = wc.getURL() || def.url
      const title = wc.getTitle() || def.name
      this.emitStatus(providerId, {
        currentUrl,
        title,
        canGoBack: wc.navigationHistory.canGoBack(),
        canGoForward: wc.navigationHistory.canGoForward()
      })
      this.repo.updateBrowserSession(providerId, currentUrl, title, 'active')
    }

    wc.on('did-start-loading', () => {
      this.emitStatus(providerId, { isLoading: true, lastError: null })
    })

    wc.on('did-stop-loading', () => {
      this.emitStatus(providerId, {
        isLoading: false,
        compatibilityState: 'ok'
      })
      syncNavState()
    })

    wc.on('page-title-updated', () => {
      syncNavState()
    })

    wc.on('did-navigate', () => {
      syncNavState()
    })

    wc.on('did-navigate-in-page', () => {
      syncNavState()
    })

    wc.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return // Ignore subframes & aborted navigations
      const msg = `No se pudo cargar ${validatedURL || def.url}: ${errorDescription} (${errorCode}).`
      this.emitStatus(providerId, {
        isLoading: false,
        lastError: msg,
        compatibilityState: 'error'
      })
      this.repo.updateBrowserSession(providerId, validatedURL || def.url, def.name, 'error')
    })

    // Allowlist navigation inside WebContentsView; open anything else externally
    wc.on('will-navigate', (event, targetUrl) => {
      if (!isHostAllowed(targetUrl, def.allowedHosts)) {
        event.preventDefault()
        if (isValidSafeExternalUrl(targetUrl)) {
          void this.openUrlExternal(targetUrl)
        }
      }
    })

    // Popups: allow OAuth popups on allowed hosts; otherwise open externally
    wc.setWindowOpenHandler(({ url }) => {
      if (isHostAllowed(url, def.allowedHosts)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 680,
            autoHideMenuBar: true,
            backgroundColor: '#FFFFFF',
            webPreferences: {
              partition: def.partition,
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true
            }
          }
        }
      }
      if (isValidSafeExternalUrl(url)) {
        void this.openUrlExternal(url)
      }
      return { action: 'deny' }
    })

    this.views.set(providerId, view)
    this.mainWindow.contentView.addChildView(view)
    view.setBounds({ x: 0, y: 0, width: 0, height: 0 })

    this.emitStatus(providerId, { isMounted: true, isLoading: true, lastError: null })
    this.repo.updateProvider({ id: providerId, lastOpenedAt: new Date().toISOString() })
    this.repo.logActivity('provider', providerId, 'opened', `Plataforma abierta: ${def.name}`)

    void wc.loadURL(def.url)
    return view
  }

  private clampBounds(bounds: ViewBounds): ViewBounds {
    const contentBounds = this.mainWindow.getContentBounds()
    const x = Math.max(0, Math.round(bounds.x))
    const y = Math.max(0, Math.round(bounds.y))
    const maxW = Math.max(0, contentBounds.width - x)
    const maxH = Math.max(0, contentBounds.height - y)
    const width = Math.max(0, Math.min(Math.round(bounds.width), maxW))
    const height = Math.max(0, Math.min(Math.round(bounds.height), maxH))
    return { x, y, width, height }
  }

  syncLayout(payload: WorkspaceBoundsPayload): void {
    if (this.mainWindow.isDestroyed()) return
    const activeIds = new Set<AIProviderId>()

    for (const slot of payload.slots) {
      activeIds.add(slot.providerId)
      const view = this.ensureView(slot.providerId)
      const clamped = this.clampBounds(slot.bounds)
      view.setVisible(clamped.width > 0 && clamped.height > 0)
      view.setBounds(clamped)
      this.emitStatus(slot.providerId, {
        isMounted: true,
        isVisible: clamped.width > 0 && clamped.height > 0
      })
    }

    for (const [providerId, view] of this.views.entries()) {
      if (!activeIds.has(providerId)) {
        view.setVisible(false)
        this.emitStatus(providerId, { isVisible: false })
      }
    }
  }

  hideAll(): void {
    for (const [providerId, view] of this.views.entries()) {
      view.setVisible(false)
      this.emitStatus(providerId, { isVisible: false })
    }
  }

  reload(providerId: AIProviderId): void {
    const view = this.views.get(providerId)
    if (!view) return
    const status = this.statuses.get(providerId)
    if (status?.compatibilityState === 'error') {
      void view.webContents.loadURL(AI_PROVIDER_MAP[providerId].url)
    } else {
      view.webContents.reload()
    }
  }

  goBack(providerId: AIProviderId): void {
    const view = this.views.get(providerId)
    if (view?.webContents.navigationHistory.canGoBack()) {
      view.webContents.navigationHistory.goBack()
    }
  }

  goForward(providerId: AIProviderId): void {
    const view = this.views.get(providerId)
    if (view?.webContents.navigationHistory.canGoForward()) {
      view.webContents.navigationHistory.goForward()
    }
  }

  closeView(providerId: AIProviderId): void {
    const view = this.views.get(providerId)
    if (!view) return
    try {
      if (!this.mainWindow.isDestroyed()) {
        this.mainWindow.contentView.removeChildView(view)
      }
      view.webContents.close()
    } catch {
      // Best-effort cleanup
    }
    this.views.delete(providerId)
    const def = AI_PROVIDER_MAP[providerId]
    this.emitStatus(providerId, {
      isMounted: false,
      isVisible: false,
      isLoading: false,
      canGoBack: false,
      canGoForward: false,
      currentUrl: def.url,
      title: def.name,
      lastError: null,
      compatibilityState: 'idle'
    })
    this.repo.updateBrowserSession(providerId, def.url, def.name, 'idle')
  }

  async clearSession(providerId: AIProviderId): Promise<void> {
    const def = AI_PROVIDER_MAP[providerId]
    const targetSession = session.fromPartition(def.partition, { cache: true })
    await targetSession.clearStorageData()
    await targetSession.clearCache()
    const view = this.views.get(providerId)
    if (view) {
      await view.webContents.loadURL(def.url)
    }
    this.repo.logActivity('provider', providerId, 'session_cleared', `Sesión reiniciada: ${def.name}`)
  }

  async openUrlExternal(url: string): Promise<void> {
    if (!isValidSafeExternalUrl(url)) return
    const pref = this.repo.getSettings().preferredExternalBrowser
    if (pref !== 'system') {
      try {
        const child = spawn(pref, [url], { detached: true, stdio: 'ignore' })
        child.on('error', () => {
          void shell.openExternal(url)
        })
        child.unref()
        return
      } catch {
        // Fallback below
      }
    }
    await shell.openExternal(url)
  }

  async openProviderExternal(providerId: AIProviderId): Promise<void> {
    const def = AI_PROVIDER_MAP[providerId]
    await this.openUrlExternal(def.url)
    this.emitStatus(providerId, { compatibilityState: 'external' })
    this.repo.updateProvider({ id: providerId, lastOpenedAt: new Date().toISOString() })
    this.repo.logActivity('provider', providerId, 'opened_external', `Abierto en navegador externo: ${def.name}`)
  }

  async captureSelectionOrClipboard(
    providerId: AIProviderId,
    clipboardText: string
  ): Promise<{ content: string; sourceUrl: string; usedSelection: boolean }> {
    const view = this.views.get(providerId)
    const fallbackUrl = AI_PROVIDER_MAP[providerId].url
    let selected = ''
    let sourceUrl = fallbackUrl

    if (view && !view.webContents.isDestroyed()) {
      sourceUrl = view.webContents.getURL() || fallbackUrl
      try {
        const result = await view.webContents.executeJavaScript(
          'String(window.getSelection ? window.getSelection().toString() : "")',
          true
        )
        if (typeof result === 'string' && result.trim()) {
          selected = result.trim()
        }
      } catch {
        // Fallback to clipboard below
      }
    }

    if (selected) {
      return { content: selected, sourceUrl, usedSelection: true }
    }
    return { content: clipboardText.trim(), sourceUrl, usedSelection: false }
  }

  disposeAll(): void {
    for (const providerId of Array.from(this.views.keys())) {
      this.closeView(providerId)
    }
  }
}
