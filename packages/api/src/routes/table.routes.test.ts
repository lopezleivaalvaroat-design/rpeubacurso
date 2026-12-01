import { describe, it, expect, beforeAll } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET = 'test-secret'

const auth = (role: string, restaurantId: string | null = 'r1') =>
    ({ Authorization: `Bearer ${jwt.sign({ id: `u-${role}`, role, restaurantId }, 'test-secret')}` })
const BASE = '/api/v1/restaurants/r1/tables'

describe('rutas de gestión de mesas', () => {
    let app: any
    let tableId = ''

    beforeAll(async () => {
        const { dbConfig } = await import('@config/database.js')
        await dbConfig.initialize()
        const now = new Date().toISOString()
        for (const id of ['r1', 'r2']) {
            await dbConfig.run(
                'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [id, 'La Trattoria', 'Calle Mayor 10', 'info@trattoria.com', '+34 612345678', 'Carlos', 'García', now, now]
            )
        }
        app = (await import('../app.js')).default
    })

    it('exige autenticación', async () => {
        expect((await request(app).get(BASE)).status).toBe(401)
    })

    it('solo el admin crea mesas (nacen libres)', async () => {
        const res = await request(app).post(BASE).set(auth('admin', null)).send({ number: 1, description: 'Terraza', capacity: 4 })
        expect(res.status).toBe(201)
        expect(res.body).toMatchObject({ number: 1, capacity: 4, status: 'libre', restaurantId: 'r1' })
        tableId = res.body.id

        for (const role of ['manager', 'camarero', 'cocinero', 'cliente']) {
            expect((await request(app).post(BASE).set(auth(role)).send({ number: 2, capacity: 2 })).status).toBe(403)
        }
    })

    it('rechaza un número repetido con 409 y datos inválidos con 400', async () => {
        expect((await request(app).post(BASE).set(auth('admin', null)).send({ number: 1, capacity: 2 })).status).toBe(409)
        expect((await request(app).post(BASE).set(auth('admin', null)).send({ number: 3, capacity: 0 })).status).toBe(400)
    })

    it('camarero, gerente y admin listan las mesas; el cocinero no puede', async () => {
        for (const role of ['camarero', 'manager']) {
            const list = await request(app).get(BASE).set(auth(role))
            expect(list.status).toBe(200)
            expect(list.body).toHaveLength(1)
        }
        expect((await request(app).get(BASE).set(auth('admin', null))).status).toBe(200)
        expect((await request(app).get(BASE).set(auth('cocinero'))).status).toBe(403)
    })

    it('el personal solo accede a su propio restaurante', async () => {
        expect((await request(app).get(BASE).set(auth('camarero', 'r2'))).status).toBe(403)
        expect((await request(app).patch(`${BASE}/${tableId}/status`).set(auth('manager', 'r2')).send({ status: 'libre' })).status).toBe(403)
    })

    it('camarero y gerente cambian el estado; reservar devuelve un código y liberar lo borra', async () => {
        const reserved = await request(app).patch(`${BASE}/${tableId}/status`).set(auth('camarero')).send({ status: 'reservada' })
        expect(reserved.status).toBe(200)
        expect(reserved.body.reservationCode).toMatch(/^[A-Z2-9]{6}$/)

        const freed = await request(app).patch(`${BASE}/${tableId}/status`).set(auth('manager')).send({ status: 'libre' })
        expect(freed.body).toMatchObject({ status: 'libre', reservationCode: null })

        expect((await request(app).patch(`${BASE}/${tableId}/status`).set(auth('camarero')).send({ status: 'rota' })).status).toBe(400)
        expect((await request(app).patch(`${BASE}/${tableId}/status`).set(auth('cocinero')).send({ status: 'libre' })).status).toBe(403)
    })

    it('solo el admin edita y no existe el borrado', async () => {
        const put = await request(app).put(`${BASE}/${tableId}`).set(auth('admin', null)).send({ number: 1, description: 'Barra', capacity: 2 })
        expect(put.status).toBe(200)
        expect(put.body.description).toBe('Barra')
        expect((await request(app).put(`${BASE}/${tableId}`).set(auth('manager')).send({ number: 1, capacity: 2 })).status).toBe(403)
        expect((await request(app).delete(`${BASE}/${tableId}`).set(auth('admin', null))).status).toBe(404)
    })
})
