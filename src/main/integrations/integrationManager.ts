import { existsSync, statSync } from 'fs'
import { execFile, spawn } from 'child_process'
import { homedir } from 'os'
import { join } from 'path'
import { promisify } from 'util'
import { isLocalhostHttpUrl } from '@shared/schemas'
import type { GitRepoStatus, IntegrationInfo } from '@shared/types'
import type { SimbiosisRepository } from '../database/repository'

const execFileAsync = promisify(execFile)

async function findExecutable(candidates: string[]): Promise<string | null> {
  for (const name of candidates) {
    if (name.includes('/')) {
      if (existsSync(name)) return name
      continue
    }
    try {
      const { stdout } = await execFileAsync('which', [name], { timeout: 2500 })
      const resolved = stdout.trim().split('\n')[0]
      if (resolved) return resolved
    } catch {
      // Not in PATH
    }
  }
  return null
}

async function getCommandVersion(binary: string, args: string[] = ['--version']): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync(binary, args, { timeout: 3000 })
    const first = stdout.trim().split('\n')[0]
    return first ? first.slice(0, 80) : null
  } catch {
    return null
  }
}

export class IntegrationManager {
  constructor(private readonly repo: SimbiosisRepository) {}

  async checkOpenCodeServer(rawUrl: string): Promise<{ reachable: boolean; details: string }> {
    const url = rawUrl.trim()
    if (!url || !isLocalhostHttpUrl(url)) {
      return {
        reachable: false,
        details: 'Solo se permiten direcciones locales (localhost o 127.0.0.1) por seguridad.'
      }
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2000)
    try {
      const res = await fetch(url, { method: 'GET', redirect: 'manual', signal: controller.signal })
      return {
        reachable: true,
        details: `Servidor local respondió con HTTP ${res.status}.`
      }
    } catch {
      return {
        reachable: false,
        details: `No se detectó un servidor OpenCode escuchando en ${url}.`
      }
    } finally {
      clearTimeout(timer)
    }
  }

  async detectOpenCode(): Promise<IntegrationInfo> {
    const settings = this.repo.getSettings()
    const home = homedir()
    const binaryCandidates = [
      settings.opencodeBinaryPath,
      'opencode',
      '/opt/OpenCode/opencode',
      '/opt/OpenCode/OpenCode',
      join(home, '.opencode', 'bin', 'opencode'),
      join(home, '.local', 'bin', 'opencode')
    ].filter(Boolean)

    const binary = await findExecutable(binaryCandidates)
    const desktopExists = existsSync('/opt/OpenCode')
    const configExists = existsSync(join(home, '.config', 'opencode'))
    const serverCheck = await this.checkOpenCodeServer(settings.opencodeServerUrl)

    const version = binary ? await getCommandVersion(binary) : null
    const available = Boolean(binary || desktopExists)

    return {
      id: 'opencode',
      name: 'OpenCode',
      available,
      path: binary ?? (desktopExists ? '/opt/OpenCode' : null),
      version,
      status: available ? (serverCheck.reachable || binary ? 'disponible' : 'parcial') : 'no_detectado',
      details: available
        ? `${desktopExists ? 'Instalación de escritorio detectada en /opt/OpenCode. ' : ''}${configExists ? 'Configuración existente detectada (no modificada). ' : ''}${serverCheck.details}`
        : 'No se encontró OpenCode instalado. Puedes configurar su ruta en Ajustes.',
      serverReachable: serverCheck.reachable,
      serverUrl: settings.opencodeServerUrl,
      capabilities: [
        'Detección local sin modificar configuración',
        'Apertura de carpetas de proyecto',
        'Verificación de servidor local en loopback',
        'Preparación manual de prompts desde Prompt Studio'
      ]
    }
  }

  async detectAntigravity(): Promise<IntegrationInfo> {
    const settings = this.repo.getSettings()
    const home = homedir()
    const candidates = [
      settings.antigravityPath,
      'antigravity',
      join(home, '.local', 'bin', 'agy'),
      '/opt/Antigravity/antigravity',
      '/usr/bin/antigravity'
    ].filter(Boolean)

    const binary = await findExecutable(candidates)
    const desktopEntry =
      existsSync(join(home, '.local', 'share', 'applications', 'antigravity.desktop')) ||
      existsSync('/usr/share/applications/antigravity.desktop')

    const available = Boolean(binary || desktopEntry)
    const version = binary && binary.endsWith('/antigravity') ? await getCommandVersion(binary) : null

    return {
      id: 'antigravity',
      name: 'Google Antigravity',
      available,
      path: binary ?? (desktopEntry ? join(home, '.local', 'share', 'applications', 'antigravity.desktop') : null),
      version,
      status: available ? 'disponible' : 'no_detectado',
      details: available
        ? 'Antigravity detectado en el sistema (integración complementaria sin modificar procesos internos).'
        : 'No se detectó Antigravity automáticamente. Configura su ruta si está instalado.',
      capabilities: [
        'Detección de disponibilidad local',
        'Apertura de proyectos o directorios',
        'Copia de instrucciones preparadas',
        'Documentación de conexiones MCP compatibles'
      ]
    }
  }

  async detectGit(): Promise<IntegrationInfo> {
    const binary = await findExecutable(['git'])
    const version = binary ? await getCommandVersion(binary, ['--version']) : null
    return {
      id: 'git',
      name: 'Git',
      available: Boolean(binary),
      path: binary,
      version,
      status: binary ? 'disponible' : 'no_detectado',
      details: binary
        ? 'Git disponible para inspeccionar estado, rama y último commit de cada proyecto.'
        : 'Git no está instalado en el sistema.',
      capabilities: [
        'Lectura de rama activa',
        'Detección de cambios sin confirmar',
        'Consulta del último commit (solo lectura)'
      ]
    }
  }

  async detectTerminal(): Promise<IntegrationInfo> {
    const binary = await findExecutable([
      'gnome-terminal',
      'x-terminal-emulator',
      'xfce4-terminal',
      'konsole',
      'tilix',
      'alacritty',
      'kitty'
    ])
    return {
      id: 'terminal',
      name: 'Terminal de Linux',
      available: Boolean(binary),
      path: binary,
      version: null,
      status: binary ? 'disponible' : 'no_detectado',
      details: binary
        ? `Terminal detectada: ${binary}. Se abre en el directorio del proyecto seleccionado.`
        : 'No se detectó un emulador de terminal compatible.',
      capabilities: [
        'Abrir terminal en el directorio del proyecto',
        'Sin ejecución automática de comandos destructivos'
      ]
    }
  }

  async detectMcp(): Promise<IntegrationInfo> {
    const home = homedir()
    const opencodeConfig = join(home, '.config', 'opencode')
    const hasOpencodeDir = existsSync(opencodeConfig)
    return {
      id: 'mcp',
      name: 'MCP (Model Context Protocol)',
      available: hasOpencodeDir,
      path: hasOpencodeDir ? opencodeConfig : null,
      version: null,
      status: hasOpencodeDir ? 'parcial' : 'no_detectado',
      details:
        'Conexión preparada para integraciones explícitas compatibles con MCP. SIMBIOSIS AI no modifica configuraciones MCP de herramientas externas automáticamente.',
      capabilities: [
        'Inspección de rutas de configuración (solo lectura)',
        'Arquitectura preparada para clientes MCP explícitos en futuras versiones'
      ]
    }
  }

  async detectAll(): Promise<IntegrationInfo[]> {
    return Promise.all([
      this.detectOpenCode(),
      this.detectAntigravity(),
      this.detectGit(),
      this.detectTerminal(),
      this.detectMcp()
    ])
  }

  async openOpenCode(projectPath?: string | null): Promise<{ ok: boolean; message: string }> {
    const info = await this.detectOpenCode()
    if (!info.available || !info.path) {
      return { ok: false, message: 'OpenCode no está detectado en este equipo.' }
    }
    const target = projectPath && existsSync(projectPath) ? projectPath : undefined
    const isDir = statSync(info.path).isDirectory()

    if (isDir) {
      try {
        const child = spawn('gtk-launch', ['opencode-desktop'], { detached: true, stdio: 'ignore' })
        child.on('error', () => {
          // ignore
        })
        child.unref()
        this.repo.logActivity('integration', 'opencode', 'opened', 'OpenCode Desktop iniciado')
        return {
          ok: true,
          message: target
            ? `OpenCode Desktop iniciado. Ruta del proyecto disponible para abrir: ${target}`
            : 'OpenCode Desktop iniciado.'
        }
      } catch (err) {
        return { ok: false, message: `Error al abrir OpenCode: ${(err as Error).message}` }
      }
    }

    const args = target ? [target] : []
    try {
      const child = spawn(info.path, args, { detached: true, stdio: 'ignore' })
      child.unref()
      this.repo.logActivity('integration', 'opencode', 'opened', 'OpenCode iniciado')
      return { ok: true, message: target ? `OpenCode abierto en ${target}` : 'OpenCode iniciado.' }
    } catch (err) {
      return { ok: false, message: `No se pudo iniciar OpenCode: ${(err as Error).message}` }
    }
  }

  async openAntigravity(projectPath?: string | null): Promise<{ ok: boolean; message: string }> {
    const info = await this.detectAntigravity()
    if (!info.available || !info.path) {
      return { ok: false, message: 'Antigravity no está detectado en este equipo.' }
    }
    const target = projectPath && existsSync(projectPath) ? projectPath : undefined

    try {
      if (info.path.endsWith('.desktop')) {
        const child = spawn('gtk-launch', ['antigravity'], { detached: true, stdio: 'ignore' })
        child.unref()
      } else {
        const args = target ? [target] : []
        const child = spawn(info.path, args, { detached: true, stdio: 'ignore' })
        child.unref()
      }
      this.repo.logActivity('integration', 'antigravity', 'opened', 'Antigravity iniciado')
      return {
        ok: true,
        message: target ? `Antigravity iniciado para ${target}` : 'Antigravity iniciado.'
      }
    } catch (err) {
      return { ok: false, message: `No se pudo iniciar Antigravity: ${(err as Error).message}` }
    }
  }

  async openTerminal(projectPath?: string | null): Promise<{ ok: boolean; message: string }> {
    const term = await this.detectTerminal()
    if (!term.available || !term.path) {
      return { ok: false, message: 'No se encontró una terminal compatible.' }
    }
    const cwd = projectPath && existsSync(projectPath) ? projectPath : homedir()
    try {
      let args: string[] = []
      if (term.path.includes('gnome-terminal')) {
        args = [`--working-directory=${cwd}`]
      } else if (term.path.includes('xfce4-terminal')) {
        args = [`--working-directory=${cwd}`]
      } else if (term.path.includes('konsole')) {
        args = ['--workdir', cwd]
      }
      const child = spawn(term.path, args, { cwd, detached: true, stdio: 'ignore' })
      child.unref()
      this.repo.logActivity('integration', 'terminal', 'opened', `Terminal abierta en ${cwd}`)
      return { ok: true, message: `Terminal abierta en ${cwd}` }
    } catch (err) {
      return { ok: false, message: `No se pudo abrir la terminal: ${(err as Error).message}` }
    }
  }

  async getGitStatus(repoPath: string): Promise<GitRepoStatus> {
    if (!repoPath || !existsSync(repoPath)) {
      return {
        isRepo: false,
        rootPath: repoPath,
        branch: null,
        clean: true,
        changedFiles: 0,
        lastCommit: null,
        error: 'El directorio no existe.'
      }
    }
    try {
      const { stdout: branchOut } = await execFileAsync(
        'git',
        ['-C', repoPath, 'rev-parse', '--abbrev-ref', 'HEAD'],
        { timeout: 3000 }
      )
      const { stdout: statusOut } = await execFileAsync(
        'git',
        ['-C', repoPath, 'status', '--porcelain'],
        { timeout: 3000 }
      )
      let lastCommit: string | null = null
      try {
        const { stdout: logOut } = await execFileAsync(
          'git',
          ['-C', repoPath, 'log', '-1', '--pretty=%h %s'],
          { timeout: 3000 }
        )
        lastCommit = logOut.trim() || null
      } catch {
        lastCommit = null
      }
      const lines = statusOut.trim() ? statusOut.trim().split('\n') : []
      return {
        isRepo: true,
        rootPath: repoPath,
        branch: branchOut.trim() || null,
        clean: lines.length === 0,
        changedFiles: lines.length,
        lastCommit
      }
    } catch {
      return {
        isRepo: false,
        rootPath: repoPath,
        branch: null,
        clean: true,
        changedFiles: 0,
        lastCommit: null,
        error: 'El directorio no es un repositorio Git.'
      }
    }
  }
}
