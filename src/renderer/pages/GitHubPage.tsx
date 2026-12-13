import React, { useEffect, useMemo, useState } from 'react'
import {
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  GitPullRequest,
  Github,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  Star
} from 'lucide-react'
import type { GitHubIssueOrPr, GitHubRepo, GitHubStatus } from '@shared/types'
import { Badge, Button, Card, EmptyState, Field, Input } from '@renderer/components/ui/primitives'
import { useAppStore } from '@renderer/stores/useAppStore'
import { formatDateShort } from '@renderer/utils/cn'

type Tab = 'repos' | 'issues' | 'prs'

export function GitHubPage(): React.ReactElement {
  const pushToast = useAppStore((s) => s.pushToast)

  const [status, setStatus] = useState<GitHubStatus | null>(null)
  const [repos, setRepos] = useState<GitHubRepo[]>([])
  const [items, setItems] = useState<GitHubIssueOrPr[]>([])
  const [tab, setTab] = useState<Tab>('repos')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [tokenInput, setTokenInput] = useState('')
  const [cloningId, setCloningId] = useState<number | null>(null)

  const loadGitHub = async () => {
    setLoading(true)
    const statusRes = await window.simbiosis.github.getStatus()
    if (statusRes.ok && statusRes.data) {
      setStatus(statusRes.data)
      if (statusRes.data.connected && statusRes.data.user) {
        const [reposRes, itemsRes] = await Promise.all([
          window.simbiosis.github.listRepos(),
          window.simbiosis.github.listIssuesPrs(statusRes.data.user.login)
        ])
        if (reposRes.ok && reposRes.data) setRepos(reposRes.data)
        if (itemsRes.ok && itemsRes.data) setItems(itemsRes.data)
      } else {
        setRepos([])
        setItems([])
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    void loadGitHub()
  }, [])

  const filteredRepos = useMemo(() => {
    if (!query.trim()) return repos
    const q = query.toLowerCase()
    return repos.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q) ||
        (r.language ?? '').toLowerCase().includes(q)
    )
  }, [query, repos])

  const openIssues = useMemo(() => items.filter((i) => !i.isPullRequest), [items])
  const openPrs = useMemo(() => items.filter((i) => i.isPullRequest), [items])

  const handleSaveToken = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tokenInput.trim()) return
    const res = await window.simbiosis.github.saveToken(tokenInput.trim())
    if (res.ok && res.data) {
      setTokenInput('')
      setStatus(res.data)
      pushToast(
        res.data.connected ? 'GitHub conectado con token' : res.data.error ?? 'Token guardado',
        res.data.connected ? 'success' : 'error'
      )
      void loadGitHub()
    } else {
      pushToast(res.error ?? 'No se pudo guardar el token', 'error')
    }
  }

  const handleDeleteToken = async () => {
    const res = await window.simbiosis.github.deleteToken()
    if (res.ok && res.data) {
      setStatus(res.data)
      pushToast('Token de GitHub eliminado')
      void loadGitHub()
    }
  }

  const handleCloneRepo = async (repo: GitHubRepo) => {
    const dirRes = await window.simbiosis.dialog.selectDirectory()
    if (!dirRes.ok || !dirRes.data) return
    setCloningId(repo.id)
    const res = await window.simbiosis.github.cloneRepo({
      cloneUrl: repo.cloneUrl,
      destinationDir: dirRes.data
    })
    setCloningId(null)
    if (res.ok && res.data) {
      pushToast(res.data.message, 'success')
    } else {
      pushToast(res.error ?? 'Error al clonar repositorio', 'error')
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">GitHub</h1>
          <p className="mt-1 text-sm text-[#737373]">
            Consulta tus repositorios, Pull Requests e Issues directamente desde SIMBIOSIS AI.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {status?.connected ? (
            <Badge tone="success">
              Conectado ({status.source === 'gh_cli' ? 'gh CLI' : 'Token API'})
            </Badge>
          ) : (
            <Badge tone="outline">Desconectado</Badge>
          )}
          <Button variant="secondary" size="sm" onClick={() => void loadGitHub()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </Button>
        </div>
      </header>

      {/* Profile or connection card */}
      {status?.connected && status.user ? (
        <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#F7F7F7] text-[#171717]">
              <Github className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#171717]">
                {status.user.name || status.user.login}
              </h2>
              <p className="text-xs text-[#737373]">
                @{status.user.login} · {status.user.publicRepos} públicos
                {status.user.totalPrivateRepos !== null
                  ? ` · ${status.user.totalPrivateRepos} privados`
                  : ''}{' '}
                · {status.user.followers} seguidores
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {status.hasToken ? (
              <Button size="sm" variant="danger" onClick={() => void handleDeleteToken()}>
                Borrar token
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void window.simbiosis.shell.openExternal(status.user!.htmlUrl)}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Abrir perfil
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="space-y-4 p-5">
          <div className="flex items-start gap-3">
            <KeyRound className="mt-0.5 h-5 w-5 text-[#737373]" />
            <div>
              <h2 className="text-sm font-semibold text-[#171717]">Conectar cuenta de GitHub</h2>
              <p className="mt-0.5 text-xs text-[#737373]">
                SIMBIOSIS AI detecta automáticamente tu sesión de <code className="rounded bg-[#F7F7F7] px-1">gh auth login</code> o puedes guardar un Personal Access Token (cifrado con el llavero del sistema).
              </p>
              {status?.error ? (
                <p className="mt-2 text-xs text-[#991b1b]">{status.error}</p>
              ) : null}
            </div>
          </div>
          <form onSubmit={handleSaveToken} className="flex flex-wrap items-end gap-2">
            <div className="w-full max-w-md">
              <Field label="Personal Access Token (opcional si usas gh CLI)">
                <Input
                  type="password"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="ghp_... o github_pat_..."
                />
              </Field>
            </div>
            <Button type="submit" variant="primary">
              Conectar token
            </Button>
          </form>
        </Card>
      )}

      {/* Tabs */}
      {status?.connected ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center rounded-md border border-[#E5E7EB] bg-[#F7F7F7] p-0.5">
              <button
                type="button"
                onClick={() => setTab('repos')}
                className={`rounded px-3 py-1.5 text-xs font-medium ${
                  tab === 'repos' ? 'bg-white text-[#171717]' : 'text-[#737373]'
                }`}
              >
                Repositorios ({repos.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('prs')}
                className={`rounded px-3 py-1.5 text-xs font-medium ${
                  tab === 'prs' ? 'bg-white text-[#171717]' : 'text-[#737373]'
                }`}
              >
                Pull Requests ({openPrs.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('issues')}
                className={`rounded px-3 py-1.5 text-xs font-medium ${
                  tab === 'issues' ? 'bg-white text-[#171717]' : 'text-[#737373]'
                }`}
              >
                Issues ({openIssues.length})
              </button>
            </div>

            {tab === 'repos' ? (
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#737373]" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filtrar repositorios…"
                  className="pl-8"
                />
              </div>
            ) : null}
          </div>

          {tab === 'repos' ? (
            filteredRepos.length === 0 ? (
              <EmptyState
                icon={<Github className="h-5 w-5" />}
                title="No se encontraron repositorios"
                description="Prueba con otro filtro o actualiza la lista."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredRepos.map((repo) => (
                  <Card key={repo.id} className="flex flex-col justify-between p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[#171717]">
                            {repo.fullName}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-xs text-[#737373]">
                            {repo.description || 'Sin descripción.'}
                          </p>
                        </div>
                        <Badge tone="outline">
                          {repo.isPrivate ? (
                            <span className="inline-flex items-center gap-1">
                              <Lock className="h-2.5 w-2.5" /> Privado
                            </span>
                          ) : (
                            'Público'
                          )}
                        </Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[#737373]">
                        {repo.language ? <span>{repo.language}</span> : null}
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3 w-3" /> {repo.stargazersCount}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <GitBranch className="h-3 w-3" /> {repo.defaultBranch}
                        </span>
                        <span>Push {formatDateShort(repo.pushedAt)}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E5E7EB] pt-3">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void window.simbiosis.shell.openExternal(repo.htmlUrl)}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Abrir
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          void window.simbiosis.clipboard.writeText(`git clone ${repo.cloneUrl}`)
                          pushToast(`Comando copiado: git clone ${repo.name}`, 'success')
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copiar clone
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={cloningId === repo.id}
                        onClick={() => void handleCloneRepo(repo)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        {cloningId === repo.id ? 'Clonando…' : 'Clonar'}
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )
          ) : (
            <Card className="divide-y divide-[#E5E7EB]">
              {(tab === 'prs' ? openPrs : openIssues).length === 0 ? (
                <p className="p-8 text-center text-xs text-[#737373]">
                  No hay {tab === 'prs' ? 'Pull Requests' : 'Issues'} abiertos involucrados con tu cuenta.
                </p>
              ) : (
                (tab === 'prs' ? openPrs : openIssues).map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <GitPullRequest className="h-4 w-4 shrink-0 text-[#737373]" />
                        <p className="truncate text-sm font-medium text-[#171717]">
                          {item.title}
                        </p>
                        <span className="text-xs text-[#737373]">#{item.number}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#737373]">
                        {item.repoFullName} · por @{item.author} · {formatDateShort(item.updatedAt)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void window.simbiosis.shell.openExternal(item.htmlUrl)}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Ver
                    </Button>
                  </div>
                ))
              )}
            </Card>
          )}
        </>
      ) : null}
    </div>
  )
}
