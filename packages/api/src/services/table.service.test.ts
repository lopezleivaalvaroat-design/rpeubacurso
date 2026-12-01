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

    describe('changeStatus', () => {
        it('al reservar genera un código de reserva', async () => {
            const table = await service.create('r1', { number: 1, capacity: 2 })
            const reserved = await service.changeStatus('r1', table.id, 'Reservada')
            expect(reserved.status).toBe('reservada')
            expect(reserved.reservationCode).toMatch(/^[A-Z2-9]{6}$/)
        })

        it('mantiene el código si ya estaba reservada y genera códigos distintos entre mesas', async () => {
            const a = await service.create('r1', { number: 1, capacity: 2 })
            const b = await service.create('r1', { number: 2, capacity: 2 })
            const first = await service.changeStatus('r1', a.id, 'reservada')
            const again = await service.changeStatus('r1', a.id, 'reservada')
            const other = await service.changeStatus('r1', b.id, 'reservada')
            expect(again.reservationCode).toBe(first.reservationCode)
            expect(other.reservationCode).not.toBe(first.reservationCode)
        })

        it('al liberar borra el código y el ocupante', async () => {
            const table = await service.create('r1', { number: 1, capacity: 2 })
            await repo.save({ ...table, status: 'ocupada', occupiedBy: 'c1' })
            const freed = await service.changeStatus('r1', table.id, 'libre')
            expect(freed).toMatchObject({ status: 'libre', occupiedBy: null, reservationCode: null })
        })

        it('al ocupar desde el personal borra el código y no asigna cliente', async () => {
            const table = await service.create('r1', { number: 1, capacity: 2 })
            await service.changeStatus('r1', table.id, 'reservada')
            const occupied = await service.changeStatus('r1', table.id, 'ocupada')
            expect(occupied).toMatchObject({ status: 'ocupada', occupiedBy: null, reservationCode: null })
        })

        it('rechaza un estado inválido y una mesa de otro restaurante', async () => {
            const table = await service.create('r1', { number: 1, capacity: 2 })
            await expect(service.changeStatus('r1', table.id, 'rota')).rejects.toThrow('Estado de mesa inválido')
            await expect(service.changeStatus('r2', table.id, 'libre')).rejects.toThrow('Mesa no encontrada')
        })
    })

    describe('findAvailable', () => {
        it('devuelve solo mesas libres con capacidad suficiente, de menor a mayor capacidad', async () => {
            await service.create('r1', { number: 1, capacity: 6 })
            await service.create('r1', { number: 2, capacity: 2 })
            await service.create('r1', { number: 3, capacity: 4 })
            const busy = await service.create('r1', { number: 4, capacity: 4 })
            await service.changeStatus('r1', busy.id, 'reservada')
            const available = await service.findAvailable('r1', 3)
            expect(available.map(t => t.number)).toEqual([3, 1])
        })

        it('rechaza un número de personas inválido', async () => {
            await expect(service.findAvailable('r1', 0)).rejects.toThrow('capacidad')
            await expect(service.findAvailable('r1', Number.NaN)).rejects.toThrow('capacidad')
        })
    })

    describe('occupy', () => {
        it('ocupa una mesa libre a nombre del cliente', async () => {
            const table = await service.create('r1', { number: 1, capacity: 2 })
            const occupied = await service.occupy('r1', table.id, 'c1')
            expect(occupied).toMatchObject({ status: 'ocupada', occupiedBy: 'c1' })
        })

        it('falla si la mesa ya no está libre o está reservada', async () => {
            const table = await service.create('r1', { number: 1, capacity: 2 })
            await service.occupy('r1', table.id, 'c1')
            await expect(service.occupy('r1', table.id, 'c2')).rejects.toThrow('La mesa ya no está libre')

            const reserved = await service.create('r1', { number: 2, capacity: 2 })
            await service.changeStatus('r1', reserved.id, 'reservada')
            await expect(service.occupy('r1', reserved.id, 'c2')).rejects.toThrow('La mesa ya no está libre')
        })

        it('falla si la mesa es de otro restaurante', async () => {
            const table = await service.create('r1', { number: 1, capacity: 2 })
            await expect(service.occupy('r2', table.id, 'c1')).rejects.toThrow('Mesa no encontrada')
        })

        it('un cliente no puede tener dos mesas ocupadas', async () => {
            const a = await service.create('r1', { number: 1, capacity: 2 })
            const b = await service.create('r1', { number: 2, capacity: 2 })
            await service.occupy('r1', a.id, 'c1')
            await expect(service.occupy('r1', b.id, 'c1')).rejects.toThrow('Ya tienes una mesa ocupada')
        })

        it('puede ocupar otra mesa cuando el personal libera la anterior', async () => {
            const a = await service.create('r1', { number: 1, capacity: 2 })
            const b = await service.create('r1', { number: 2, capacity: 2 })
            await service.occupy('r1', a.id, 'c1')
            await service.changeStatus('r1', a.id, 'libre')
            await expect(service.occupy('r1', b.id, 'c1')).resolves.toMatchObject({ occupiedBy: 'c1' })
        })
    })

    describe('redeem', () => {
        it('asigna la mesa reservada al cliente que da el código, sin importar mayúsculas', async () => {
            const table = await service.create('r1', { number: 1, capacity: 4 })
            const reserved = await service.changeStatus('r1', table.id, 'reservada')
            const occupied = await service.redeem('r1', ` ${reserved.reservationCode!.toLowerCase()} `, 'c1')
            expect(occupied).toMatchObject({ id: table.id, status: 'ocupada', occupiedBy: 'c1', reservationCode: null })
        })

        it('el código es de un solo uso y es propio de cada restaurante', async () => {
            const table = await service.create('r1', { number: 1, capacity: 4 })
            const reserved = await service.changeStatus('r1', table.id, 'reservada')
            await expect(service.redeem('r2', reserved.reservationCode!, 'c1')).rejects.toThrow('Código de reserva no válido')
            await service.redeem('r1', reserved.reservationCode!, 'c1')
            await service.changeStatus('r1', table.id, 'libre')
            await expect(service.redeem('r1', reserved.reservationCode!, 'c2')).rejects.toThrow('Código de reserva no válido')
        })

        it('rechaza un código vacío o inexistente', async () => {
            await expect(service.redeem('r1', '', 'c1')).rejects.toThrow('Código de reserva no válido')
            await expect(service.redeem('r1', 'ZZZZZZ', 'c1')).rejects.toThrow('Código de reserva no válido')
        })

        it('un cliente con otra mesa ocupada no puede canjear una reserva', async () => {
            const a = await service.create('r1', { number: 1, capacity: 2 })
            const b = await service.create('r1', { number: 2, capacity: 2 })
            await service.occupy('r1', a.id, 'c1')
            const reserved = await service.changeStatus('r1', b.id, 'reservada')
            await expect(service.redeem('r1', reserved.reservationCode!, 'c1')).rejects.toThrow('Ya tienes una mesa ocupada')
        })
    })

    describe('lookupReservation', () => {
        it('devuelve la mesa reservada sin ocuparla', async () => {
            const table = await service.create('r1', { number: 1, capacity: 4 })
            const reserved = await service.changeStatus('r1', table.id, 'reservada')
            const found = await service.lookupReservation('r1', ` ${reserved.reservationCode!.toLowerCase()} `)
            expect(found).toMatchObject({ id: table.id, status: 'reservada' })
            expect((await repo.findById(table.id))?.status).toBe('reservada')
        })

        it('rechaza un código vacío, inexistente o de otro restaurante', async () => {
            const table = await service.create('r1', { number: 1, capacity: 4 })
            const reserved = await service.changeStatus('r1', table.id, 'reservada')
            await expect(service.lookupReservation('r1', '')).rejects.toThrow('Código de reserva no válido')
            await expect(service.lookupReservation('r1', 'ZZZZZZ')).rejects.toThrow('Código de reserva no válido')
            await expect(service.lookupReservation('r2', reserved.reservationCode!)).rejects.toThrow('Código de reserva no válido')
        })
    })

    describe('findMine', () => {
        it('devuelve la mesa que el cliente ocupa en ese restaurante y falla si no la tiene', async () => {
            const table = await service.create('r1', { number: 1, capacity: 2 })
            await expect(service.findMine('r1', 'c1')).rejects.toThrow('Mesa no encontrada')
            await service.occupy('r1', table.id, 'c1')
            expect((await service.findMine('r1', 'c1')).id).toBe(table.id)
            await expect(service.findMine('r2', 'c1')).rejects.toThrow('Mesa no encontrada')
        })
    })
})
