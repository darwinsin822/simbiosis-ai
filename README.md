<div align="center">
  <img src="resources/icons/icon.svg" alt="SIMBIOSIS AI Logo" width="112" />
  <h1>SIMBIOSIS AI</h1>
  <p><strong>Plataforma de escritorio multi-IA minimalista para Linux Mint Cinnamon</strong></p>
  <p>Centraliza ChatGPT, Claude, Google Gemini, DeepSeek y 7 modelos web opcionales junto con GitHub, OpenCode y herramientas locales en una interfaz limpia, segura y personalizable.</p>
</div>

---

## Capturas de pantalla

### Dashboard — Blanco Puro y Modo Oscuro
| Blanco Puro | Modo Oscuro |
| :---: | :---: |
| ![Dashboard Blanco Puro](docs/screenshots/dashboard-white.png) | ![Dashboard Modo Oscuro](docs/screenshots/dashboard-dark.png) |

### Temas dopamínicos y configuración de modelos
| Configuración (Blanco Puro) | Sunset Pop (Dopamínico) |
| :---: | :---: |
| ![Configuración Blanco Puro](docs/screenshots/settings-white.png) | ![Configuración Sunset Pop](docs/screenshots/settings-dopamine-sunset.png) |

### Integraciones y AI Workspace
| Integraciones (Menta Eléctrica) | AI Workspace (Quad + Broadcast + Juez) |
| :---: | :---: |
| ![Integraciones Menta Eléctrica](docs/screenshots/integrations-mint.png) | ![AI Workspace Quad](docs/screenshots/workspace-quad.png) |

---

## Características principales

- **AI Workspace (`WebContentsView` aislado)**:
  - **4 modelos principales activos por defecto**: **ChatGPT**, **Claude**, **Google Gemini** y **DeepSeek**.
  - **7 modelos web opcionales** activables desde Configuración: **Qwen**, **Kimi**, **Perplexity**, **Grok**, **Mistral Le Chat**, **Microsoft Copilot** y **HuggingChat**.
  - **5 distribuciones**: `Single` (`Ctrl+1`), `Dual` horizontal/vertical (`Ctrl+2`), `Triple` (`Ctrl+3`), `Quad` 2×2 (`Ctrl+4`) y `Focus` (con panel lateral de repositorios de GitHub).
  - **Funciones estilo ChatHub**:
    - **Broadcast automático** (`Ctrl+B`): envía un único prompt a todas las vistas activas con un solo clic (`Ctrl+Enter`).
    - **Juez de Respuestas (`Ctrl+J`)**: captura de forma segura las respuestas visibles y pide a una sola IA Juez (mostrando solo el veredicto consolidado) o a todas en consenso que elijan la mejor respuesta.
    - **Intercambio rápido de paneles (Swap)** y **zoom independiente por vista** (`50%–150%`).
- **6 temas visuales persistentes en SQLite**:
  - Clásicos: **Blanco Puro** y **Modo Oscuro**.
  - Dopamínicos: **Sunset Pop**, **Menta Eléctrica**, **Berry Neo** y **Citrus Turbo**.
- **Integración con GitHub**:
  - Conexión automática mediante `gh` CLI autenticado o Personal Access Token cifrado con el keyring del sistema (`safeStorage`).
  - Consulta de perfil, repositorios (buscar, abrir, copiar `git clone`, clonar en carpeta elegida), Pull Requests e Issues abiertos.
- **Integraciones locales**: detección sin modificaciones externas de **OpenCode**, **Antigravity**, **Git**, **Terminal de Linux** y ruta **MCP**.

---

## Seguridad

SIMBIOSIS AI aplica endurecimiento estricto para evitar filtración de credenciales:
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` y CSP reforzada (`object-src 'none'; base-uri 'self'; form-action 'self'`).
- Validación de emisor y origen (`event.senderFrame.url`) en todos los canales IPC + validación **Zod**.
- Particiones persistentes aisladas (`persist:<proveedor>`) sin copiar cookies ni almacenar contraseñas; **popups OAuth** protegidos con las mismas reglas de navegación/redirección; `clipboard-read` silencioso denegado.
- Cifrado ***fail-closed*** (`safeStorage`) para tokens de GitHub (rechaza Base64 en texto plano y el backend inseguro `basic_text` en Linux).
- SQLite con permisos `0o600` (`0o700` en directorios), `PRAGMA secure_delete = ON` y **respaldos sin la tabla `secure_secrets`**.
- Validación estricta de rutas de binarios (`opencode`, `agy`, `antigravity`), URLs `https://github.com/<owner>/<repo>[.git]` con `--` en `git clone` y `redirect: 'error'`/`'manual'` en `fetch`.

---

## Stack tecnológico

- **Electron** + **electron-vite** + **electron-builder** (`.deb` y `AppImage`)
- **React 18** + **TypeScript** + **Tailwind CSS** + **Lucide Icons**
- **Zustand** + **React Router** + **Zod**
- **SQLite** (`better-sqlite3`, modo WAL)
- **Vitest** (pruebas unitarias bajo ABI de Electron) + **Playwright** (E2E)

---

## Instalación y desarrollo en Linux Mint

```bash
git clone https://github.com/darwinsin822/simbiosis-ai.git
cd simbiosis-ai
npm install
npm run dev
```

### Pruebas y compilación

```bash
npm run typecheck   # Verificación de tipos TypeScript (node + web)
npm test            # Pruebas unitarias en Vitest (ABI Electron)
npm run build       # Compilación de main, preload y renderer
npm run test:e2e    # Pruebas E2E aisladas con Playwright
```

### Generar e instalar paquete `.deb`

```bash
npm run pack:deb
sudo dpkg -i dist/simbiosis-ai_1.0.0_amd64.deb
```

---

## Documentación técnica

- [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [SECURITY.md](docs/SECURITY.md)
- [DATABASE.md](docs/DATABASE.md)
- [DEVELOPMENT.md](docs/DEVELOPMENT.md)
- [TESTING.md](docs/TESTING.md)
- [ROADMAP.md](docs/ROADMAP.md)

## Licencia

MIT
