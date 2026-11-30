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

  test('cada campo tiene su etiqueta y el formulario tiene nombre', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: 'Nuevo plato' })).toBeVisible()
    await expect(page.getByRole('form', { name: 'Nuevo plato' })).toBeVisible()
    for (const etiqueta of ['Nombre del plato', 'Precio (€)', 'Categoría', 'Disponible', 'Descripción (opcional)']) {
      await expect(page.getByLabel(etiqueta)).toBeVisible()
    }
    await expect(page.getByLabel('Nombre del plato')).toHaveAttribute('aria-required', 'true')
    await expect(page.getByLabel('Precio (€)')).toHaveAttribute('aria-required', 'true')
    await expect(page.getByRole('group', { name: 'Ingredientes del plato' })).toBeVisible()
  })
})
