# Desarrollo y distribución — SIMBIOSIS AI

## Requisitos

- Linux Mint 22.x (o Ubuntu 24.04+)
- Node.js 20+ y npm
- Herramientas nativas de compilación (`gcc`, `g++`, `make`, `python3`) para `better-sqlite3`

## Comandos

```bash
npm install          # Instala dependencias y recompila módulos nativos
npm run dev          # Ejecuta la aplicación en modo desarrollo
npm run typecheck    # Verifica tipos TypeScript (node + web)
npm test             # Ejecuta pruebas unitarias con Vitest
npm run build        # Compila main, preload y renderer
npm run pack:deb     # Genera paquete .deb en dist/
npm run pack:appimage # Genera AppImage en dist/
```

## Compatibilidad de proveedores web

Las plataformas web externas (ChatGPT, Claude, Google Gemini, DeepSeek) se cargan dentro de `WebContentsView` con sesiones persistentes aisladas. Si algún proveedor restringe la autenticación embebida o bloquea la vista en un entorno concreto, SIMBIOSIS AI ofrece abrirlo directamente en Chrome, Chromium, Firefox o el navegador predeterminado del sistema.
