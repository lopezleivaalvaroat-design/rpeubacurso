import { expect, type Page } from '@playwright/test'

export const RESTAURANT_ID = 'rest-1'
export const FORM_URL = `/restaurants/${RESTAURANT_ID}/dishes/new`
export const LIST_URL = `/restaurants/${RESTAURANT_ID}/dishes`

/** Inicia sesión como admin por API e inyecta la sesión antes de cargar la app. Devuelve el token. */
export async function login(page: Page): Promise<string> {
  const response = await page.request.post('/api/v1/auth/login', {
    data: { email: 'admin@resttek.com', password: 'admin@resttek.com' }
  })
  const { token, employee } = await response.json()
  await page.addInitScript(({ token, employee }) => {
    localStorage.setItem('auth_token', token)
    localStorage.setItem('auth_user', JSON.stringify(employee))
  }, { token, employee })
  return token
}

/** Nombre accesible del elemento que tiene el foco. */
export async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement
    const label = el.id ? document.querySelector(`label[for="${el.id}"]`)?.textContent : null
    return (el.getAttribute('aria-label') ?? label ?? el.textContent ?? '').replace(/\s*\*\s*$/, '').trim()
  })
}

/** El elemento enfocado muestra un contorno de al menos 2 px (WCAG 2.4.7 / 2.4.11). */
export async function expectVisibleFocus(page: Page): Promise<void> {
  const outline = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement as Element)
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) }
  })
  expect(outline.style).not.toBe('none')
  expect(outline.width).toBeGreaterThanOrEqual(2)
}

/** Borra por API los platos de prueba con ese nombre. */
export async function deleteDishes(page: Page, token: string, nombre: string): Promise<void> {
  const headers = { Authorization: `Bearer ${token}` }
  const platos = await (await page.request.get(`/api/v1/restaurants/${RESTAURANT_ID}/dishes`, { headers })).json()
  for (const plato of platos.filter((p: { name: string }) => p.name === nombre)) {
    await page.request.delete(`/api/v1/restaurants/${RESTAURANT_ID}/dishes/${plato.id}`, { headers })
  }
}
