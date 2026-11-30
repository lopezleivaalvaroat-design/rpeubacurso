import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { deleteDishes, expectVisibleFocus, focusedName, FORM_URL, LIST_URL, login, RESTAURANT_ID } from './support'

/** Las animaciones (fade-in) falsean el contraste calculado por axe: se desactivan para el escaneo. */
async function sinAnimaciones(page: Page): Promise<void> {
  await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' })
}

const ETIQUETAS_WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

test.describe('formulario de platos - accesibilidad', () => {
  let token = ''

  test.beforeEach(async ({ page }) => {
    token = await login(page)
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

  test('crear un plato completo solo con el teclado', async ({ page }) => {
    const nombre = `Plato a11y ${Date.now()}`
    try {
      await page.getByLabel('Nombre del plato').focus()
      await page.keyboard.type(nombre)
      await page.keyboard.press('Tab')
      await page.keyboard.press('Control+A')
      await page.keyboard.type('6.5')
      await page.keyboard.press('Tab')
      await page.keyboard.type('Po') // Postre
      await page.getByRole('button', { name: 'Guardar' }).focus()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/dishes$/)
      await expect(page.getByText(nombre)).toBeVisible()
    } finally {
      await deleteDishes(page, token, nombre)
    }
  })

  test('editar un plato existente solo con el teclado', async ({ page }) => {
    const nombre = `Plato editable ${Date.now()}`
    const headers = { Authorization: `Bearer ${token}` }
    const creado = await (await page.request.post(`/api/v1/restaurants/${RESTAURANT_ID}/dishes`, {
      headers,
      data: { name: nombre, description: null, price: 5, category: 'principal', available: true, ingredients: [] }
    })).json()
    try {
      await page.goto(`${LIST_URL}/${creado.id}/edit`)
      await expect(page.getByRole('heading', { level: 1, name: 'Editar plato' })).toBeVisible()
      await expect(page.getByLabel('Nombre del plato')).toHaveValue(nombre)
      await page.getByLabel('Precio (€)').focus()
      await page.keyboard.press('Control+A')
      await page.keyboard.type('7.25')
      await page.getByRole('button', { name: 'Guardar' }).focus()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/dishes$/)
      await expect(page.getByText('7.25 €')).toBeVisible()
    } finally {
      await deleteDishes(page, token, nombre)
    }
  })

  test('axe no encuentra violaciones WCAG 2.2 AA en el formulario', async ({ page }) => {
    await sinAnimaciones(page)
    const limpio = await new AxeBuilder({ page }).include('form').withTags(ETIQUETAS_WCAG).analyze()
    expect(limpio.violations).toEqual([])
    // Garantiza que axe analizó de verdad los campos y el contraste (no un escaneo vacío)
    const reglas = limpio.passes.map(regla => regla.id)
    expect(reglas).toEqual(expect.arrayContaining(['label', 'color-contrast']))
  })

  test('axe no encuentra violaciones con los errores de validación visibles', async ({ page }) => {
    await sinAnimaciones(page)
    await page.getByRole('button', { name: 'Guardar' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Nombre del plato')).toHaveAttribute('aria-invalid', 'true')
    const conErrores = await new AxeBuilder({ page }).include('form').withTags(ETIQUETAS_WCAG).analyze()
    expect(conErrores.violations).toEqual([])
  })
})
