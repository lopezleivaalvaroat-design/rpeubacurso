import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { Database } from '@config/database.js'
import { SqliteTableRepository } from './table.repository.js'
import type { Table } from '@models/table.model.js'

const now = new Date().toISOString()
const makeTable = (id: string, number: number, capacity: number, status: Table['status'] = 'libre', extra: Partial<Table> = {}): Table =>
    ({ id, number, description: null, capacity, status, reservationCode: null, occupiedBy: null, restaurantId: 'r1', createdAt: now, updatedAt: now, ...extra })

describe('SqliteTableRepository (Integration)', () => {
    let db: Database
    let repo: SqliteTableRepository

    beforeAll(async () => {
        process.env.NODE_ENV = 'test'
        db = new Database()
        await db.initialize()
        repo = new SqliteTableRepository(db)
        await db.run(
            'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            ['r1', 'La Trattoria', 'Calle Mayor 10', 'info@trattoria.com', '+34 612345678', 'Carlos', 'García', now, now]
        )
    })

    afterAll(async () => {
        await db.close()
    })

    it('guarda y recupera una mesa por id', async () => {
        await repo.save(makeTable('t1', 1, 2))
        const found = await repo.findById('t1')
        expect(found?.number).toBe(1)
        expect(found?.status).toBe('libre')
        expect(found?.reservationCode).toBeNull()
    })

    it('actualiza una mesa existente, incluidos código de reserva y ocupante', async () => {
        await repo.save({ ...makeTable('t1', 1, 6), description: 'Terraza', status: 'reservada', reservationCode: 'K7M2QX' })
        const found = await repo.findById('t1')
        expect(found).toMatchObject({ capacity: 6, description: 'Terraza', status: 'reservada', reservationCode: 'K7M2QX' })
    })

    it('lista las mesas del restaurante ordenadas por número', async () => {
        await repo.save(makeTable('t3', 3, 4))
        await repo.save(makeTable('t2', 2, 4, 'ocupada', { occupiedBy: 'c1' }))
        const tables = await repo.findByRestaurantId('r1')
        expect(tables.map(t => t.number)).toEqual([1, 2, 3])
    })

    it('rechaza un número de mesa repetido en el mismo restaurante', async () => {
        await expect(repo.save(makeTable('t9', 3, 2))).rejects.toThrow('Ya existe una mesa con ese número')
    })

    it('devuelve solo mesas libres con capacidad suficiente, de menor a mayor capacidad', async () => {
        await repo.save(makeTable('t4', 4, 8))
        const available = await repo.findAvailable('r1', 3)
        expect(available.map(t => t.id)).toEqual(['t3', 't4'])
    })

    it('busca por código de reserva dentro del restaurante', async () => {
        expect((await repo.findByReservationCode('r1', 'K7M2QX'))?.id).toBe('t1')
        expect(await repo.findByReservationCode('r1', 'NOEXISTE')).toBeNull()
        expect(await repo.findByReservationCode('r2', 'K7M2QX')).toBeNull()
    })

    it('encuentra la mesa ocupada por un cliente', async () => {
        expect((await repo.findOccupiedByClient('c1'))?.id).toBe('t2')
        expect(await repo.findOccupiedByClient('otro')).toBeNull()
    })

    it('ocupa una mesa solo si está en el estado esperado y borra el código', async () => {
        expect(await repo.occupyIfStatus('t3', 'libre', 'c2', now)).toBe(true)
        expect(await repo.occupyIfStatus('t3', 'libre', 'c3', now)).toBe(false)
        expect(await repo.occupyIfStatus('t1', 'reservada', 'c4', now)).toBe(true)
        const t1 = await repo.findById('t1')
        expect(t1).toMatchObject({ status: 'ocupada', occupiedBy: 'c4', reservationCode: null })
    })
})
