import { describe, it, expect, beforeAll } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET = 'test-secret'

const auth = (role: string, id = `u-${role}`) =>
    ({ Authorization: `Bearer ${jwt.sign({ id, role, restaurantId: role === 'cliente' ? null : 'r1' }, 'test-secret')}` })
const BASE = '/api/v1/restaurants/r1/tables'
const AVAILABLE = '/api/v1/public/restaurants/r1/tables/available'

describe('rutas de mesas para el cliente', () => {
    let app: any
    const ids: Record<number, string> = {}
    let code = ''

    beforeAll(async () => {
        const { dbConfig } = await import('@config/database.js')
        await dbConfig.initialize()
        const now = new Date().toISOString()
        await dbConfig.run(
            'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            ['r1', 'La Trattoria', 'Calle Mayor 10', 'info@trattoria.com', '+34 612345678', 'Carlos', 'García', now, now]
        )
        app = (await import('../app.js')).default
        for (const [number, capacity] of [[11, 2], [12, 4], [13, 6], [14, 4]] as const) {
            ids[number] = (await request(app).post(BASE).set(auth('admin')).send({ number, capacity })).body.id
        }
        code = (await request(app).patch(`${BASE}/${ids[13]}/status`).set(auth('camarero')).send({ status: 'reservada' })).body.reservationCode
    })

    it('lista sin token solo las libres con capacidad suficiente y sin datos internos', async () => {
        const res = await request(app).get(`${AVAILABLE}?people=3`)
        expect(res.status).toBe(200)
        expect(res.body.map((t: any) => t.number)).toEqual([12, 14])
        expect(res.body[0]).not.toHaveProperty('reservationCode')
        expect(res.body[0]).not.toHaveProperty('occupiedBy')
    })

    it('lista sin token todas las mesas con su estado y sin datos internos', async () => {
        const res = await request(app).get(`/api/v1/public/restaurants/r1/tables`)
        expect(res.status).toBe(200)
        expect(res.body.map((t: any) => [t.number, t.status])).toEqual([[11, 'libre'], [12, 'libre'], [13, 'reservada'], [14, 'libre']])
        expect(res.body[2]).not.toHaveProperty('reservationCode')
        expect(res.body[2]).not.toHaveProperty('occupiedBy')
    })

    it('responde 400 si people no es un entero positivo', async () => {
        expect((await request(app).get(`${AVAILABLE}?people=abc`)).status).toBe(400)
        expect((await request(app).get(AVAILABLE)).status).toBe(400)
    })

    it('solo un cliente autenticado puede ocupar una mesa', async () => {
        expect((await request(app).post(`${BASE}/${ids[12]}/occupy`)).status).toBe(401)
        expect((await request(app).post(`${BASE}/${ids[12]}/occupy`).set(auth('camarero'))).status).toBe(403)
    })

    it('el cliente ocupa una mesa libre; después recibe 409 al repetir, al ocupar otra o si la mesa es de otro', async () => {
        const first = await request(app).post(`${BASE}/${ids[12]}/occupy`).set(auth('cliente', 'c1'))
        expect(first.status).toBe(200)
        expect(first.body.status).toBe('ocupada')
        expect(first.body).not.toHaveProperty('occupiedBy')

        expect((await request(app).post(`${BASE}/${ids[12]}/occupy`).set(auth('cliente', 'c2'))).status).toBe(409)
        const second = await request(app).post(`${BASE}/${ids[14]}/occupy`).set(auth('cliente', 'c1'))
        expect(second.status).toBe(409)
        expect(second.body.error).toBe('ClientAlreadyHasTableError')
        expect((await request(app).get(`${AVAILABLE}?people=3`)).body.map((t: any) => t.number)).toEqual([14])
    })

    it('mi mesa devuelve la del cliente y 404 si no tiene', async () => {
        const mine = await request(app).get(`${BASE}/mine`).set(auth('cliente', 'c1'))
        expect(mine.status).toBe(200)
        expect(mine.body.number).toBe(12)
        expect((await request(app).get(`${BASE}/mine`).set(auth('cliente', 'c9'))).status).toBe(404)
    })

    it('el cliente comprueba un código de reserva sin ocupar la mesa', async () => {
        const ok = await request(app).post(`${BASE}/reservation`).set(auth('cliente', 'c3')).send({ reservationCode: code.toLowerCase() })
        expect(ok.status).toBe(200)
        expect(ok.body).toMatchObject({ number: 13, status: 'reservada' })
        expect(ok.body).not.toHaveProperty('reservationCode')

        expect((await request(app).post(`${BASE}/reservation`).set(auth('cliente', 'c3')).send({ reservationCode: 'ZZZZZZ' })).status).toBe(404)
        expect((await request(app).post(`${BASE}/reservation`).set(auth('camarero')).send({ reservationCode: code })).status).toBe(403)
    })

    it('el cliente con reserva canjea el código y la mesa pasa a ocupada', async () => {
        const wrong = await request(app).post(`${BASE}/redeem`).set(auth('cliente', 'c3')).send({ reservationCode: 'ZZZZZZ' })
        expect(wrong.status).toBe(404)

        const ok = await request(app).post(`${BASE}/redeem`).set(auth('cliente', 'c3')).send({ reservationCode: code.toLowerCase() })
        expect(ok.status).toBe(200)
        expect(ok.body).toMatchObject({ number: 13, status: 'ocupada' })

        expect((await request(app).post(`${BASE}/redeem`).set(auth('cliente', 'c4')).send({ reservationCode: code })).status).toBe(404)
        expect((await request(app).post(`${BASE}/redeem`).set(auth('camarero')).send({ reservationCode: code })).status).toBe(403)
    })

    it('responde 404 si la mesa no existe', async () => {
        expect((await request(app).post(`${BASE}/no-existe/occupy`).set(auth('cliente', 'c5'))).status).toBe(404)
    })
})
