import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
import { expect, test, _electron as electron } from '@playwright/test'

test('minimalist SIMBIOSIS AI navigation, themes, and GitHub integration', async () => {
  const tempUserData = mkdtempSync(join(tmpdir(), 'simbiosis-e2e-'))
  const app = await electron.launch({
    args: [resolve(__dirname, '../../out/main/index.js'), `--user-data-dir=${tempUserData}`],
    env: {
      ...process.env,
      DISPLAY: process.env.DISPLAY || ':0'
    }
  })

  try {
    const window = await app.firstWindow()
    const errors: string[] = []
    window.on('pageerror', (err) => errors.push(err.message))

    await window.waitForLoadState('domcontentloaded')
    await expect(window.getByText('Bienvenido a SIMBIOSIS AI')).toBeVisible()
    await expect(window.getByRole('heading', { name: 'Uso y consumo de IAs' })).toBeVisible()
    await expect(window.getByRole('img', { name: 'Gráfico de pastel de uso de IAs' })).toBeVisible()

    // Confirm removed modules are no longer in navigation
    await expect(window.getByRole('link', { name: 'Embudo DeepSeek' })).toHaveCount(0)
    await expect(window.getByRole('link', { name: 'API Studio' })).toHaveCount(0)
    await expect(window.getByRole('link', { name: 'Proyectos' })).toHaveCount(0)
    await expect(window.getByRole('link', { name: 'Tareas' })).toHaveCount(0)
    await expect(window.getByRole('link', { name: 'Biblioteca' })).toHaveCount(0)
    await expect(window.getByRole('link', { name: 'Prompt Studio' })).toHaveCount(0)

    // Verify GitHub integration page
    await window.getByRole('link', { name: 'GitHub' }).click()
    await expect(window.getByRole('heading', { name: 'GitHub', exact: true })).toBeVisible()

    // Verify Integraciones page
    await window.getByRole('link', { name: 'Integraciones' }).click()
    await expect(window.getByRole('heading', { name: 'Integraciones', exact: true })).toBeVisible()

    // Verify AI Workspace ChatHub features (Triple, Auto-Broadcast & Judge)
    await window.getByRole('link', { name: 'AI Workspace' }).click()
    await expect(window.getByRole('button', { name: 'Triple', exact: true })).toBeVisible()
    await expect(window.getByRole('button', { name: 'Broadcast' })).toBeVisible()
    await expect(window.getByRole('button', { name: 'Juez' })).toBeVisible()
    await expect(window.getByRole('button', { name: 'Enviar a todas' })).toBeVisible()

    // Verify Settings, themes, and expanded models (Qwen, Kimi)
    await window.getByRole('link', { name: 'Configuración' }).click()
    await expect(window.getByRole('heading', { name: 'Configuración', exact: true })).toBeVisible()
    await expect(window.getByText('Temas y apariencia')).toBeVisible()
    await expect(window.getByText('Qwen', { exact: true })).toBeVisible()
    await expect(window.getByText('Kimi', { exact: true })).toBeVisible()

    await window.getByRole('button', { name: /Modo Oscuro/i }).click()
    await expect(window.locator('html')).toHaveAttribute('data-theme', 'dark')
    await window.getByRole('button', { name: /Menta Eléctrica/i }).click()
    await expect(window.locator('html')).toHaveAttribute('data-theme', 'dopamine-mint')
    await window.getByRole('button', { name: /Blanco Puro/i }).click()
    await expect(window.locator('html')).toHaveAttribute('data-theme', 'white')

    expect(errors).toEqual([])
  } finally {
    await app.close()
    rmSync(tempUserData, { recursive: true, force: true })
  }
})
