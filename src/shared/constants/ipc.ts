export const IPC_CHANNELS = {
  // App & Settings
  APP_GET_INFO: 'app:get-info',
  APP_BACKUP_DB: 'app:backup-db',
  SETTINGS_GET: 'settings:get',
  SETTINGS_UPDATE: 'settings:update',
  CLIPBOARD_WRITE: 'clipboard:write',
  DIALOG_SELECT_DIRECTORY: 'dialog:select-directory',
  DIALOG_SELECT_FILES: 'dialog:select-files',
  SHELL_OPEN_EXTERNAL: 'shell:open-external',
  SHELL_OPEN_PATH: 'shell:open-path',

  // Dashboard & Activity
  DASHBOARD_GET_SUMMARY: 'dashboard:get-summary',
  ACTIVITY_LIST: 'activity:list',

  // Projects
  PROJECTS_LIST: 'projects:list',
  PROJECTS_GET: 'projects:get',
  PROJECTS_CREATE: 'projects:create',
  PROJECTS_UPDATE: 'projects:update',
  PROJECTS_DELETE: 'projects:delete',
  PROJECTS_ARCHIVE: 'projects:archive',
  PROJECTS_DUPLICATE: 'projects:duplicate',

  // Notes & Decisions
  NOTES_LIST: 'notes:list',
  NOTES_CREATE: 'notes:create',
  NOTES_UPDATE: 'notes:update',
  NOTES_DELETE: 'notes:delete',
  DECISIONS_LIST: 'decisions:list',
  DECISIONS_CREATE: 'decisions:create',
  DECISIONS_DELETE: 'decisions:delete',

  // Tasks
  TASKS_LIST: 'tasks:list',
  TASKS_CREATE: 'tasks:create',
  TASKS_UPDATE: 'tasks:update',
  TASKS_DELETE: 'tasks:delete',

  // Documents (Context Library)
  DOCUMENTS_LIST: 'documents:list',
  DOCUMENTS_IMPORT: 'documents:import',
  DOCUMENTS_READ_CONTENT: 'documents:read-content',
  DOCUMENTS_UPDATE: 'documents:update',
  DOCUMENTS_DELETE: 'documents:delete',

  // Prompt Templates
  PROMPTS_LIST: 'prompts:list',
  PROMPTS_CREATE: 'prompts:create',
  PROMPTS_UPDATE: 'prompts:update',
  PROMPTS_DUPLICATE: 'prompts:duplicate',
  PROMPTS_DELETE: 'prompts:delete',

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
  BROWSER_GET_STATUSES: 'browser:get-statuses',
  BROWSER_STATUS_EVENT: 'browser:status-event',

  // Integrations
  INTEGRATIONS_DETECT_ALL: 'integrations:detect-all',
  INTEGRATIONS_CHECK_OPENCODE_SERVER: 'integrations:check-opencode-server',
  INTEGRATIONS_OPEN_OPENCODE: 'integrations:open-opencode',
  INTEGRATIONS_OPEN_ANTIGRAVITY: 'integrations:open-antigravity',
  INTEGRATIONS_OPEN_TERMINAL: 'integrations:open-terminal',
  INTEGRATIONS_GIT_STATUS: 'integrations:git-status'
} as const

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
