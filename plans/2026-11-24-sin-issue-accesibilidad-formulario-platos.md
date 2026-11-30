# Accesibilidad (WCAG 2.2 AA) del formulario de platos de web-admin

| Campo    | Valor                                           |
|----------|-------------------------------------------------|
| Issue    | `sin-issue`                                     |
| Tipo     | feature                                         |
| Fecha    | 2026-11-24                                      |
| Estado   | Completado                                       |
| Autor    | Usuario (curso de desarrollo con IA)            |

## Objetivo

Hacer que el formulario de creación/edición de platos de `web-admin` cumpla WCAG 2.2 nivel AA. Debe poder completarse y enviarse solo con el teclado, con orden de tabulación lógico y foco visible. Hoy los botones son `div` con `(click)` (inalcanzables con Tab), no existe `<form>`, las etiquetas son `div` sin asociación a los campos y `button { outline: none }` elimina el foco visible.

Como criterio de aceptación se genera con Playwright un vídeo del formulario usado solo con el teclado, con una pequeña pausa entre acciones: guardar con datos incorrectos (se ven los errores), añadir un ingrediente y eliminarlo, y rellenar con datos correctos y guardar.

## Alcance

**Incluye:**
- Formulario de creación y de edición de platos (`DishFormComponent`, mismas plantilla y clase para ambos modos).
- Estructura semántica (`<form>`, `<label>`, `<button>`, `fieldset/legend`, `h1`), foco visible, orden de tabulación, validación con errores accesibles, anuncio de cambios en ingredientes, tamaño mínimo de objetivos (24 px).
- Preparar Playwright Test en `web-admin` (no hay herramienta de test en el frontend) y tests E2E de accesibilidad con escaneo `axe`.
- Vídeo de aceptación generado por Playwright y guardado en `docs/accesibilidad/`.
- Documentación (`CLAUDE.md`, `README.md`).

**No incluye:**
- Otras pantallas de `web-admin` (listados, menú lateral, login) ni `web-empleados`/`web-clientes`.
- Cambiar el foco global de `src/styles.css`/`web-shared/src/lib/styles/base.css` (compartido por las tres apps).
- Tests unitarios de Angular (no hay runner configurado; ver decisión 1).

## Contexto

- Componente: `packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.{html,ts,css}`. Rutas `dishes/new` y `dishes/:id/edit` en `features/dishes/dishes.routes.ts`, colgadas de `restaurants/:restaurantId` en `app.routes.ts`.
- Problemas actuales en la plantilla: `.fake-title`, `.fake-label`, `.fake-subtitle` son `div`; `Guardar`, `Cancelar`, `Añadir` (`+`) y la papelera de cada chip son `div` con `(click)` o `[routerLink]`; no hay `<form>` ni `name`/`id` enlazados con etiquetas; el error de la API (`alert-error`) no se anuncia.
- Foco: `src/styles.css:54-60` (`button { outline: none }`) y `src/styles.css:135-138` (`.form-control:focus { outline: none; border-color }`). `src/styles.css` es copia idéntica de `web-shared/src/lib/styles/base.css` (aviso en `docs/arquitectura/arquitectura-frontend.md`), por lo que el foco se arregla en el CSS del componente.
- Convenciones (`CLAUDE.md` y código existente): TypeScript sin punto y coma, comillas simples, 2 espacios, componentes standalone con signals, textos de UI en español. Patrón Store en `web-admin` (`DishStore`, `IngredientStore`). API bajo `/api/v1`; login en `POST /api/v1/auth/login` devuelve `{ token, employee }`; el proxy de `web-admin` reenvía `/api` a `:3000`.
- Herramientas de test: solo Vitest en `packages/api`. Los frontends no tienen tests ni target `test` en `angular.json`. Hay Chrome en `/bin/google-chrome`; Playwright Test puede usarlo con `executablePath`.
- Datos del seed usados por los tests: restaurante `rest-1` con el ingrediente `Tomate (kg)`; credenciales `admin@resttek.com` (contraseña = email).
- Tests E2E necesitan API y `web-admin` en marcha; la config los arranca (o reutiliza) con `webServer`.

## Tareas

> Cada tarea dura 5-10 minutos como máximo y sigue TDD: test en rojo → código mínimo en verde → refactor opcional.
> Marca cada tarea como completada (`[x]`) en este índice y en su propia sección cuando termine.

**Progreso:**

- [x] Tarea 1: Playwright Test funcionando en web-admin con un test de humo
- [x] Tarea 2: `<form>` y botones nativos (Guardar, Cancelar, Añadir)
- [x] Tarea 3: Etiquetas asociadas, `h1`, formulario nombrado y campos obligatorios
- [x] Tarea 4: Foco visible y orden de tabulación lógico
- [x] Tarea 5: Validación con errores accesibles y foco al primer error
- [x] Tarea 6: Error de la API anunciado con `role="alert"`
- [x] Tarea 7: Ingredientes accesibles (botón Quitar con nombre, 24 px, aria-live, foco)
- [x] Tarea 8: Crear y editar un plato solo con teclado
- [x] Tarea 9: Escaneo automático `axe` (WCAG 2.2 AA) sin violaciones
- [x] Tarea 10: Vídeo de aceptación generado con Playwright
- [x] Tarea 11: Documentación actualizada

### Tarea 1: Playwright Test funcionando en web-admin con un test de humo

**Archivos:** `package.json` (modificado), `packages/web-admin/package.json` (modificado), `packages/web-admin/playwright.config.ts` (nuevo), `packages/web-admin/e2e/support.ts` (nuevo), `packages/web-admin/e2e/dish-form.a11y.spec.ts` (nuevo), `.gitignore` (modificado)

**1. Test (rojo)**

```ts
// packages/web-admin/e2e/dish-form.a11y.spec.ts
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
```

**2. Código (verde)**

```bash
npm install -D @playwright/test @axe-core/playwright -w @resttek/web-admin
```

```ts
// packages/web-admin/playwright.config.ts
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:4200',
    // Si no se ha descargado el navegador de Playwright: CHROME_PATH=/bin/google-chrome
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] }
  },
  webServer: [
    { command: 'npm run dev:api', cwd: '../..', url: 'http://localhost:3000/health', reuseExistingServer: true },
    { command: 'npm run dev:admin', cwd: '../..', url: 'http://localhost:4200', reuseExistingServer: true }
  ],
  projects: [
    { name: 'a11y', testIgnore: '**/*.video.spec.ts' },
    {
      name: 'video',
      testMatch: '**/*.video.spec.ts',
      use: { viewport: { width: 1280, height: 720 }, video: { mode: 'on', size: { width: 1280, height: 720 } } }
    }
  ]
})
```

```ts
// packages/web-admin/e2e/support.ts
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
```

En `packages/web-admin/package.json` añadir a `scripts`:

```json
"test:e2e": "playwright test --project=a11y",
"test:e2e:video": "playwright test --project=video"
```

En `package.json` raíz añadir a `scripts`: `"test:e2e": "npm run test:e2e -w @resttek/web-admin"`. En `.gitignore` añadir `test-results/` y `playwright-report/`.

**3. Verificación**

```bash
npx playwright install chromium   # o: export CHROME_PATH=/bin/google-chrome
npm run test:e2e
npm run build -w @resttek/web-admin   # el build sigue funcionando
```

Resultado esperado: antes de crear la config, `npm run test:e2e` falla (no existe el script/config); después, el test de humo pasa y el build termina sin errores.

- [x] Tarea 1 completada

### Tarea 2: `<form>` y botones nativos (Guardar, Cancelar, Añadir)

**Archivos:** `packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.html` (modificado), `packages/web-admin/e2e/dish-form.a11y.spec.ts` (modificado)

**1. Test (rojo)**

```ts
// añadir dentro del describe
test('los controles de acción son nativos y accesibles por teclado', async ({ page }) => {
  await expect(page.locator('form')).toHaveCount(1)
  await expect(page.locator('form button[type="submit"]')).toHaveText('Guardar')
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Cancelar' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Añadir ingrediente' })).toBeVisible()
})
```

**2. Código (verde)**

En `dish-form.component.html`: envolver el contenido de `.card` en `<form class="card form-card" (ngSubmit)="onSubmit()" novalidate>`; sustituir el `div.btn-primary` por
`<button type="submit" class="btn btn-primary" [disabled]="loading()" [attr.aria-busy]="loading()">…</button>`; `Cancelar` por `<a class="btn btn-secondary" [routerLink]="listUrl">Cancelar</a>`; y el `div` de añadir por
`<button type="button" class="btn btn-secondary btn-sm" (click)="addIngredient()"><lucide-icon name="plus" [size]="14" aria-hidden="true"></lucide-icon> Añadir ingrediente</button>`.

**3. Verificación**

```bash
npm run test:e2e
```

Resultado esperado: el test nuevo falla antes del cambio (no hay `form` ni botón "Guardar") y pasa después.

- [x] Tarea 2 completada

### Tarea 3: Etiquetas asociadas, `h1`, formulario nombrado y campos obligatorios

**Archivos:** `dish-form.component.html`, `dish-form.component.css` (modificados), `e2e/dish-form.a11y.spec.ts` (modificado)

**1. Test (rojo)**

```ts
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
```

**2. Código (verde)**

En la plantilla: `<h1 class="form-title" id="form-title">{{ pageTitle }}</h1>` (en lugar de `.fake-title`) y `aria-labelledby="form-title"` en el `<form>`. Para cada campo, `<label class="form-label" for="dish-name">Nombre del plato <span aria-hidden="true">*</span></label>` y `id="dish-name"` en el input (análogo `dish-price`, `dish-category`, `dish-available`, `dish-description`). Nombre y precio: `required aria-required="true"`; precio: `min="0" step="0.01" inputmode="decimal"`. Nota "Los campos marcados con * son obligatorios." al inicio del formulario. Ingredientes en `<fieldset class="ingredients-section"><legend class="form-subtitle">Ingredientes del plato</legend>…`. En CSS: reglas `.form-title`, `.form-label`, `.form-subtitle`, `fieldset.ingredients-section { border: 0; border-top: 1px solid var(--border-color); min-width: 0 }` y la clase `.sr-only` (visually hidden).

**3. Verificación**

```bash
npm run test:e2e
```

Resultado esperado: falla antes (no hay `h1`, `getByLabel` no encuentra campos) y pasa después.

- [x] Tarea 3 completada

### Tarea 4: Foco visible y orden de tabulación lógico

**Archivos:** `dish-form.component.css` (modificado), `e2e/support.ts` y `e2e/dish-form.a11y.spec.ts` (modificados)

**1. Test (rojo)**

```ts
// e2e/support.ts (añadir)
import { expect } from '@playwright/test'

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
```

```ts
// spec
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
```

(La plantilla ya debe tener `aria-label="Volver al listado de platos"` en el enlace de volver y las etiquetas "Ingrediente" y "Cantidad" del bloque de ingredientes; añadirlas en esta tarea.)

**2. Código (verde)**

```css
/* dish-form.component.css: el CSS global elimina el outline de los botones */
a:focus-visible,
button:focus-visible,
.form-control:focus-visible {
  outline: 3px solid var(--border-focus);
  outline-offset: 2px;
}
```

En la plantilla: `aria-label="Volver al listado de platos"` y el icono con `aria-hidden="true"`; etiquetas `<label for="new-ingredient">Ingrediente</label>` / `<label for="new-ingredient-qty">Cantidad</label>` con sus `id`, y quitar el `placeholder="Cant."`.

**3. Verificación**

```bash
npm run test:e2e
```

Resultado esperado: falla antes (outline `none` en botones y nombres sin coincidir) y pasa después.

- [x] Tarea 4 completada

### Tarea 5: Validación con errores accesibles y foco al primer error

**Archivos:** `dish-form.component.{ts,html,css}` (modificados), `e2e/dish-form.a11y.spec.ts` (modificado)

**1. Test (rojo)**

```ts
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
```

**2. Código (verde)**

```ts
// dish-form.component.ts
import { Component, ElementRef, inject, OnInit, signal } from '@angular/core'
// ...
submitted = false
private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)

get nameError(): string | null {
  return this.submitted && !this.form.name?.trim() ? 'El nombre del plato es obligatorio.' : null
}

get priceError(): string | null {
  if (!this.submitted) return null
  const price = this.form.price as number | null
  return price === null || Number.isNaN(price) || price < 0 ? 'Introduce un precio válido (0 o superior).' : null
}

async onSubmit(): Promise<void> {
  this.submitted = true
  this.error.set(null)
  if (this.nameError || this.priceError) {
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    return
  }
  this.loading.set(true)
  // ...resto igual
}
```

```html
<!-- bajo el input de nombre (análogo para precio con dish-price-error) -->
<input id="dish-name" ... [attr.aria-invalid]="nameError ? 'true' : null"
       [attr.aria-describedby]="nameError ? 'dish-name-error' : null" />
@if (nameError) { <span class="field-error" id="dish-name-error">{{ nameError }}</span> }
```

```css
.field-error { font-size: 13px; color: #f87171; }
[aria-invalid='true'] { border-color: #f87171; }
```

**3. Verificación**

```bash
npm run test:e2e
```

Resultado esperado: falla antes (no hay mensajes ni `aria-invalid`, y se enviaría a la API) y pasa después.

- [x] Tarea 5 completada

### Tarea 6: Error de la API anunciado con `role="alert"`

**Archivos:** `dish-form.component.{ts,html}` (modificados), `e2e/dish-form.a11y.spec.ts` (modificado)

**1. Test (rojo)**

```ts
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
```

**2. Código (verde)**

```html
@if (error()) {
  <div class="alert-error" role="alert" tabindex="-1" #errorAlert>{{ error() }}</div>
}
```

```ts
private readonly errorAlert = viewChild<ElementRef<HTMLElement>>('errorAlert')
// en el catch de onSubmit, tras this.error.set(...):
setTimeout(() => this.errorAlert()?.nativeElement.focus())
```

```css
.alert-error:focus-visible { outline: 3px solid #fca5a5; outline-offset: 2px; }
```

(Importar `viewChild` de `@angular/core`.)

**3. Verificación**

```bash
npm run test:e2e
```

Resultado esperado: falla antes (sin `role="alert"`) y pasa después.

- [x] Tarea 6 completada

### Tarea 7: Ingredientes accesibles (botón Quitar con nombre, 24 px, aria-live, foco)

**Archivos:** `dish-form.component.{ts,html,css}` (modificados), `e2e/dish-form.a11y.spec.ts` (modificado)

**1. Test (rojo)**

```ts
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
```

**2. Código (verde)**

```ts
liveMessage = signal('')

addIngredient(): void {
  // ...lógica existente...
  this.liveMessage.set(`${this.getIngredientName(this.newIngredientId)} añadido.`)
  this.newIngredientId = ''
  this.newIngredientQty = 1
}

removeIngredient(ingredientId: string): void {
  this.liveMessage.set(`${this.getIngredientName(ingredientId)} quitado.`)
  this.form.ingredients = this.form.ingredients.filter(i => i.ingredientId !== ingredientId)
  // El botón pulsado desaparece: se devuelve el foco al selector (WCAG 2.4.3)
  setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('#new-ingredient')?.focus())
}
```

```html
<ul class="ingredient-chips" aria-label="Ingredientes añadidos"> <!-- li por chip -->
  <li class="ingredient-chip">
    <span>{{ getIngredientName(ing.ingredientId) }} — {{ ing.quantity }}</span>
    <button type="button" class="chip-remove" [attr.aria-label]="'Quitar ' + getIngredientName(ing.ingredientId)"
            (click)="removeIngredient(ing.ingredientId)">
      <lucide-icon name="trash-2" [size]="14" aria-hidden="true"></lucide-icon>
    </button>
  </li>
</ul>
<p class="sr-only" role="status" aria-live="polite">{{ liveMessage() }}</p>
```

```css
.chip-remove { min-width: 24px; min-height: 24px; justify-content: center; align-items: center; color: var(--text-secondary); }
ul.ingredient-chips { list-style: none; padding: 0; margin: 0 0 14px; }
```

**3. Verificación**

```bash
npm run test:e2e
```

Resultado esperado: falla antes (no existe el botón "Quitar…" ni el `status`) y pasa después.

- [x] Tarea 7 completada

### Tarea 8: Crear y editar un plato solo con teclado

**Archivos:** `e2e/support.ts` y `e2e/dish-form.a11y.spec.ts` (modificados); sin cambios de producción esperados (si falla, se corrige el componente).

**1. Test (rojo)**

```ts
// e2e/support.ts (añadir)
export async function deleteDishes(page: Page, token: string, nombre: string): Promise<void> {
  const headers = { Authorization: `Bearer ${token}` }
  const platos = await (await page.request.get(`/api/v1/restaurants/${RESTAURANT_ID}/dishes`, { headers })).json()
  for (const plato of platos.filter((p: { name: string }) => p.name === nombre)) {
    await page.request.delete(`/api/v1/restaurants/${RESTAURANT_ID}/dishes/${plato.id}`, { headers })
  }
}
```

```ts
// spec: este describe necesita el token; guardarlo en beforeEach (let token: string; token = await login(page))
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
```

**2. Código (verde)**

Si ambos tests pasan tras las tareas 2-7 no hay código nuevo (son tests de regresión que cierran el flujo completo). Si fallan, corregir el componente en lo mínimo: p. ej. que `loadDish()` no deje `loading()` activo (el botón Guardar queda `disabled`) antes de enviar.

**3. Verificación**

```bash
npm run test:e2e
```

Resultado esperado: el test de creación falla si se ejecuta antes de las tareas 2-7 (no hay botón "Guardar"); con ellas hechas, ambos pasan.

- [x] Tarea 8 completada

### Tarea 9: Escaneo automático `axe` (WCAG 2.2 AA) sin violaciones

**Archivos:** `e2e/dish-form.a11y.spec.ts` (modificado), `dish-form.component.css` (si hay violaciones de contraste)

**1. Test (rojo)**

```ts
import AxeBuilder from '@axe-core/playwright'

const ETIQUETAS_WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

test('axe no encuentra violaciones WCAG 2.2 AA en el formulario', async ({ page }) => {
  const limpio = await new AxeBuilder({ page }).include('form').withTags(ETIQUETAS_WCAG).analyze()
  expect(limpio.violations).toEqual([])
})

test('axe no encuentra violaciones con los errores de validación visibles', async ({ page }) => {
  await page.getByRole('button', { name: 'Guardar' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Nombre del plato')).toHaveAttribute('aria-invalid', 'true')
  const conErrores = await new AxeBuilder({ page }).include('form').withTags(ETIQUETAS_WCAG).analyze()
  expect(conErrores.violations).toEqual([])
})
```

**2. Código (verde)**

Corregir lo que reporte `axe` solo dentro del formulario (normalmente contraste de `--text-muted`/placeholder o `--red` sobre fondo oscuro): usar `var(--text-secondary)` o un color con ratio ≥ 4,5:1 en el CSS del componente. No tocar `base.css`/`styles.css`.

**3. Verificación**

```bash
npm run test:e2e
```

Resultado esperado: puede fallar con la lista de violaciones antes de ajustar colores; pasa con `violations` vacío.

- [x] Tarea 9 completada

### Tarea 10: Vídeo de aceptación generado con Playwright

**Archivos:** `packages/web-admin/e2e/dish-form-teclado.video.spec.ts` (nuevo), `docs/accesibilidad/formulario-platos-teclado.webm` (generado)

**1. Test (rojo)**

```ts
// packages/web-admin/e2e/dish-form-teclado.video.spec.ts
import { expect, test } from '@playwright/test'
import { statSync } from 'node:fs'
import path from 'node:path'
import { deleteDishes, FORM_URL, login } from './support'

const SALIDA = path.resolve(__dirname, '../../../docs/accesibilidad/formulario-platos-teclado.webm')
const PAUSA = 900

test('vídeo: el formulario de platos se usa solo con el teclado', async ({ page }) => {
  const token = await login(page)
  const pausa = () => page.waitForTimeout(PAUSA)
  const pulsar = async (tecla: string, veces = 1) => {
    for (let i = 0; i < veces; i++) { await page.keyboard.press(tecla); await pausa() }
  }
  const escribir = async (texto: string) => { await page.keyboard.type(texto, { delay: 90 }); await pausa() }
  const reemplazar = async (texto: string) => { await page.keyboard.press('Control+A'); await escribir(texto) }

  await page.goto(FORM_URL, { waitUntil: 'networkidle' })
  await page.getByRole('link', { name: 'Volver al listado de platos' }).focus() // punto de partida (se omite el menú lateral)
  await page.waitForTimeout(1500)

  // 1) Datos incorrectos: nombre vacío y precio negativo
  await pulsar('Tab', 2)               // Nombre (vacío), Precio
  await reemplazar('-5')
  await pulsar('Tab', 8)               // hasta "Guardar"
  await pulsar('Enter')                // errores visibles; foco en Nombre
  await expect(page.getByLabel('Nombre del plato')).toBeFocused()
  await page.waitForTimeout(2500)

  // 2) Añadir un ingrediente y eliminarlo
  await pulsar('Tab', 5)               // Precio … Ingrediente
  await escribir('T')                  // "Tomate (kg)"
  await pulsar('Tab')                  // Cantidad
  await reemplazar('2')
  await pulsar('Tab')                  // Añadir ingrediente
  await pulsar('Enter')
  await expect(page.getByRole('button', { name: 'Quitar Tomate (kg)' })).toBeVisible()
  await page.waitForTimeout(1500)
  await pulsar('Shift+Tab', 3)         // Quitar
  await pulsar('Enter')
  await expect(page.getByLabel('Ingrediente', { exact: true })).toBeFocused()
  await page.waitForTimeout(1500)

  // 3) Datos correctos y guardar
  const nombre = 'Tarta de queso'
  try {
    await pulsar('Shift+Tab', 5)       // hasta Nombre
    await reemplazar(nombre)
    await pulsar('Tab'); await reemplazar('6.5')
    await pulsar('Tab'); await escribir('Po')          // Postre
    await pulsar('Tab', 2); await escribir('Tarta cremosa al horno con base de galleta')
    await pulsar('Tab'); await escribir('Q')           // Queso mozzarella
    await pulsar('Tab'); await reemplazar('1')
    await pulsar('Tab'); await pulsar('Enter')         // Añadir ingrediente
    await pulsar('Tab', 2); await pulsar('Enter')      // Cancelar, Guardar
    await page.waitForURL(/dishes$/)
    await expect(page.getByText(nombre)).toBeVisible()
    await page.waitForTimeout(3000)
  } finally {
    await deleteDishes(page, token, nombre)
  }

  const video = page.video()!
  await page.close()
  await video.saveAs(SALIDA)
  expect(statSync(SALIDA).size).toBeGreaterThan(100_000)
})
```

**2. Código (verde)**

No hay código de producción nuevo: el "rojo" es que el archivo de vídeo no existe y que, ejecutado antes de las tareas 2-7, el guion falla al no encontrar los controles. Con las tareas anteriores terminadas, el guion genera el vídeo.

**3. Verificación**

```bash
npm run test:e2e:video -w @resttek/web-admin
ls -la docs/accesibilidad/formulario-platos-teclado.webm
```

Resultado esperado: el test pasa y el `.webm` existe (≈1 min, 1280×720). Revisar el vídeo (o fotogramas) para confirmar las tres fases: errores visibles, ingrediente añadido y quitado, plato guardado.

- [x] Tarea 10 completada

### Tarea 11: Documentación actualizada

**Archivos:** `CLAUDE.md`, `README.md`, `docs/arquitectura/arquitectura-frontend.md` (modificados)

**1. Test (rojo)**

```bash
grep -q "test:e2e" CLAUDE.md && grep -q "test:e2e" README.md && grep -qi "accesibilidad" docs/arquitectura/arquitectura-frontend.md
```

**2. Código (verde)**

- `CLAUDE.md` → sección de comandos: `npm run test:e2e` (Playwright, requiere seed y `CHROME_PATH=/bin/google-chrome` si no hay navegador descargado), `npm run test:e2e:video -w @resttek/web-admin` (regenera el vídeo de aceptación). Sustituir "Los frontends no tienen tests" por la nueva realidad.
- `README.md` → apartado "Tests E2E de accesibilidad" bajo "Tests".
- `docs/arquitectura/arquitectura-frontend.md` → sección "Accesibilidad": el foco visible se define en el CSS del componente porque `base.css` elimina el outline; usar `<label for>`, `<button>`, `role="alert"` y devolver el foco cuando un control desaparece.

**3. Verificación**

```bash
grep -q "test:e2e" CLAUDE.md && grep -q "test:e2e" README.md && grep -qi "accesibilidad" docs/arquitectura/arquitectura-frontend.md && echo OK
```

Resultado esperado: falla antes (sin menciones) y muestra `OK` después.

- [x] Tarea 11 completada

## Criterios de aceptación

- [x] Todo el formulario (crear y editar) se completa y se envía solo con el teclado: Tab/Shift+Tab, Enter, escribir en los `select`.
- [x] El orden de tabulación es: volver, nombre, precio, categoría, disponible, descripción, ingrediente, cantidad, añadir, cancelar, guardar.
- [x] Cada control enfocado muestra un contorno visible de al menos 2 px.
- [x] Todos los campos tienen etiqueta asociada, los obligatorios están marcados y los errores se asocian al campo (`aria-describedby`/`aria-invalid`) con foco en el primer error.
- [x] Los botones de solo icono tienen nombre accesible y un tamaño mínimo de 24×24 px; añadir/quitar ingredientes se anuncia y el foco no se pierde al quitar.
- [x] `axe` (etiquetas wcag2a/2aa/21a/21aa/22aa) no reporta violaciones dentro del formulario, ni en reposo ni con errores.
- [x] Existe `docs/accesibilidad/formulario-platos-teclado.webm`, grabado con Playwright con pausa entre acciones, que muestra: guardado con datos incorrectos (errores), añadir y quitar un ingrediente, y guardado correcto.
- [x] Todos los tests pasan (`npm run test:e2e` y `npm test`).
- [x] La documentación afectada está actualizada.

## Decisiones y dudas

### Decisiones tomadas por el modelo

| # | Decisión | Motivo |
|---|----------|--------|
| 1 | Usar Playwright Test (E2E) como herramienta de test, en `packages/web-admin/e2e/`, en vez de tests unitarios de Angular. | `web-admin` no tiene runner de tests ni target `test`; los requisitos (teclado, foco, orden de tabulación) son de comportamiento en navegador real, y Playwright ya es necesario para el vídeo. |
| 2 | Dos proyectos Playwright: `a11y` (tests) y `video` (grabación). | Evita grabar vídeo en cada ejecución y permite regenerar el vídeo con un comando propio. |
| 3 | Los tests inician sesión por API e inyectan `localStorage`; dependen del seed (`rest-1`, `Tomate (kg)`). | Más rápido y estable que pasar por el login; el seed es el procedimiento documentado. |
| 4 | El foco visible se define en el CSS del componente, no en `styles.css`/`base.css`. | `styles.css` es copia de `base.css`, compartido por las tres apps; cambiarlo excede el alcance. |
| 5 | Añadir validación en cliente (nombre obligatorio, precio ≥ 0) con mensajes. | WCAG 3.3.1 exige identificar el error en texto; antes solo respondía la API. Cambia el comportamiento: ya no se llama a la API con datos inválidos. |
| 6 | Foco: al primer campo con error, a la alerta de error de API y al selector de ingredientes tras quitar un ingrediente. | WCAG 2.4.3 / 3.3.1: no perder el foco y llevarlo a donde está el problema. |
| 7 | Objetivo mínimo de 24×24 px en los botones de solo icono; "Añadir ingrediente" con texto visible. | WCAG 2.5.8 (Target Size, AA, nuevo en 2.2) y 2.5.3 (etiqueta en el nombre). |
| 8 | Usar `@axe-core/playwright` limitado al `form`. | Cubre contraste, nombres y roles que son difíciles de enumerar a mano; limitarlo evita que fallen otras zonas (menú lateral) fuera de alcance. |
| 9 | El vídeo parte con el foco en el enlace de volver y la sesión se inicia por API. | Evita recorrer con Tab todo el menú lateral; el requisito es el uso del formulario. |
| 10 | El vídeo se guarda en `docs/accesibilidad/` y el test borra el plato de ejemplo creado. | Ubicación junto a la documentación; no ensuciar los datos del seed. |
| 11 | Un commit por tarea siguiendo Conventional Commits (skill `commit`). | Coherente con el resto del repositorio y con `implement-plan`. |
| 12 | Desviación (implementación): la tarea 8 no tuvo fase roja, sus tests pasaron nada más escribirlos. | Son tests de regresión del flujo completo que cubren lo implementado en las tareas 2-7 (previsto en la propia tarea); fallan con el formulario original. |
| 13 | Desviación (implementación): en la tarea 9 el test de `axe` pasó sin código nuevo, así que se reforzó (comprueba que `label` y `color-contrast` figuran entre las reglas superadas) y se desactivan las animaciones durante el escaneo. | Sin eso el escaneo era engañoso: durante la animación `fade-in` axe calculaba un contraste falso (3,51:1) y el resultado variaba de una ejecución a otra. Sin animaciones el formulario no tiene violaciones; no hizo falta tocar colores. |

### Dudas abiertas

1. **¿Quieres que el foco visible sea global (en `styles.css` y `base.css`) en lugar de solo en este formulario?**
   - Asumido de momento: solo en el componente del formulario.
   - Si la respuesta es distinta: añadir una tarea que cambie `base.css`/`styles.css` (`:focus-visible` global) y revise las tres apps.
2. **¿Se debe versionar el vídeo (≈4 MB) en el repositorio?**
   - Asumido de momento: sí, en `docs/accesibilidad/`.
   - Si la respuesta es distinta: añadirlo a `.gitignore` y guardar solo el guion/comando que lo regenera (o adjuntarlo a la PR).
3. **¿Es aceptable la validación en cliente que impide enviar nombre vacío o precio negativo?**
   - Asumido de momento: sí (necesaria para mostrar errores accesibles).
   - Si la respuesta es distinta: mostrar los errores solo a partir de la respuesta de la API (habría que mapear sus mensajes a cada campo).
4. **¿Quieres instalar la descarga de navegador de Playwright (`npx playwright install chromium`) o usar el Chrome del sistema (`CHROME_PATH=/bin/google-chrome`)?**
   - Asumido de momento: ambos soportados; en esta máquina se usa Chrome del sistema.
   - Si la respuesta es distinta: fijar uno en la configuración y en la documentación.
5. **¿El nivel AA incluye revisar el contraste de los colores del tema oscuro (`--text-muted`, placeholders) también fuera del formulario?**
   - Asumido de momento: solo dentro del formulario.
   - Si la respuesta es distinta: añadir tareas para el resto de pantallas de `web-admin`.
