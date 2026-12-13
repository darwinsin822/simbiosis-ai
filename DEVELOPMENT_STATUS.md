# DEVELOPMENT STATUS — SIMBIOSIS AI

## Fase actual
Fases 1–8 completadas para la entrega v1.0.0 (paquete `.deb` generado y verificado en pruebas unitarias y E2E de interfaz propia).

## Funcionalidades implementadas y verificadas
- Estructura modular `src/main`, `src/preload`, `src/renderer`, `src/shared`, `database`, `tests`, `docs`.
- Identidad visual blanca estricta (`#FFFFFF`, `#F7F7F7`, `#E5E7EB`, `#D4D4D4`, `#171717`, `#737373`) sin modo oscuro (verificada en E2E: `rgb(255, 255, 255)`).
- Base de datos SQLite (`better-sqlite3`) con migraciones, claves foráneas, índices, respaldo nativo (`backup()`), recompilada para Electron 35.7.5 (ABI 133).
- Registro oficial de ChatGPT, Claude, Google Gemini y DeepSeek con particiones persistentes aisladas (`persist:chatgpt`, `persist:claude`, `persist:gemini`, `persist:deepseek`).
- `BrowserManager` con Electron `WebContentsView`, carga diferida, allowlist HTTPS por proveedor y respaldo en navegador externo.
- AI Workspace con modos Single, Dual (horizontal/vertical), Quad y Focus.
- Dashboard alimentado por datos reales de SQLite y estados vacíos claros.
- Project Manager (CRUD, duplicar, archivar, filtros, vista tarjetas/lista, notas, decisiones, tareas y documentos).
- Task Manager completo con estados, prioridades y asignación manual de IA.
- Context Library (importación solo lectura, límite 15 MB, vista previa y copia de texto).
- Prompt Studio (plantillas + Compositor de contexto manual).
- Integration Manager (detección real en Linux Mint de OpenCode, Antigravity, Git, Terminal y ruta MCP sin modificar configuraciones externas).
- IPC seguro validado con Zod y `contextBridge` minimalista (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).
- Icono SVG/PNG generado y paquete `dist/simbiosis-ai_1.0.0_amd64.deb` construido con `electron-builder`.

## Pendiente de verificación manual del usuario
- Inicio de sesión real con credenciales propias en ChatGPT, Claude, Google Gemini y DeepSeek dentro de `WebContentsView` (no se automatiza por política de seguridad). Si alguno restringe la vista embebida, usar el botón de navegador externo.
- Instalación del paquete `.deb` (`sudo dpkg -i dist/simbiosis-ai_1.0.0_amd64.deb`) — no ejecutado automáticamente por requerir privilegios.
- Generación opcional de `AppImage` (`npm run pack:appimage`).

## Errores detectados y corregidos
1. `src/main/database/repository.ts:697`: Ajuste de cast `as unknown as Record<string, unknown>` para cumplir `strict: true` en TypeScript.
2. `src/renderer/index.html:14`: Ruta del script cambiada a `./main.tsx` para resolución correcta con `electron-vite`.
3. `package.json`: Script `test` configurado con `ELECTRON_RUN_AS_NODE=1` para ejecutar Vitest contra el ABI de Electron 35.7.5.
4. `package.json`: Campo `homepage` añadido para el empaquetado `.deb` en `electron-builder`.
5. `tests/e2e/smoke.spec.ts`: Selectores ajustados con `exact: true` por strict mode de Playwright.

## Pruebas realizadas
- `npm run typecheck`: OK (node + web, 0 errores).
- `npm run build`: OK (`out/main`, `out/preload`, `out/renderer`).
- `npm test`: OK (3 archivos, 9 pruebas unitarias/integración pasadas en Electron 35).
- `npm run test:e2e`: OK (1 prueba E2E completa con Playwright en `DISPLAY=:0`, 0 errores de consola).
- `npm run pack:deb`: OK (`dist/simbiosis-ai_1.0.0_amd64.deb`).
