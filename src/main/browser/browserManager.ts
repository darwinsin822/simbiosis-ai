import { app, BrowserWindow, WebContentsView, clipboard, session, shell } from 'electron'
import { spawn } from 'child_process'
import { AI_PROVIDER_MAP, AI_PROVIDERS } from '@shared/constants/providers'
import { isHostAllowed, isValidSafeExternalUrl } from '@shared/schemas'
import type {
  AIProviderId,
  BroadcastResultItem,
  BrowserViewStatus,
  CapturedResponseItem,
  ViewBounds,
  WorkspaceBoundsPayload
} from '@shared/types'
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
        zoomFactor: 1,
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

    // Security (Splinter): never silently grant clipboard-read; verify origin against provider allowlist
    providerSession.setPermissionRequestHandler((_webContents, permission, callback, details) => {
      const originAllowed = details?.requestingUrl
        ? isHostAllowed(details.requestingUrl, def.allowedHosts)
        : false
      const allowedPermissions = new Set(['clipboard-sanitized-write', 'notifications'])
      callback(originAllowed && allowedPermissions.has(permission))
    })
    providerSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
      const originAllowed = requestingOrigin
        ? isHostAllowed(requestingOrigin, def.allowedHosts)
        : false
      return originAllowed && permission === 'notifications'
    })

    const view = new WebContentsView({
      webPreferences: {
        partition: def.partition,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: true,
        devTools: !app.isPackaged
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

    // Allowlist navigation & server redirects inside WebContentsView; open anything else externally
    wc.on('will-navigate', (event, targetUrl) => {
      if (!isHostAllowed(targetUrl, def.allowedHosts)) {
        event.preventDefault()
        if (isValidSafeExternalUrl(targetUrl)) {
          void this.openUrlExternal(targetUrl)
        }
      }
    })

    wc.on('will-redirect', (event, targetUrl) => {
      if (!isHostAllowed(targetUrl, def.allowedHosts)) {
        event.preventDefault()
        if (isValidSafeExternalUrl(targetUrl)) {
          void this.openUrlExternal(targetUrl)
        }
      }
    })

    // Popups: allow OAuth popups on allowed hosts; apply identical security guards to child window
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
              sandbox: true,
              devTools: !app.isPackaged
            }
          }
        }
      }
      if (isValidSafeExternalUrl(url)) {
        void this.openUrlExternal(url)
      }
      return { action: 'deny' }
    })

    wc.on('did-create-window', (childWindow) => {
      const childWc = childWindow.webContents
      const guardChild = (event: Electron.Event, targetUrl: string) => {
        if (!isHostAllowed(targetUrl, def.allowedHosts)) {
          event.preventDefault()
          if (isValidSafeExternalUrl(targetUrl)) {
            void this.openUrlExternal(targetUrl)
          }
        }
      }
      childWc.on('will-navigate', guardChild)
      childWc.on('will-redirect', guardChild)
      childWc.setWindowOpenHandler(({ url }) => {
        if (isValidSafeExternalUrl(url)) {
          void this.openUrlExternal(url)
        }
        return { action: 'deny' }
      })
    })

    this.views.set(providerId, view)
    this.mainWindow.contentView.addChildView(view)
    view.setBounds({ x: 0, y: 0, width: 0, height: 0 })

    this.emitStatus(providerId, { isMounted: true, isLoading: true, lastError: null })
    this.repo.updateProvider({ id: providerId, lastOpenedAt: new Date().toISOString() })
    this.repo.recordProviderUsage(providerId, 'open', 0)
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

  setZoom(providerId: AIProviderId, zoomFactor: number): number {
    const clamped = Math.max(0.5, Math.min(1.5, Math.round(zoomFactor * 100) / 100))
    const view = this.views.get(providerId)
    if (view && !view.webContents.isDestroyed()) {
      view.webContents.setZoomFactor(clamped)
    }
    this.emitStatus(providerId, { zoomFactor: clamped })
    return clamped
  }

  async broadcastPrompt(
    providerIds: AIProviderId[],
    prompt: string,
    pressEnter: boolean
  ): Promise<BroadcastResultItem[]> {
    const results: BroadcastResultItem[] = []
    // Always copy once to clipboard so user can manually paste if a site blocks insertion
    clipboard.writeText(prompt)

    const estimatedPromptTokens = Math.max(1, Math.ceil(prompt.length / 4))
    const isJudgePrompt = prompt.includes('<respuesta id="R1"')

    for (const providerId of providerIds) {
      const view = this.views.get(providerId)
      const def = AI_PROVIDER_MAP[providerId]
      if (!view || view.webContents.isDestroyed()) {
        results.push({
          providerId,
          ok: false,
          method: 'not_mounted',
          message: `${def.name} no está abierto en el workspace.`
        })
        continue
      }

      this.repo.recordProviderUsage(
        providerId,
        isJudgePrompt ? 'judge' : 'broadcast',
        estimatedPromptTokens
      )

      try {
        const wc = view.webContents
        wc.focus()
        // Focus the active composer element without touching auth/cookies/tokens
        const focused = await wc.executeJavaScript(
          `(() => {
            const el = document.querySelector('textarea:not([disabled]), [contenteditable="true"]:not([aria-hidden="true"]), div[role="textbox"]');
            if (el) { el.focus(); return true; }
            return false;
          })()`,
          true
        )

        if (focused) {
          await wc.insertText(prompt)
          if (pressEnter) {
            // Try clicking a visible Send button first; fallback to Return key
            const clickedSend = await wc.executeJavaScript(
              `(() => {
                const selectors = [
                  'button[data-testid="send-button"]',
                  'button[data-testid*="send" i]',
                  'button[aria-label*="Send" i]',
                  'button[aria-label*="Enviar" i]',
                  'button[type="submit"]:not([disabled])'
                ];
                for (const sel of selectors) {
                  const btn = document.querySelector(sel);
                  if (btn && !btn.disabled && btn.offsetParent !== null) {
                    btn.click();
                    return true;
                  }
                }
                return false;
              })()`,
              true
            )
            if (!clickedSend) {
              wc.sendInputEvent({ type: 'keyDown', keyCode: 'Return' })
              wc.sendInputEvent({ type: 'keyUp', keyCode: 'Return' })
            }
          }
          results.push({
            providerId,
            ok: true,
            method: 'inserted',
            message: pressEnter
              ? `Enviado a ${def.name}`
              : `Insertado en ${def.name} (listo para revisar y enviar)`
          })
        } else {
          results.push({
            providerId,
            ok: true,
            method: 'clipboard_fallback',
            message: `${def.name}: no se detectó campo de texto; copiado al portapapeles (Ctrl+V).`
          })
        }
      } catch {
        results.push({
          providerId,
          ok: true,
          method: 'clipboard_fallback',
          message: `${def.name}: copiado al portapapeles (Ctrl+V).`
        })
      }
    }

    return results
  }

  async captureLatestResponses(providerIds: AIProviderId[]): Promise<CapturedResponseItem[]> {
    const captured: CapturedResponseItem[] = []
    for (const providerId of providerIds) {
      const def = AI_PROVIDER_MAP[providerId]
      const view = this.views.get(providerId)
      if (!view || view.webContents.isDestroyed()) {
        captured.push({ providerId, name: def.name, content: '', usedSelection: false })
        continue
      }

      try {
        // Security: reads ONLY visible user selection or last rendered assistant text block;
        // never reads cookies, storage, hidden inputs or password fields.
        const extracted = (await view.webContents.executeJavaScript(
          `(() => {
            const sel = window.getSelection ? String(window.getSelection().toString() || '').trim() : '';
            if (sel.length > 0) {
              return { content: sel.slice(0, 12000), usedSelection: true };
            }
            const selectors = [
              '[data-message-author-role="assistant"]',
              'div.font-claude-response',
              'div.font-claude-message',
              'message-content',
              '.ds-markdown',
              '.markdown',
              'article',
              '[role="article"]'
            ];
            let best = '';
            for (const s of selectors) {
              const nodes = document.querySelectorAll(s);
              if (nodes.length > 0) {
                const last = nodes[nodes.length - 1];
                const txt = String(last.innerText || last.textContent || '').trim();
                if (txt.length > 20) {
                  best = txt;
                  break;
                }
              }
            }
            return { content: best.slice(0, 12000), usedSelection: false };
          })()`,
          true
        )) as { content?: string; usedSelection?: boolean }

        captured.push({
          providerId,
          name: def.name,
          content: typeof extracted?.content === 'string' ? extracted.content : '',
          usedSelection: Boolean(extracted?.usedSelection)
        })
      } catch {
        captured.push({ providerId, name: def.name, content: '', usedSelection: false })
      }
    }
    return captured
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
    this.repo.recordProviderUsage(providerId, 'open', 0)
    this.repo.logActivity('provider', providerId, 'opened_external', `Abierto en navegador externo: ${def.name}`)
  }

  disposeAll(): void {
    for (const providerId of Array.from(this.views.keys())) {
      this.closeView(providerId)
    }
  }
}
