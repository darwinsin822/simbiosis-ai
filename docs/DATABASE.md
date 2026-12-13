# Base de datos — SIMBIOSIS AI

Motor: **SQLite** mediante `better-sqlite3`, modo `WAL`, `foreign_keys = ON`.

Ubicación en producción: `app.getPath('userData')/simbiosis-ai.db`.

## Tablas

- `projects`: Proyectos, objetivos, estado y directorio local opcional.
- `ai_providers`: Registro oficial de ChatGPT, Claude, Google Gemini y DeepSeek.
- `browser_sessions`: Metadatos mínimos de estado por partición (sin cookies ni credenciales).
- `tasks`: Tareas vinculables a proyectos y asignadas manualmente a una plataforma de IA.
- `documents`: Índice de archivos referenciados (sin modificar los originales).
- `notes`: Notas vinculadas a proyectos.
- `decisions`: Registro histórico de decisiones técnicas y estratégicas.
- `prompt_templates`: Plantillas de Prompt Studio y resultados guardados manualmente.
- `activity_logs`: Bitácora local de actividad.
- `app_settings`: Preferencias persistentes de la aplicación.
- `schema_migrations`: Control de versiones de migración.

## Respaldos

Desde **Configuración → Crear respaldo** se genera una copia consistente en `userData/backups/` usando la API nativa `backup()` de SQLite.
