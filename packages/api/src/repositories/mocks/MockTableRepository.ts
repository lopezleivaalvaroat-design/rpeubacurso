import type { TableRepository } from '@repositories/table.repository.js'
import type { Table } from '@models/table.model.js'
import { DuplicatedTableNumberError } from '@errors/DomainErrors.js'

export class MockTableRepository implements TableRepository {
    private tables: Map<string, Table> = new Map()

    async findById(id: string): Promise<Table | null> {
        return this.tables.get(id) || null
    }

    async findByRestaurantId(restaurantId: string): Promise<Table[]> {
        return Array.from(this.tables.values())
            .filter(t => t.restaurantId === restaurantId)
            .sort((a, b) => a.number - b.number)
    }

    async findAvailable(restaurantId: string, people: number): Promise<Table[]> {
        return (await this.findByRestaurantId(restaurantId))
            .filter(t => t.status === 'libre' && t.capacity >= people)
            .sort((a, b) => a.capacity - b.capacity || a.number - b.number)
    }

    async findByReservationCode(restaurantId: string, code: string): Promise<Table | null> {
        return Array.from(this.tables.values())
            .find(t => t.restaurantId === restaurantId && t.reservationCode === code) || null
    }

    async findOccupiedByClient(clientId: string): Promise<Table | null> {
        return Array.from(this.tables.values())
            .find(t => t.occupiedBy === clientId && t.status === 'ocupada') || null
    }

    async save(table: Table): Promise<void> {
        const duplicated = Array.from(this.tables.values())
            .some(t => t.id !== table.id && t.restaurantId === table.restaurantId && t.number === table.number)
        if (duplicated) throw new DuplicatedTableNumberError()
        this.tables.set(table.id, table)
    }

    async occupyIfStatus(id: string, expected: 'libre' | 'reservada', clientId: string, updatedAt: string): Promise<boolean> {
        const table = this.tables.get(id)
        if (!table || table.status !== expected) return false
        this.tables.set(id, { ...table, status: 'ocupada', occupiedBy: clientId, reservationCode: null, updatedAt })
        return true
    }
}
