import { randomUUID } from 'crypto'
import type { Table } from '@models/table.model.js'
import { validateTableProps, normalizeTableStatus, generateReservationCode } from '@models/table.model.js'
import type { TableRepository } from '@repositories/table.repository.js'
import { TableNotFoundError, InvalidTableCapacityError } from '@errors/DomainErrors.js'

export interface CreateTableDTO {
    number: number
    description?: string | null
    capacity: number
}

export class TableService {
    constructor(private readonly tableRepository: TableRepository) {}

    async create(restaurantId: string, dto: CreateTableDTO): Promise<Table> {
        const now = new Date().toISOString()
        const table: Table = {
            id: randomUUID(),
            ...validateTableProps(dto),
            status: 'libre',
            reservationCode: null,
            occupiedBy: null,
            restaurantId,
            createdAt: now,
            updatedAt: now
        }
        await this.tableRepository.save(table)
        return table
    }

    async update(restaurantId: string, id: string, dto: CreateTableDTO): Promise<Table> {
        const existing = await this.getOwned(restaurantId, id)
        const updated: Table = { ...existing, ...validateTableProps(dto), updatedAt: new Date().toISOString() }
        await this.tableRepository.save(updated)
        return updated
    }

    async findByRestaurantId(restaurantId: string): Promise<Table[]> {
        return this.tableRepository.findByRestaurantId(restaurantId)
    }

    async changeStatus(restaurantId: string, id: string, status: string): Promise<Table> {
        const existing = await this.getOwned(restaurantId, id)
        const newStatus = normalizeTableStatus(status)
        const updated: Table = {
            ...existing,
            status: newStatus,
            reservationCode: newStatus === 'reservada'
                ? existing.reservationCode ?? await this.generateUniqueCode(restaurantId)
                : null,
            occupiedBy: newStatus === 'ocupada' && existing.status === 'ocupada' ? existing.occupiedBy : null,
            updatedAt: new Date().toISOString()
        }
        await this.tableRepository.save(updated)
        return updated
    }

    async findAvailable(restaurantId: string, people: number): Promise<Table[]> {
        if (!Number.isInteger(people) || people < 1) throw new InvalidTableCapacityError()
        return this.tableRepository.findAvailable(restaurantId, people)
    }

    private async generateUniqueCode(restaurantId: string): Promise<string> {
        for (let attempt = 0; attempt < 10; attempt++) {
            const code = generateReservationCode()
            if (!(await this.tableRepository.findByReservationCode(restaurantId, code))) return code
        }
        throw new Error('No se pudo generar un código de reserva único')
    }

    private async getOwned(restaurantId: string, id: string): Promise<Table> {
        const table = await this.tableRepository.findById(id)
        if (!table || table.restaurantId !== restaurantId) {
            throw new TableNotFoundError()
        }
        return table
    }
}
