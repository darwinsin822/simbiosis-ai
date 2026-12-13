# Arquitectura — SIMBIOSIS AI

SIMBIOSIS AI es una aplicación de escritorio independiente para **Linux Mint Cinnamon** construida con:

- **Proceso principal (`src/main/`)**: Electron, SQLite (`better-sqlite3`), gestor de vistas web (`WebContentsView`), detección de integraciones locales e IPC validado con Zod.
- **Preload (`src/preload/`)**: Puente seguro mediante `contextBridge` que expone exclusivamente los canales autorizados bajo `window.simbiosis`.
- **Interfaz (`src/renderer/`)**: React 18, TypeScript, Tailwind CSS (identidad visual blanca fija), Zustand, React Router e iconografía monocromática Lucide.
- **Contrato compartido (`src/shared/`)**: Tipos, constantes de proveedores, canales IPC y esquemas de validación Zod.

## Separación de procesos

1. **Interfaz principal (Renderer)**: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. Sin acceso directo al sistema de archivos ni a Node.js.
2. **Proceso privilegiado (Main)**: Ejecuta operaciones SQLite, lectura segura de archivos seleccionados por el usuario y lanzamiento controlado de herramientas locales.
3. **Vistas web externas (`WebContentsView`)**: Cada proveedor de IA utiliza su propia partición persistente (`persist:chatgpt`, `persist:claude`, `persist:gemini`, `persist:deepseek`), `sandbox: true`, `nodeIntegration: false`, y lista de hosts permitidos.
