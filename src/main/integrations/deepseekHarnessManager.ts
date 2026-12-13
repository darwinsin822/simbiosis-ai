import { existsSync } from 'fs'
import { execFile, spawn, type ChildProcess } from 'child_process'
import { join } from 'path'
import { promisify } from 'util'
import type { DshStatus } from '@shared/types'
import type { SimbiosisRepository } from '../database/repository'

const execFileAsync = promisify(execFile)

export class DeepSeekHarnessManager {
  private child: ChildProcess | null = null
  private logs: string[] = []
  private lastError: string | null = null
  private readonly url = 'http://127.0.0.1:3080'

  constructor(
    private readonly repoPath: string,
    private readonly repo: SimbiosisRepository
  ) {}

  private pushLog(line: string): void {
    const clean = line.trim()
    if (!clean) return
    this.logs.push(clean)
    if (this.logs.length > 40) {
      this.logs = this.logs.slice(-40)
    }
  }

  private async isPnpmAvailable(): Promise<boolean> {
    try {
      await execFileAsync('which', ['pnpm'], { timeout: 2500 })
      return true
    } catch {
      return existsSync(join(process.env.HOME || '', '.local', 'bin', 'pnpm'))
    }
  }

  private async isReachable(): Promise<boolean> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 1500)
    try {
      const res = await fetch(this.url, { method: 'GET', signal: controller.signal })
      return res.status < 500
    } catch {
      return false
    } finally {
      clearTimeout(timer)
    }
  }

  async getStatus(): Promise<DshStatus> {
    const repoPresent = existsSync(join(this.repoPath, 'package.json'))
    const hasNodeModules = existsSync(join(this.repoPath, 'node_modules'))
    const [pnpmAvailable, reachable] = await Promise.all([
      this.isPnpmAvailable(),
      this.isReachable()
    ])
    const managedByApp = Boolean(this.child && !this.child.killed && this.child.exitCode === null)
    return {
      repoPresent,
      repoPath: this.repoPath,
      hasNodeModules,
      pnpmAvailable,
      running: managedByApp || reachable,
      managedByApp,
      url: this.url,
      reachable,
      pid: this.child?.pid ?? null,
      lastError: this.lastError,
      logTail: [...this.logs]
    }
  }

  async start(mode: 'source' | 'npx' = 'npx'): Promise<DshStatus> {
    const current = await this.getStatus()
    if (current.running) return current

    const { apiKey, config } = this.repo.getApiConfigWithSecret('deepseek')
    this.lastError = null
    this.logs = []

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      PATH: `${join(process.env.HOME || '', '.local', 'bin')}:${process.env.PATH || ''}`
    }
    // Inject DeepSeek API key solely in process memory, never written to disk
    if (apiKey) {
      env.DEEPSEEK_API_KEY = apiKey
      env.DEEPSEEK_BASE_URL = config.baseUrl
    }

    try {
      if (mode === 'source' && current.repoPresent) {
        if (!current.hasNodeModules) {
          throw new Error(
            'El repositorio clonado aún no tiene dependencias instaladas. Ejecuta "pnpm install && pnpm run build" en integrations/deepseek-harness o usa modo npx.'
          )
        }
        const pnpmBin = existsSync(join(process.env.HOME || '', '.local', 'bin', 'pnpm'))
          ? join(process.env.HOME || '', '.local', 'bin', 'pnpm')
          : 'pnpm'
        this.pushLog(`Iniciando dsh desde el repositorio local: ${this.repoPath}`)
        this.child = spawn(pnpmBin, ['dsh', 'web', '--no-open'], {
          cwd: this.repoPath,
          env,
          stdio: ['ignore', 'pipe', 'pipe']
        })
      } else {
        this.pushLog('Iniciando @deepseek-ai/dsh web --no-open vía npx')
        this.child = spawn('npx', ['-y', '@deepseek-ai/dsh', 'web', '--no-open'], {
          cwd: current.repoPresent ? this.repoPath : process.cwd(),
          env,
          stdio: ['ignore', 'pipe', 'pipe']
        })
      }

      this.child.stdout?.on('data', (chunk) => {
        String(chunk)
          .split('\n')
          .forEach((line) => this.pushLog(line))
      })
      this.child.stderr?.on('data', (chunk) => {
        String(chunk)
          .split('\n')
          .forEach((line) => this.pushLog(line))
      })
      this.child.on('error', (err) => {
        this.lastError = err.message
        this.pushLog(`ERROR: ${err.message}`)
        this.child = null
      })
      this.child.on('exit', (code) => {
        this.pushLog(`Proceso dsh finalizado (código ${code ?? 'null'})`)
        this.child = null
      })

      this.repo.logActivity(
        'dsh',
        'deepseek-harness',
        'started',
        `DeepSeek Harness (dsh) iniciado en ${this.url}`
      )
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err)
      this.pushLog(`ERROR: ${this.lastError}`)
      this.child = null
    }

    return this.getStatus()
  }

  stop(): void {
    if (this.child && this.child.exitCode === null) {
      this.pushLog('Deteniendo proceso dsh…')
      this.child.kill('SIGTERM')
      this.child = null
    }
  }

  dispose(): void {
    this.stop()
  }
}
