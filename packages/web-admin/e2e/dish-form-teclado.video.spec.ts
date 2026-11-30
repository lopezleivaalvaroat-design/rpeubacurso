import { expect, test } from '@playwright/test'
import { statSync } from 'node:fs'
import path from 'node:path'
import { deleteDishes, FORM_URL, login } from './support'

const SALIDA = path.resolve(__dirname, '../../../docs/accesibilidad/formulario-platos-teclado.webm')
const PAUSA = 900

test('vídeo: el formulario de platos se usa solo con el teclado', async ({ page }) => {
  test.setTimeout(180_000)
  const token = await login(page)
  const pausa = () => page.waitForTimeout(PAUSA)
  const pulsar = async (tecla: string, veces = 1) => {
    for (let i = 0; i < veces; i++) {
      await page.keyboard.press(tecla)
      await pausa()
    }
  }
  const escribir = async (texto: string) => {
    await page.keyboard.type(texto, { delay: 90 })
    await pausa()
  }
  const reemplazar = async (texto: string) => {
    await page.keyboard.press('Control+A')
    await escribir(texto)
  }

  await page.goto(FORM_URL, { waitUntil: 'networkidle' })
  // Punto de partida: se omite el menú lateral
  await page.getByRole('link', { name: 'Volver al listado de platos' }).focus()
  await page.waitForTimeout(1500)

  // 1) Datos incorrectos: nombre vacío y precio negativo
  await pulsar('Tab', 2) // Nombre (vacío), Precio
  await reemplazar('-5')
  await pulsar('Tab', 8) // hasta "Guardar"
  await pulsar('Enter') // errores visibles; foco en Nombre
  await expect(page.getByLabel('Nombre del plato')).toBeFocused()
  await page.waitForTimeout(2500)

  // 2) Añadir un ingrediente y eliminarlo
  await pulsar('Tab', 5) // Precio … Ingrediente
  await escribir('T') // "Tomate (kg)"
  await pulsar('Tab') // Cantidad
  await reemplazar('2')
  await pulsar('Tab') // Añadir ingrediente
  await pulsar('Enter')
  await expect(page.getByRole('button', { name: 'Quitar Tomate (kg)' })).toBeVisible()
  await page.waitForTimeout(1500)
  await pulsar('Shift+Tab', 3) // Quitar
  await pulsar('Enter')
  await expect(page.getByLabel('Ingrediente', { exact: true })).toBeFocused()
  await page.waitForTimeout(1500)

  // 3) Datos correctos y guardar
  const nombre = 'Tarta de queso'
  try {
    await pulsar('Shift+Tab', 5) // hasta Nombre
    await reemplazar(nombre)
    await pulsar('Tab')
    await reemplazar('6.5')
    await pulsar('Tab')
    await escribir('Po') // Postre
    await pulsar('Tab', 2)
    await escribir('Tarta cremosa al horno con base de galleta')
    await pulsar('Tab')
    await escribir('Q') // Queso mozzarella
    await pulsar('Tab')
    await reemplazar('1')
    await pulsar('Tab')
    await pulsar('Enter') // Añadir ingrediente
    await pulsar('Tab', 2) // Cancelar, Guardar
    await pulsar('Enter')
    await page.waitForURL(/dishes$/)
    await expect(page.getByText(nombre)).toBeVisible()
    await page.getByText(nombre).scrollIntoViewIfNeeded() // el plato nuevo queda a la vista en el vídeo
    await page.waitForTimeout(3000)
  } finally {
    await deleteDishes(page, token, nombre)
  }

  const video = page.video()!
  await page.close()
  await video.saveAs(SALIDA)
  expect(statSync(SALIDA).size).toBeGreaterThan(100_000)
})
