import { expect, test, type Page } from '@playwright/test'
import { mkdirSync, statSync } from 'node:fs'
import path from 'node:path'

const SALIDA = path.resolve(__dirname, '../../../docs/pedidos/cliente-mesa-y-pedido.webm')
const PAUSA = 1200
const RESTAURANTE = 'rest-1'
const MESA_GRANDE = 'rest-1-mesa-4' // única mesa libre con 5 o más plazas en el seed (6 plazas)

async function cabecerasAdmin(page: Page) {
  const respuesta = await page.request.post('/api/v1/auth/login', {
    data: { email: 'admin@resttek.com', password: 'admin@resttek.com' }
  })
  const { token } = await respuesta.json()
  return { Authorization: `Bearer ${token}` }
}

/** Deja el escenario como tras el seed: ninguna mesa ocupada por un cliente y la mesa 4 libre. */
async function prepararEscenario(page: Page): Promise<void> {
  const headers = await cabecerasAdmin(page)
  const mesas = await (await page.request.get(`/api/v1/restaurants/${RESTAURANTE}/tables`, { headers })).json()
  for (const mesa of mesas.filter((m: { id: string; occupiedBy: string | null }) => m.occupiedBy !== null || m.id === MESA_GRANDE)) {
    await page.request.patch(`/api/v1/restaurants/${RESTAURANTE}/tables/${mesa.id}/status`, { headers, data: { status: 'libre' } })
  }
}

test('vídeo: un cliente elige una mesa para 5 personas y hace un pedido', async ({ page }) => {
  await prepararEscenario(page)
  const pausa = () => page.waitForTimeout(PAUSA)

  // 1) El cliente inicia sesión
  await page.goto('/login')
  await page.getByLabel('Correo electrónico').pressSequentially('cliente1@resttek.com', { delay: 60 })
  await page.getByLabel('Contraseña').pressSequentially('cliente1@resttek.com', { delay: 60 })
  await pausa()
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()

  // 2) Elige el restaurante
  await expect(page.getByRole('heading', { name: 'Restaurantes' })).toBeVisible()
  await pausa()
  await page.locator(`a[href="/restaurants/${RESTAURANTE}/tables"]`).click()

  // 3) Indica 5 personas: solo la mesa 4 (6 plazas) se puede elegir
  await expect(page.getByRole('heading', { level: 2, name: 'Tu mesa' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuar a la carta' })).toBeDisabled()
  await pausa()
  const cinco = page.getByRole('button', { name: '5', exact: true })
  await cinco.click()
  await expect(cinco).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('1 mesa libre para 5 personas')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Mesa 2, 4 personas, Libre/ })).toBeDisabled()
  await pausa()

  const mesa = page.getByRole('button', { name: /^Mesa 4, 6 personas, Libre/ })
  await expect(mesa).toBeEnabled()
  await mesa.click()
  await expect(page.getByRole('button', { name: /^Mesa 4, 6 personas, Tu mesa/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Elegida en sala')).toBeVisible()
  await page.waitForTimeout(2000)
  await page.getByRole('button', { name: 'Continuar a la carta' }).click()

  // 4) Carta con la mesa asignada: añade dos platos y confirma el pedido
  await expect(page).toHaveURL(new RegExp(`/restaurants/${RESTAURANTE}$`))
  await expect(page.getByText('Mesa 4', { exact: true })).toBeVisible()
  await pausa()
  const anadir = page.getByRole('button', { name: 'Añadir' })
  await anadir.nth(0).click()
  await pausa()
  await anadir.nth(1).click()
  await pausa()
  await page.getByRole('link', { name: /Ver carrito/ }).click()
  await expect(page.getByRole('heading', { name: 'Tu pedido' })).toBeVisible()
  await pausa()
  await page.getByRole('button', { name: 'Confirmar pedido' }).click()
  await expect(page).toHaveURL(/\/orders\/.+/)
  await expect(page.getByRole('heading', { name: /Pedido #/ })).toBeVisible()
  await page.waitForTimeout(3000)

  // 5) La mesa queda ocupada y el pedido asociado a ella (comprobación por API)
  const headers = await cabecerasAdmin(page)
  const mesas = await (await page.request.get(`/api/v1/restaurants/${RESTAURANTE}/tables`, { headers })).json()
  expect(mesas.find((m: { id: string }) => m.id === MESA_GRANDE)).toMatchObject({ status: 'ocupada' })
  const activos = await (await page.request.get(`/api/v1/orders/active?restaurantId=${RESTAURANTE}`, { headers })).json()
  expect(activos.some((o: { tableId: string }) => o.tableId === MESA_GRANDE)).toBe(true)

  // Guarda el vídeo
  const video = page.video()!
  await page.close()
  mkdirSync(path.dirname(SALIDA), { recursive: true })
  await video.saveAs(SALIDA)
  expect(statSync(SALIDA).size).toBeGreaterThan(100_000)
})
