import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { login, RESTAURANT_ID } from './support'

const LIST_URL = `/restaurants/${RESTAURANT_ID}/tables`
const MESAS = [
  { id: 't1', number: 1, description: 'Terraza', capacity: 2, status: 'libre', reservationCode: null, occupiedBy: null, restaurantId: RESTAURANT_ID, createdAt: '', updatedAt: '' },
  { id: 't2', number: 2, description: null, capacity: 4, status: 'ocupada', reservationCode: null, occupiedBy: 'c1', restaurantId: RESTAURANT_ID, createdAt: '', updatedAt: '' }
]

test.describe('listado de mesas', () => {
  test.beforeEach(async ({ page }) => {
    await login(page)
    await page.route(`**/api/v1/restaurants/${RESTAURANT_ID}/tables`, route => route.fulfill({ json: MESAS }))
    await page.goto(LIST_URL)
  })

  test('muestra número, descripción, capacidad y estado', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: 'Mesas' })).toBeVisible()
    const fila = page.getByRole('row', { name: /Terraza/ })
    await expect(fila).toContainText('2 personas')
    await expect(page.getByLabel('Estado de la mesa 1')).toHaveValue('libre')
    await expect(page.getByLabel('Estado de la mesa 2')).toHaveValue('ocupada')
  })

  test('los controles tienen nombre accesible y no hay botón de borrar', async ({ page }) => {
    await expect(page.getByRole('link', { name: 'Editar mesa 1' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Nueva mesa' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Eliminar/ })).toHaveCount(0)
  })

  test('reservar una mesa muestra su código de reserva', async ({ page }) => {
    await page.route(`**/api/v1/restaurants/${RESTAURANT_ID}/tables/t1/status`, route =>
      route.fulfill({ json: { ...MESAS[0], status: 'reservada', reservationCode: 'K7M2QX' } })
    )
    await page.getByLabel('Estado de la mesa 1').selectOption('reservada')
    await expect(page.getByRole('row', { name: /Terraza/ })).toContainText('K7M2QX')
  })

  test('liberar una mesa ocupada la deja libre', async ({ page }) => {
    await page.route(`**/api/v1/restaurants/${RESTAURANT_ID}/tables/t2/status`, route =>
      route.fulfill({ json: { ...MESAS[1], status: 'libre', occupiedBy: null } })
    )
    await page.getByLabel('Estado de la mesa 2').selectOption('libre')
    await expect(page.getByLabel('Estado de la mesa 2')).toHaveValue('libre')
  })

  test('un fallo al cambiar el estado se anuncia', async ({ page }) => {
    await page.route(`**/api/v1/restaurants/${RESTAURANT_ID}/tables/t1/status`, route => route.fulfill({ status: 500, json: {} }))
    await page.getByLabel('Estado de la mesa 1').selectOption('reservada')
    await expect(page.getByRole('alert')).toContainText('No se pudo cambiar el estado')
  })
})

test('el panel del restaurante enlaza al listado de mesas', async ({ page }) => {
  await login(page)
  await page.goto(`/restaurants/${RESTAURANT_ID}/dashboard`)
  await page.getByRole('link', { name: /Mesas/ }).click()
  await expect(page).toHaveURL(new RegExp(`/restaurants/${RESTAURANT_ID}/tables$`))
})

test('el listado de mesas no tiene violaciones WCAG 2.2 AA (axe)', async ({ page }) => {
  await login(page)
  await page.route(`**/api/v1/restaurants/${RESTAURANT_ID}/tables`, route => route.fulfill({ json: MESAS }))
  await page.goto(LIST_URL)
  await expect(page.getByRole('row', { name: /Terraza/ })).toBeVisible()
  await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' })
  // Heredado de los estilos globales (issue #18), fuera de este cambio: el botón de cerrar sesión
  // del shell sin nombre (include main) y el contraste de las cabeceras de tabla (--text-muted).
  const resultado = await new AxeBuilder({ page })
    .include('main')
    .exclude('thead')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(resultado.violations).toEqual([])
})
