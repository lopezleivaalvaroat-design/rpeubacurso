import type { Page } from '@playwright/test'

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
