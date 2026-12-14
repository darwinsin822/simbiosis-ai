export const IPC_CHANNELS = {
  // App & Settings
  APP_GET_INFO: 'app:get-info',
  APP_BACKUP_DB: 'app:backup-db',
  SETTINGS_GET: 'settings:get',
  SETTINGS_UPDATE: 'settings:update',
  CLIPBOARD_WRITE: 'clipboard:write',
  DIALOG_SELECT_DIRECTORY: 'dialog:select-directory',
  SHELL_OPEN_EXTERNAL: 'shell:open-external',

  // Dashboard & Activity
  DASHBOARD_GET_SUMMARY: 'dashboard:get-summary',
  ACTIVITY_LIST: 'activity:list',

  // AI Providers
  PROVIDERS_LIST: 'providers:list',
  PROVIDERS_UPDATE: 'providers:update',

  // Browser Manager (WebContentsView)
  BROWSER_SYNC_LAYOUT: 'browser:sync-layout',
  BROWSER_HIDE_ALL: 'browser:hide-all',
  BROWSER_RELOAD: 'browser:reload',
  BROWSER_GO_BACK: 'browser:go-back',
  BROWSER_GO_FORWARD: 'browser:go-forward',
  BROWSER_CLOSE_VIEW: 'browser:close-view',
  BROWSER_OPEN_EXTERNAL: 'browser:open-external',
  BROWSER_CLEAR_SESSION: 'browser:clear-session',
  BROWSER_SET_ZOOM: 'browser:set-zoom',
  BROWSER_BROADCAST_PROMPT: 'browser:broadcast-prompt',
  BROWSER_CAPTURE_RESPONSES: 'browser:capture-responses',
  BROWSER_GET_STATUSES: 'browser:get-statuses',
  BROWSER_STATUS_EVENT: 'browser:status-event',

  // Local Integrations
  INTEGRATIONS_DETECT_ALL: 'integrations:detect-all',
  INTEGRATIONS_CHECK_OPENCODE_SERVER: 'integrations:check-opencode-server',
  INTEGRATIONS_OPEN_OPENCODE: 'integrations:open-opencode',
  INTEGRATIONS_OPEN_ANTIGRAVITY: 'integrations:open-antigravity',
  INTEGRATIONS_OPEN_TERMINAL: 'integrations:open-terminal',
  INTEGRATIONS_GIT_STATUS: 'integrations:git-status',

  // GitHub Integration
  GITHUB_GET_STATUS: 'github:get-status',
  GITHUB_SAVE_TOKEN: 'github:save-token',
  GITHUB_DELETE_TOKEN: 'github:delete-token',
  GITHUB_LIST_REPOS: 'github:list-repos',
  GITHUB_LIST_ISSUES_PRS: 'github:list-issues-prs',
  GITHUB_CLONE_REPO: 'github:clone-repo'
} as const

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
