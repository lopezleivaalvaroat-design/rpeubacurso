import { describe, it, expect, beforeEach } from 'vitest'
import { TableService } from './table.service.js'
import { MockTableRepository } from '@repositories/mocks/MockTableRepository.js'

describe('TableService', () => {
    let repo: MockTableRepository
    let service: TableService

    beforeEach(() => {
        repo = new MockTableRepository()
        service = new TableService(repo)
    })

    describe('create', () => {
        it('crea una mesa libre, sin código ni ocupante', async () => {
            const table = await service.create('r1', { number: 1, description: 'Terraza', capacity: 4 })
            expect(table).toMatchObject({ status: 'libre', restaurantId: 'r1', reservationCode: null, occupiedBy: null })
            expect(await repo.findById(table.id)).not.toBeNull()
        })

        it('rechaza un número repetido en el mismo restaurante pero no en otro', async () => {
            await service.create('r1', { number: 1, capacity: 2 })
            await expect(service.create('r1', { number: 1, capacity: 4 })).rejects.toThrow('Ya existe una mesa')
            await expect(service.create('r2', { number: 1, capacity: 2 })).resolves.toBeDefined()
        })

        it('valida el número y la capacidad', async () => {
            await expect(service.create('r1', { number: 1, capacity: 0 })).rejects.toThrow('capacidad')
            await expect(service.create('r1', { number: 0, capacity: 2 })).rejects.toThrow('número de mesa')
        })
    })

    describe('update', () => {
        it('actualiza número, descripción y capacidad sin tocar el estado', async () => {
            const table = await service.create('r1', { number: 1, capacity: 2 })
            const updated = await service.update('r1', table.id, { number: 5, description: 'Barra', capacity: 3 })
            expect(updated).toMatchObject({ number: 5, description: 'Barra', capacity: 3, status: 'libre' })
        })

        it('lanza TableNotFoundError si la mesa es de otro restaurante', async () => {
            const table = await service.create('r1', { number: 1, capacity: 2 })
            await expect(service.update('r2', table.id, { number: 1, capacity: 2 })).rejects.toThrow('Mesa no encontrada')
        })
    })

    describe('findByRestaurantId', () => {
        it('lista solo las mesas del restaurante, ordenadas por número', async () => {
            await service.create('r1', { number: 2, capacity: 2 })
            await service.create('r1', { number: 1, capacity: 2 })
            await service.create('r2', { number: 1, capacity: 2 })
            const tables = await service.findByRestaurantId('r1')
            expect(tables.map(t => t.number)).toEqual([1, 2])
        })
    })
})
