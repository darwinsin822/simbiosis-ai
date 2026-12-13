# Seguridad — SIMBIOSIS AI

## Controles implementados

- `contextIsolation: true`, `nodeIntegration: false` y `sandbox: true` en la ventana principal y en cada `WebContentsView`.
- Content Security Policy (CSP) restrictiva en el renderer propio.
- Canales IPC explícitos definidos en `src/shared/constants/ipc.ts`.
- Validación de entrada en el proceso principal mediante esquemas **Zod**.
- Lista permitida de dominios HTTPS por proveedor de IA (`isHostAllowed`). Todo enlace externo fuera de la lista se abre en el navegador del sistema.
- Sin almacenamiento de contraseñas, tokens ni cookies en SQLite. Las sesiones viven exclusivamente en particiones persistentes aisladas de Electron.
- Comprobación de servidor local OpenCode restringida a loopback (`localhost`, `127.0.0.1`, `::1`).
- Sin modificación automática de instalaciones ni configuraciones de OpenCode, Antigravity o del sistema Linux.
- Importación documental en modo solo lectura con límite de tamaño (15 MB) y lectura de vista previa acotada a 200.000 caracteres.
