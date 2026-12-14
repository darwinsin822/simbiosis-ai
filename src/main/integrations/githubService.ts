import { existsSync, statSync } from 'fs'
import { execFile } from 'child_process'
import { homedir } from 'os'
import { join } from 'path'
import { promisify } from 'util'
import type { GitHubIssueOrPr, GitHubRepo, GitHubStatus, GitHubUser } from '@shared/types'
import type { SimbiosisRepository } from '../database/repository'

const execFileAsync = promisify(execFile)

async function resolveGhBinary(): Promise<string | null> {
  const localGh = join(homedir(), '.local', 'bin', 'gh')
  if (existsSync(localGh)) return localGh
  try {
    const { stdout } = await execFileAsync('which', ['gh'], { timeout: 2500 })
    return stdout.trim().split('\n')[0] || null
  } catch {
    return null
  }
}

export class GitHubService {
  constructor(private readonly repo: SimbiosisRepository) {}

  private async isGhAuthenticated(ghBin: string): Promise<boolean> {
    try {
      await execFileAsync(ghBin, ['auth', 'status'], { timeout: 4000 })
      return true
    } catch {
      return false
    }
  }

  private async requestJson<T>(
    endpoint: string,
    preferSource?: 'gh_cli' | 'token'
  ): Promise<{ data: T; source: 'gh_cli' | 'token' }> {
    const token = this.repo.getGitHubToken()
    const ghBin = await resolveGhBinary()
    const ghAuth = ghBin ? await this.isGhAuthenticated(ghBin) : false

    const useToken =
      preferSource === 'token' ? Boolean(token) : Boolean(token && !ghAuth)

    if (useToken && token) {
      const rawUrl = endpoint.startsWith('http')
        ? endpoint
        : `https://api.github.com${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`
      const parsedUrl = new URL(rawUrl)
      if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'api.github.com') {
        throw new Error('Destino no permitido para el token de GitHub.')
      }
      const res = await fetch(parsedUrl.toString(), {
        redirect: 'error',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'User-Agent': 'SIMBIOSIS-AI',
          'X-GitHub-Api-Version': '2022-11-28'
        }
      })
      if (!res.ok) {
        throw new Error(`GitHub API respondió con HTTP ${res.status}.`)
      }
      return { data: (await res.json()) as T, source: 'token' }
    }

    if (ghBin && ghAuth) {
      const { stdout } = await execFileAsync(ghBin, ['api', endpoint], {
        timeout: 12000,
        maxBuffer: 8 * 1024 * 1024
      })
      return { data: JSON.parse(stdout) as T, source: 'gh_cli' }
    }

    throw new Error(
      'GitHub no está conectado. Inicia sesión con `gh auth login` o guarda un Personal Access Token.'
    )
  }

  private mapUser(raw: Record<string, unknown>): GitHubUser {
    return {
      login: String(raw.login ?? ''),
      name: raw.name ? String(raw.name) : null,
      avatarUrl: raw.avatar_url ? String(raw.avatar_url) : null,
      htmlUrl: String(raw.html_url ?? ''),
      publicRepos: Number(raw.public_repos ?? 0),
      totalPrivateRepos:
        typeof raw.total_private_repos === 'number'
          ? raw.total_private_repos
          : typeof raw.owned_private_repos === 'number'
            ? raw.owned_private_repos
            : null,
      followers: Number(raw.followers ?? 0)
    }
  }

  async getStatus(): Promise<GitHubStatus> {
    const ghBin = await resolveGhBinary()
    const ghAvailable = Boolean(ghBin)
    const ghAuthenticated = ghBin ? await this.isGhAuthenticated(ghBin) : false
    const tokenMeta = this.repo.getGitHubTokenMeta()

    if (!ghAuthenticated && !tokenMeta.hasToken) {
      return {
        connected: false,
        source: 'none',
        ghAvailable,
        ghAuthenticated,
        hasToken: false,
        maskedToken: '',
        user: null,
        error: null
      }
    }

    try {
      const { data, source } = await this.requestJson<Record<string, unknown>>('/user')
      return {
        connected: true,
        source,
        ghAvailable,
        ghAuthenticated,
        hasToken: tokenMeta.hasToken,
        maskedToken: tokenMeta.maskedToken,
        user: this.mapUser(data),
        error: null
      }
    } catch (err) {
      return {
        connected: false,
        source: 'none',
        ghAvailable,
        ghAuthenticated,
        hasToken: tokenMeta.hasToken,
        maskedToken: tokenMeta.maskedToken,
        user: null,
        error: err instanceof Error ? err.message : 'Error al consultar GitHub.'
      }
    }
  }

  async listRepos(): Promise<GitHubRepo[]> {
    const { data } = await this.requestJson<Array<Record<string, unknown>>>(
      '/user/repos?sort=pushed&direction=desc&per_page=60&affiliation=owner,collaborator,organization_member'
    )
    return data.map((r) => ({
      id: Number(r.id),
      name: String(r.name ?? ''),
      fullName: String(r.full_name ?? ''),
      description: r.description ? String(r.description) : null,
      htmlUrl: String(r.html_url ?? ''),
      cloneUrl: String(r.clone_url ?? ''),
      defaultBranch: String(r.default_branch ?? 'main'),
      language: r.language ? String(r.language) : null,
      stargazersCount: Number(r.stargazers_count ?? 0),
      forksCount: Number(r.forks_count ?? 0),
      openIssuesCount: Number(r.open_issues_count ?? 0),
      isPrivate: Boolean(r.private),
      isFork: Boolean(r.fork),
      pushedAt: String(r.pushed_at ?? r.updated_at ?? '')
    }))
  }

  async listIssuesAndPrs(login: string): Promise<GitHubIssueOrPr[]> {
    const query = encodeURIComponent(`is:open involves:${login}`)
    const { data } = await this.requestJson<{ items?: Array<Record<string, unknown>> }>(
      `/search/issues?q=${query}&sort=updated&order=desc&per_page=30`
    )
    const items = data.items ?? []
    return items.map((item) => {
      const repoUrl = String(item.repository_url ?? '')
      const repoFullName = repoUrl.replace(/^https:\/\/api\.github\.com\/repos\//, '')
      const userObj = item.user as Record<string, unknown> | undefined
      return {
        id: Number(item.id),
        number: Number(item.number),
        title: String(item.title ?? ''),
        state: String(item.state ?? 'open'),
        isPullRequest: Boolean(item.pull_request),
        repoFullName,
        htmlUrl: String(item.html_url ?? ''),
        author: userObj?.login ? String(userObj.login) : '—',
        createdAt: String(item.created_at ?? ''),
        updatedAt: String(item.updated_at ?? '')
      }
    })
  }

  async cloneRepo(
    cloneUrl: string,
    destinationDir: string
  ): Promise<{ ok: boolean; targetPath: string; message: string }> {
    if (!existsSync(destinationDir) || !statSync(destinationDir).isDirectory()) {
      throw new Error('El directorio destino no existe o no es una carpeta.')
    }
    const parsed = new URL(cloneUrl)
    const repoName = (parsed.pathname.split('/').pop() || 'repo').replace(/\.git$/, '')
    if (!/^[A-Za-z0-9_.-]+$/.test(repoName) || repoName === '.' || repoName === '..') {
      throw new Error('Nombre de repositorio inválido.')
    }
    const targetPath = join(destinationDir, repoName)
    if (existsSync(targetPath)) {
      throw new Error(`Ya existe una carpeta llamada "${repoName}" en ese directorio.`)
    }
    await execFileAsync('git', ['clone', '--', cloneUrl, targetPath], { timeout: 120_000 })
    this.repo.logActivity('github', repoName, 'cloned', `Repositorio clonado: ${repoName}`)
    return {
      ok: true,
      targetPath,
      message: `Repositorio clonado en ${targetPath}`
    }
  }
}
