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

    // Confirm theme attribute is active and body background is rendered
    const bgColor = await window.evaluate(() => getComputedStyle(document.body).backgroundColor)
    expect(bgColor).toMatch(/^rgb\(/)

    // Verify Embudo DeepSeek (Zeus Harness + OpenCode bridge)
    await window.getByRole('link', { name: 'Embudo DeepSeek' }).click()
    await expect(window.getByRole('heading', { name: 'Embudo DeepSeek', exact: true })).toBeVisible()
    await expect(window.getByText('Protocolo Zeus')).toBeVisible()
    await expect(window.getByRole('button', { name: /Ejecutar Arnés DeepSeek/i })).toBeVisible()
    await expect(window.getByRole('heading', { name: /OpenCode \(con tu API de DeepSeek\)/i })).toBeVisible()

    // Verify API Studio
    await window.getByRole('link', { name: 'API Studio' }).click()
    await expect(window.getByRole('heading', { name: 'API Studio', exact: true })).toBeVisible()
    await window.getByRole('button', { name: /Claves y Modelos/i }).click()
    await expect(window.getByRole('heading', { name: 'DeepSeek', exact: true })).toBeVisible()
    await expect(window.getByRole('heading', { name: 'OpenAI (ChatGPT)', exact: true })).toBeVisible()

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

    // Switch to Dark Mode and a Dopamine theme, verify data-theme updates
    await window.getByRole('button', { name: /Modo Oscuro/i }).click()
    await expect(window.locator('html')).toHaveAttribute('data-theme', 'dark')
    await window.getByRole('button', { name: /Menta Eléctrica/i }).click()
    await expect(window.locator('html')).toHaveAttribute('data-theme', 'dopamine-mint')
    await window.getByRole('button', { name: /Blanco Puro/i }).click()
    await expect(window.locator('html')).toHaveAttribute('data-theme', 'white')

    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
