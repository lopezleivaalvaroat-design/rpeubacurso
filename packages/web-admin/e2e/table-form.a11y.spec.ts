import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { login, RESTAURANT_ID } from './support'

const FORM_URL = `/restaurants/${RESTAURANT_ID}/tables/new`
const ETIQUETAS_WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

test.describe('formulario de mesas - accesibilidad', () => {
  test.beforeEach(async ({ page }) => {
    await login(page)
    await page.goto(FORM_URL)
  })

  test('cada campo tiene etiqueta y el formulario tiene nombre', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: 'Nueva mesa' })).toBeVisible()
    await expect(page.getByRole('form', { name: 'Nueva mesa' })).toBeVisible()
    for (const etiqueta of ['Número de mesa', 'Capacidad (personas)', 'Descripción (opcional)']) {
      await expect(page.getByLabel(etiqueta)).toBeVisible()
    }
    await expect(page.getByLabel('Número de mesa')).toHaveAttribute('aria-required', 'true')
    await expect(page.getByLabel('Capacidad (personas)')).toHaveAttribute('aria-required', 'true')
  })

  test('guardar con datos incorrectos muestra los errores y enfoca el primero', async ({ page }) => {
    await page.getByLabel('Capacidad (personas)').fill('0')
    await page.getByRole('button', { name: 'Guardar' }).click()
    const numero = page.getByLabel('Número de mesa')
    await expect(numero).toBeFocused()
    await expect(numero).toHaveAttribute('aria-invalid', 'true')
    await expect(numero).toHaveAccessibleDescription('Introduce un número de mesa entero mayor que 0.')
    await expect(page.getByLabel('Capacidad (personas)')).toHaveAccessibleDescription('Introduce una capacidad entera mayor que 0.')
    await expect(page).toHaveURL(/tables\/new$/)
  })

  test('crea la mesa y vuelve al listado', async ({ page }) => {
    let enviado: any = null
    await page.route(`**/api/v1/restaurants/${RESTAURANT_ID}/tables`, async route => {
      if (route.request().method() === 'POST') {
        enviado = route.request().postDataJSON()
        return route.fulfill({ status: 201, json: { id: 't9', ...enviado, status: 'libre', reservationCode: null, occupiedBy: null, restaurantId: RESTAURANT_ID, createdAt: '', updatedAt: '' } })
      }
      return route.fulfill({ json: [] })
    })
    await page.getByLabel('Número de mesa').fill('9')
    await page.getByLabel('Capacidad (personas)').fill('4')
    await page.getByLabel('Descripción (opcional)').fill('Terraza')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page).toHaveURL(new RegExp(`/restaurants/${RESTAURANT_ID}/tables$`))
    expect(enviado).toEqual({ number: 9, description: 'Terraza', capacity: 4 })
  })

  test('un número duplicado (409) se anuncia y recibe el foco', async ({ page }) => {
    await page.route(`**/api/v1/restaurants/${RESTAURANT_ID}/tables`, route =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 409, json: { error: 'DuplicatedTableNumberError', message: 'Ya existe una mesa con ese número en el restaurante' } })
        : route.continue()
    )
    await page.getByLabel('Número de mesa').fill('1')
    await page.getByLabel('Capacidad (personas)').fill('2')
    await page.getByRole('button', { name: 'Guardar' }).click()
    const alerta = page.getByRole('alert')
    await expect(alerta).toContainText('Ya existe una mesa con ese número')
    await expect(alerta).toBeFocused()
  })

  test('no tiene violaciones WCAG 2.2 AA (axe)', async ({ page }) => {
    await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' })
    // include('form'): el botón de cerrar sesión del shell sin nombre accesible es heredado (issue #18)
    const resultado = await new AxeBuilder({ page }).include('form').withTags(ETIQUETAS_WCAG).analyze()
    expect(resultado.violations).toEqual([])
  })
})
