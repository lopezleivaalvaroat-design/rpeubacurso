# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es

**Resttek**: plataforma de gestión de restaurantes. Monorepo con npm workspaces (`packages/*`): una API Node.js (Express 5 + TypeScript + SQLite) y tres apps Angular 21 más una librería compartida. Documentación detallada en `docs/arquitectura/` y `docs/dominio/` (en español; el código y la documentación están en español).

## Comandos (desde la raíz)

```bash
npm install            # instala todos los workspaces (necesario tras clonar)
npm run seed           # puebla SQLite (packages/api/resttek.db); idempotente (INSERT OR IGNORE)
npm run dev:api        # API en :3000 (tsx watch); health: /health
npm run dev:admin      # web-admin    :4200
npm run dev:empleados  # web-empleados :4201
npm run dev:clientes   # web-clientes  :4202
npm test               # vitest run (solo la API)
npm run test:e2e       # Playwright (web-admin): accesibilidad del formulario de platos
```

- Un solo test: `cd packages/api && npx vitest run src/ruta/Fichero.test.ts` (o `-t "nombre del test"`). Modo watch: `npm run test:watch` en `packages/api`.
- Build de un frontend: `npm run build -w @resttek/web-admin` (idem `web-empleados`, `web-clientes`).
- No hay linter configurado. Los frontends no tienen tests unitarios; `web-admin` tiene tests E2E con Playwright en `packages/web-admin/e2e/` (`npm run test:e2e`; arrancan la API y el admin si no están levantados y necesitan el seed). Si no hay navegador de Playwright descargado: `CHROME_PATH=/bin/google-chrome npm run test:e2e`.
- Vídeo de aceptación del formulario de platos solo con teclado: `npm run test:e2e:video -w @resttek/web-admin` (regenera `docs/accesibilidad/formulario-platos-teclado.webm`).
- Vídeo de aceptación del flujo del cliente (inicia sesión, elige una mesa para 5 personas y hace un pedido): `npm run test:e2e:video -w @resttek/web-clientes` (regenera `docs/pedidos/cliente-mesa-y-pedido.webm`; arranca la API y web-clientes si no están levantados, necesita el seed y deja el escenario limpio al empezar; mismo `CHROME_PATH` si no hay navegador de Playwright).
- Credenciales de prueba tras el seed: la contraseña es el propio email (`admin@resttek.com`, `gerente1@resttek.com`, `cocinero1@resttek.com`, `camarero1@resttek.com`, `cliente1@resttek.com`, ...).
- `scripts/seed-issues.sh` crea issues en GitHub desde `scripts/issues.json` (usa `gh`; probar siempre con `--dry-run`; publica en GitHub si no).

## Arquitectura

### API (`packages/api/src`) — dos estilos conviven
- **Hexagonal + DDD solo en `contexts/employee`** (domain / application / infrastructure). Es la única entidad con comportamiento (`Employee`: constructor privado + `create()` con validaciones), con value objects `Email` y `Role`, casos de uso de un solo método `execute()`, e interfaces con prefijo `I` (`IEmployeeRepository`). `contexts/shared` contiene `Email`, middlewares y `errorHandler`.
- **Por capas en `restaurant`, `dish`, `ingredient`, `order`, `table`**: carpetas transversales `models/`, `repositories/`, `services/`, `controllers/`, `routes/` (un fichero por dominio). Aquí los modelos son `interface` planas; la validación vive en los servicios y en funciones `normalizeX()` del modelo (unidad, categoría, estado de pedido). Interfaz de repositorio sin prefijo, en el mismo fichero que su implementación SQLite.
- Antes de tocar código, identificar a qué estilo pertenece el dominio y seguir ese estilo; no mezclarlos. Los DTOs se declaran en el fichero que los consume.
- Las rutas se sirven bajo `/api/v1/...`.

### Frontends (Angular 21: standalone, signals, zoneless, guards/interceptors funcionales)
- Todos hacen proxy de `/api` → `http://localhost:3000` vía `proxy.conf.json` (acceder por el puerto del frontend, no al 3000).
- `web-admin` y `web-empleados`: feature-based con `models/ pages/ services/ store/` por feature. Patrón **Store**: servicio `providedIn: 'root'` con signals privadas (`_data/_loading/_error`) expuestas con `asReadonly()`, que envuelve el service HTTP con `firstValueFrom`; los componentes solo hablan con el store. Tras crear/actualizar se usa `.update()` en vez de recargar. `web-empleados` hace polling cada 30 s (no hay websockets).
- `web-clientes` es distinta: modelos/servicios/store en `core/`, features como componentes sueltos que consumen los `Observable` con `.subscribe()` (sin store, salvo `CartStore`, local); polling con `setInterval` en los componentes.
- `web-shared` (`@resttek/web-shared`) se consume **desde el fuente** (`main: src/index.ts`, sin build): auth (service/store/guard), interceptors (Bearer token, 401 → login), login/register, `styles/base.css` (design system) e imágenes. Los cambios aquí requieren **reiniciar** el dev server del frontend.

## Gotchas
- Error "Cannot find module @resttek/web-shared" → `npm install` desde la raíz.
- Los roles son `admin`, `manager`, `camarero`, `cocinero`, `cliente`; el acceso por rol a las rutas de `web-empleados` (cocina / barra / salón) está pendiente de implementar (ver `scripts/issues.json`).
- Mesas: no se pueden borrar. Ocupar una mesa es atómico (`occupyIfStatus`, `UPDATE ... WHERE status = <esperado>`), un cliente solo puede tener una mesa ocupada y solo el personal (camarero, gerente, admin) la libera, a mano. Al marcarla `reservada` la API genera un código de reserva de un solo uso. El cocinero no accede a las mesas. `POST /orders` con `tableId` valida que la mesa sea del cliente.
