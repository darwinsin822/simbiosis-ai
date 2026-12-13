import React, { useEffect } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from './layouts/AppShell'
import { ContextLibraryPage } from './pages/ContextLibraryPage'
import { DashboardPage } from './pages/DashboardPage'
import { IntegrationsPage } from './pages/IntegrationsPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { PromptStudioPage } from './pages/PromptStudioPage'
import { SettingsPage } from './pages/SettingsPage'
import { TasksPage } from './pages/TasksPage'
import { WorkspacePage } from './pages/WorkspacePage'
import { useAppStore } from './stores/useAppStore'

export function App(): React.ReactElement {
  const init = useAppStore((s) => s.init)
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

  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/workspace" element={<WorkspacePage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/context" element={<ContextLibraryPage />} />
          <Route path="/prompts" element={<PromptStudioPage />} />
          <Route path="/integrations" element={<IntegrationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
