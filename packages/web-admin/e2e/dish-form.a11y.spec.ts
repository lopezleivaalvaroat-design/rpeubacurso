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
})
