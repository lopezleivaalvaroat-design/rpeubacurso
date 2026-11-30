import { expect, test } from '@playwright/test'
import { FORM_URL, login } from './support'

test.describe('formulario de platos - accesibilidad', () => {
  test.beforeEach(async ({ page }) => {
    await login(page)
    await page.goto(FORM_URL)
  })

  test('el formulario de nuevo plato carga', async ({ page }) => {
    await expect(page.getByText('Nuevo plato')).toBeVisible()
  })

  test('los controles de acción son nativos y accesibles por teclado', async ({ page }) => {
    await expect(page.locator('form')).toHaveCount(1)
    await expect(page.locator('form button[type="submit"]')).toHaveText('Guardar')
    await expect(page.getByRole('button', { name: 'Guardar' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Cancelar' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Añadir ingrediente' })).toBeVisible()
  })
})
