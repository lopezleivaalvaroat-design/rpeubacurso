import { describe, it, expect, beforeEach } from 'vitest'
import { OrderService } from './order.service.js'
import type { CreateOrderRequest } from './order.service.js'
import { MockOrderRepository } from '@repositories/mocks/MockOrderRepository.js'
import { MockTableRepository } from '@repositories/mocks/MockTableRepository.js'
import type { Order } from '@models/order.model.js'
import { OrderNotFoundError, InvalidOrderStatusError } from '@errors/DomainErrors.js'

describe('OrderService.updateItemStatus', () => {
    let repo: MockOrderRepository
    let tableRepo: MockTableRepository
    let service: OrderService
    let testOrder: Order

    beforeEach(async () => {
        repo = new MockOrderRepository()
        tableRepo = new MockTableRepository()
        service = new OrderService(repo, tableRepo)

        testOrder = {
            id: 'order-1',
            restaurantId: 'rest-1',
            tableId: null,
            clientId: null,
            createdAt: new Date(),
            items: [
                { id: 'item-1', dishId: 'dish-1', quantity: 1, notes: null, status: 'pendiente' }
            ]
        }
        await repo.create(testOrder)
    })

    it('should update the status of an item successfully', async () => {
        await service.updateItemStatus('order-1', 'item-1', 'preparando')
        const updatedItem = testOrder.items[0]!
        expect(updatedItem.status).toBe('preparando')
    })

    it('should throw an error if the order does not exist', async () => {
        await expect(service.updateItemStatus('order-bad', 'item-1', 'preparando'))
            .rejects.toThrow(OrderNotFoundError)
    })

    it('should throw an error if the item does not exist inside the order', async () => {
        await expect(service.updateItemStatus('order-1', 'item-bad', 'preparando'))
            .rejects.toThrow(OrderNotFoundError)
    })

    it('should throw DomainError if status is invalid', async () => {
        await expect(service.updateItemStatus('order-1', 'item-1', 'invalid-status'))
            .rejects.toThrow(InvalidOrderStatusError)
    })

    const makeRequest = (overrides: Partial<CreateOrderRequest> = {}): CreateOrderRequest =>
        ({ restaurantId: 'r1', tableId: null, clientId: 'c1', items: [{ dishId: 'dish-1', quantity: 1, notes: null }], ...overrides })

    describe('validación de la mesa', () => {
        const baseTable = {
            id: 't1', number: 1, description: null, capacity: 4, status: 'ocupada' as const,
            reservationCode: null, occupiedBy: 'c1', restaurantId: 'r1',
            createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z'
        }

        it('acepta el pedido si la mesa está ocupada por ese cliente', async () => {
            await tableRepo.save(baseTable)
            const order = await service.create(makeRequest({ tableId: 't1', clientId: 'c1' }))
            expect(order.tableId).toBe('t1')
        })

        it('rechaza una mesa inexistente o de otro restaurante', async () => {
            await expect(service.create(makeRequest({ tableId: 'nope', clientId: 'c1' }))).rejects.toThrow('Mesa no encontrada')
            await tableRepo.save({ ...baseTable, restaurantId: 'r2' })
            await expect(service.create(makeRequest({ tableId: 't1', clientId: 'c1' }))).rejects.toThrow('Mesa no encontrada')
        })

        it('rechaza una mesa que no está ocupada por ese cliente', async () => {
            await tableRepo.save({ ...baseTable, occupiedBy: 'otro' })
            await expect(service.create(makeRequest({ tableId: 't1', clientId: 'c1' }))).rejects.toThrow('no está asignada')
            await tableRepo.save({ ...baseTable, status: 'libre', occupiedBy: null })
            await expect(service.create(makeRequest({ tableId: 't1', clientId: 'c1' }))).rejects.toThrow('no está asignada')
        })

        it('no valida nada si el pedido no lleva mesa', async () => {
            await expect(service.create(makeRequest({ tableId: null }))).resolves.toBeDefined()
        })
    })
})
