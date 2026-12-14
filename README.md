<div align="center">
  <img src="resources/icons/icon.svg" alt="SIMBIOSIS AI Logo" width="112" />
  <h1>SIMBIOSIS AI</h1>
  <p><strong>Plataforma de escritorio multi-IA minimalista para Linux Mint Cinnamon</strong></p>
  <p>Centraliza ChatGPT, Claude, Google Gemini, DeepSeek y 7 modelos web opcionales junto con GitHub, OpenCode y herramientas locales en una interfaz limpia, segura y personalizable.</p>
  <p>
    <a href="https://github.com/darwinsin822/simbiosis-ai/releases/latest/download/simbiosis-ai_1.0.0_amd64.deb">
      <img src="https://img.shields.io/badge/Descargar_.deb_(Linux_x64)-v1.0.0-171717?style=for-the-badge&logo=linux&logoColor=white" alt="Descargar SIMBIOSIS AI .deb para Linux" />
    </a>
    &nbsp;
    <a href="https://github.com/darwinsin822/simbiosis-ai/releases/latest">
      <img src="https://img.shields.io/badge/Ver_Release-GitHub-2563EB?style=for-the-badge&logo=github&logoColor=white" alt="Ver Release en GitHub" />
    </a>
  </p>
  <p>
    <strong>Descarga directa (Linux Mint / Ubuntu x64):</strong>
    <a href="https://github.com/darwinsin822/simbiosis-ai/releases/latest/download/simbiosis-ai_1.0.0_amd64.deb">simbiosis-ai_1.0.0_amd64.deb</a>
  </p>
</div>

---

## Instalación rápida (.deb)

```bash
wget https://github.com/darwinsin822/simbiosis-ai/releases/latest/download/simbiosis-ai_1.0.0_amd64.deb
sudo dpkg -i simbiosis-ai_1.0.0_amd64.deb
```

---

## Capturas de pantalla

### Dashboard principal y AI Workspace (Quad + Broadcast automático)
| Dashboard | AI Workspace (Quad + Broadcast) |
| :---: | :---: |
| ![Dashboard](docs/screenshots/dashboard-white.png) | ![AI Workspace Quad](docs/screenshots/workspace-quad.png) |

### Juez de Respuestas (`Ctrl+J`) y catálogo de modelos
| Juez de Respuestas (Mejor respuesta) | Modelos web (Qwen, Kimi, Perplexity, Grok…) |
| :---: | :---: |
| ![Juez de Respuestas](docs/screenshots/workspace-judge.png) | ![Catálogo de modelos](docs/screenshots/models-catalog.png) |

### Integraciones locales y temas visuales
| Integraciones (OpenCode, Antigravity, Git, MCP) | Temas (Clásicos + Dopamínicos) |
| :---: | :---: |
| ![Integraciones](docs/screenshots/integrations.png) | ![Temas visuales](docs/screenshots/themes-showcase.png) |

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

## Desarrollo desde código fuente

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
npm run pack:deb    # Generar paquete .deb en dist/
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
