import { join } from 'path'
import { pathToFileURL } from 'url'
import { BrowserWindow, session, shell } from 'electron'
import { is } from '@electron-toolkit/utils'
import { isValidSafeExternalUrl } from '@shared/schemas'

export function getAllowedRendererOriginUrl(): string {
  return pathToFileURL(join(__dirname, '../renderer/index.html')).href
}

export function isTrustedRendererUrl(rawUrl: string): boolean {
  if (!rawUrl) return false
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    try {
      const target = new URL(rawUrl)
      const devOrigin = new URL(process.env['ELECTRON_RENDERER_URL']).origin
      return target.origin === devOrigin
    } catch {
      return false
    }
  }
  const cleanUrl = rawUrl.split('#')[0].split('?')[0]
  return cleanUrl === getAllowedRendererOriginUrl()
}

export function createMainWindow(): BrowserWindow {
  // Security (Splinter): deny all implicit browser permissions in the privileged renderer
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => {
    callback(false)
  })
  session.defaultSession.setPermissionCheckHandler(() => false)

  const mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    show: false,
    title: 'SIMBIOSIS AI',
    backgroundColor: '#FFFFFF',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isValidSafeExternalUrl(url)) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  // Prevent embedding <webview> tags inside the privileged renderer
  mainWindow.webContents.on('will-attach-webview', (event) => {
    event.preventDefault()
  })

  // Strictly pin navigation & redirects to our own renderer HTML / dev origin
  const guardNavigation = (event: Electron.Event, targetUrl: string) => {
    if (isTrustedRendererUrl(targetUrl)) return
    event.preventDefault()
    if (isValidSafeExternalUrl(targetUrl)) {
      void shell.openExternal(targetUrl)
    }
  }

  mainWindow.webContents.on('will-navigate', guardNavigation)
  mainWindow.webContents.on('will-redirect', guardNavigation)

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return mainWindow
}
