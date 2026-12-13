import React, { useEffect } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from './layouts/AppShell'
import { DashboardPage } from './pages/DashboardPage'
import { GitHubPage } from './pages/GitHubPage'
import { IntegrationsPage } from './pages/IntegrationsPage'
import { SettingsPage } from './pages/SettingsPage'
import { WorkspacePage } from './pages/WorkspacePage'
import { useAppStore } from './stores/useAppStore'

export function App(): React.ReactElement {
  const init = useAppStore((s) => s.init)
  const theme = useAppStore((s) => s.settings.theme)
  const updateBrowserStatus = useAppStore((s) => s.updateBrowserStatus)

  useEffect(() => {
    void init()
    const unsubscribe = window.simbiosis.browser.onStatusChange((status) => {
      updateBrowserStatus(status)
    })
    return () => {
      unsubscribe()
    }
  }, [init, updateBrowserStatus])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme || 'white')
  }, [theme])

  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/workspace" element={<WorkspacePage />} />
          <Route path="/github" element={<GitHubPage />} />
          <Route path="/integrations" element={<IntegrationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
