import { expect, test } from '@playwright/test'
import { expectVisibleFocus, focusedName, FORM_URL, login } from './support'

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

  test('el orden de tabulación es lógico y cada parada muestra el foco', async ({ page }) => {
    await page.getByRole('link', { name: 'Volver al listado de platos' }).focus()
    const esperado = [
      'Nombre del plato', 'Precio (€)', 'Categoría', 'Disponible', 'Descripción (opcional)',
      'Ingrediente', 'Cantidad', 'Añadir ingrediente', 'Cancelar', 'Guardar'
    ]
    for (const nombre of esperado) {
      await page.keyboard.press('Tab')
      expect(await focusedName(page)).toBe(nombre)
      await expectVisibleFocus(page)
    }
  })

  test('guardar con datos incorrectos muestra los errores y enfoca el primero', async ({ page }) => {
    await page.getByLabel('Precio (€)').fill('-5')
    await page.getByRole('button', { name: 'Guardar' }).focus()
    await page.keyboard.press('Enter')

    const nombre = page.getByLabel('Nombre del plato')
    await expect(nombre).toBeFocused()
    await expect(nombre).toHaveAttribute('aria-invalid', 'true')
    await expect(nombre).toHaveAccessibleDescription('El nombre del plato es obligatorio.')
    await expect(page.getByLabel('Precio (€)')).toHaveAccessibleDescription('Introduce un precio válido (0 o superior).')
    await expect(page).toHaveURL(/dishes\/new$/)
  })

  test('un error de la API se anuncia y recibe el foco', async ({ page }) => {
    await page.route('**/api/v1/restaurants/*/dishes', route =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 500, json: { message: 'Fallo simulado' } })
        : route.continue()
    )
    await page.getByLabel('Nombre del plato').fill('Plato con fallo')
    await page.getByRole('button', { name: 'Guardar' }).focus()
    await page.keyboard.press('Enter')

    const alerta = page.getByRole('alert')
    await expect(alerta).toHaveText('Fallo simulado')
    await expect(alerta).toBeFocused()
  })

  test('añadir y quitar un ingrediente con el teclado', async ({ page }) => {
    await page.getByLabel('Ingrediente', { exact: true }).focus()
    await page.keyboard.type('T') // selecciona "Tomate (kg)"
    await page.getByLabel('Cantidad').fill('2')
    await page.getByRole('button', { name: 'Añadir ingrediente' }).focus()
    await page.keyboard.press('Enter')

    await expect(page.getByRole('status')).toHaveText('Tomate (kg) añadido.')
    const quitar = page.getByRole('button', { name: 'Quitar Tomate (kg)' })
    const caja = await quitar.boundingBox()
    expect(caja!.width).toBeGreaterThanOrEqual(24)
    expect(caja!.height).toBeGreaterThanOrEqual(24)

    await quitar.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('status')).toHaveText('Tomate (kg) quitado.')
    await expect(page.getByLabel('Ingrediente', { exact: true })).toBeFocused()
  })
})
