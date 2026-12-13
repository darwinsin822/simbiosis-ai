import { expect, test, _electron as electron } from '@playwright/test'
import { resolve } from 'path'

test('launches SIMBIOSIS AI with pure white identity and working navigation', async () => {
  const app = await electron.launch({
    args: [resolve(__dirname, '../../out/main/index.js')],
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

    // Confirm pure white background identity
    const bgColor = await window.evaluate(() => getComputedStyle(document.body).backgroundColor)
    expect(bgColor).toBe('rgb(255, 255, 255)')

    // Navigate through core sections
    await window.getByRole('link', { name: 'Proyectos' }).click()
    await expect(window.getByRole('heading', { name: 'Proyectos', exact: true })).toBeVisible()

    await window.getByRole('link', { name: 'Tareas' }).click()
    await expect(window.getByRole('heading', { name: 'Tareas', exact: true })).toBeVisible()

    await window.getByRole('link', { name: 'Biblioteca' }).click()
    await expect(window.getByRole('heading', { name: 'Biblioteca documental', exact: true })).toBeVisible()

    await window.getByRole('link', { name: 'Prompt Studio' }).click()
    await expect(window.getByRole('heading', { name: 'Prompt Studio', exact: true })).toBeVisible()

    await window.getByRole('link', { name: 'Integraciones' }).click()
    await expect(window.getByRole('heading', { name: 'Integraciones', exact: true })).toBeVisible()
    // Verify real Linux detection shows OpenCode and Git
    await expect(window.getByText('OpenCode', { exact: true }).first()).toBeVisible()
    await expect(window.getByText('Git', { exact: true }).first()).toBeVisible()

    await window.getByRole('link', { name: 'Configuración' }).click()
    await expect(window.getByRole('heading', { name: 'Configuración', exact: true })).toBeVisible()

    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
