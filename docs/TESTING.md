# Pruebas — SIMBIOSIS AI

## Pruebas unitarias (`Vitest`)

- `tests/unit/security-and-schemas.test.ts`: Validación de los 4 proveedores, aislamiento de particiones, allowlist HTTPS, restricción loopback y esquemas Zod.
- `tests/unit/repository.test.ts`: Migraciones SQLite, siembra inicial y ciclo CRUD completo en base de datos en memoria.
- `tests/unit/document-service.test.ts`: Clasificación de formatos documentales y detección de texto legible.

## Pruebas E2E (`Playwright`)

Pendiente de ejecutar tras generar el build de producción en entorno gráfico con `DISPLAY=:0`.

## Limitaciones de prueba

- El inicio de sesión real en ChatGPT, Claude, Google Gemini y DeepSeek requiere credenciales del usuario y no se automatiza por política de seguridad.
