import { create } from 'zustand'
import { AI_PROVIDERS, APP_DEFAULT_SETTINGS } from '@shared/constants/providers'
import type {
  AIProviderId,
  AIProviderRecord,
  AppSettings,
  BrowserViewStatus,
  DashboardSummary,
  DualOrientation,
  WorkspaceLayoutMode
} from '@shared/types'

interface ToastMessage {
  id: number
  text: string
  tone: 'neutral' | 'success' | 'error'
}

interface AppState {
  settings: AppSettings
  providers: AIProviderRecord[]
  browserStatuses: Record<AIProviderId, BrowserViewStatus>
  dashboard: DashboardSummary | null
  workspaceMode: WorkspaceLayoutMode
  dualOrientation: DualOrientation
  workspaceSlots: AIProviderId[]
  toasts: ToastMessage[]
  initialized: boolean

  init: () => Promise<void>
  refreshDashboard: () => Promise<void>
  refreshProviders: () => Promise<void>
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>
  setWorkspaceMode: (mode: WorkspaceLayoutMode) => void
  setDualOrientation: (orientation: DualOrientation) => void
  setSlotProvider: (index: number, providerId: AIProviderId) => void
  updateBrowserStatus: (status: BrowserViewStatus) => void
  pushToast: (text: string, tone?: ToastMessage['tone']) => void
  dismissToast: (id: number) => void
}

const initialBrowserStatuses: Record<AIProviderId, BrowserViewStatus> = Object.fromEntries(
  AI_PROVIDERS.map((p) => [
    p.id,
    {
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
      compatibilityState: 'idle' as const
    }
  ])
) as Record<AIProviderId, BrowserViewStatus>

let toastSeq = 1

export const useAppStore = create<AppState>((set, get) => ({
  settings: { ...APP_DEFAULT_SETTINGS },
  providers: [],
  browserStatuses: { ...initialBrowserStatuses },
  dashboard: null,
  workspaceMode: 'single',
  dualOrientation: 'horizontal',
  workspaceSlots: ['chatgpt', 'claude', 'gemini', 'deepseek'],
  toasts: [],
  initialized: false,

  init: async () => {
    if (get().initialized) return
    const [settingsRes, providersRes, dashboardRes, statusesRes] = await Promise.all([
      window.simbiosis.settings.get(),
      window.simbiosis.providers.list(),
      window.simbiosis.dashboard.getSummary(),
      window.simbiosis.browser.getStatuses()
    ])

    const nextSettings = settingsRes.ok && settingsRes.data ? settingsRes.data : get().settings
    const nextStatuses = { ...get().browserStatuses }
    if (statusesRes.ok && statusesRes.data) {
      for (const s of statusesRes.data) {
        nextStatuses[s.providerId] = s
      }
    }

    set({
      settings: nextSettings,
      workspaceMode: nextSettings.defaultWorkspaceMode,
      dualOrientation: nextSettings.defaultDualOrientation,
      providers: providersRes.ok && providersRes.data ? providersRes.data : [],
      dashboard: dashboardRes.ok && dashboardRes.data ? dashboardRes.data : null,
      browserStatuses: nextStatuses,
      initialized: true
    })
  },

  refreshDashboard: async () => {
    const res = await window.simbiosis.dashboard.getSummary()
    if (res.ok && res.data) {
      set({ dashboard: res.data, providers: res.data.providers })
    }
  },

  refreshProviders: async () => {
    const res = await window.simbiosis.providers.list()
    if (res.ok && res.data) {
      set({ providers: res.data })
    }
  },

  updateSettings: async (patch) => {
    const res = await window.simbiosis.settings.update(patch)
    if (res.ok && res.data) {
      set({ settings: res.data })
    } else if (!res.ok) {
      get().pushToast(res.error ?? 'No se pudieron guardar los ajustes.', 'error')
    }
  },

  setWorkspaceMode: (mode) => {
    set({ workspaceMode: mode })
  },

  setDualOrientation: (orientation) => {
    set({ dualOrientation: orientation })
  },

  setSlotProvider: (index, providerId) => {
    set((state) => {
      const next = [...state.workspaceSlots]
      next[index] = providerId
      return { workspaceSlots: next }
    })
  },

  updateBrowserStatus: (status) => {
    set((state) => ({
      browserStatuses: {
        ...state.browserStatuses,
        [status.providerId]: status
      }
    }))
  },

  pushToast: (text, tone = 'neutral') => {
    const id = toastSeq++
    set((state) => ({ toasts: [...state.toasts, { id, text, tone }] }))
    setTimeout(() => {
      get().dismissToast(id)
    }, 3600)
  },

  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
  }
}))
