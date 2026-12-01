import { Database } from '@config/database.js'
import type { Table } from '@models/table.model.js'
import { normalizeTableStatus } from '@models/table.model.js'
import { DuplicatedTableNumberError } from '@errors/DomainErrors.js'

const SELECT_TABLE = 'SELECT id, number, description, capacity, status, reservation_code as reservationCode, occupied_by as occupiedBy, restaurant_id as restaurantId, created_at as createdAt, updated_at as updatedAt FROM tables'

export interface TableRepository {
    findById(id: string): Promise<Table | null>
    findByRestaurantId(restaurantId: string): Promise<Table[]>
    findAvailable(restaurantId: string, people: number): Promise<Table[]>
    findByReservationCode(restaurantId: string, code: string): Promise<Table | null>
    findOccupiedByClient(clientId: string): Promise<Table | null>
    save(table: Table): Promise<void>
    occupyIfStatus(id: string, expected: 'libre' | 'reservada', clientId: string, updatedAt: string): Promise<boolean>
}

export class SqliteTableRepository implements TableRepository {
    constructor(private db: Database) {}

    async findById(id: string): Promise<Table | null> {
        const row = await this.db.get<Table>(`${SELECT_TABLE} WHERE id = ?`, [id])
        return row ? this.mapRow(row) : null
    }

    async findByRestaurantId(restaurantId: string): Promise<Table[]> {
        const rows = await this.db.all<Table>(`${SELECT_TABLE} WHERE restaurant_id = ? ORDER BY number ASC`, [restaurantId])
        return rows.map(row => this.mapRow(row))
    }

    async findAvailable(restaurantId: string, people: number): Promise<Table[]> {
        const rows = await this.db.all<Table>(
            `${SELECT_TABLE} WHERE restaurant_id = ? AND status = 'libre' AND capacity >= ? ORDER BY capacity ASC, number ASC`,
            [restaurantId, people]
        )
        return rows.map(row => this.mapRow(row))
    }

    async findByReservationCode(restaurantId: string, code: string): Promise<Table | null> {
        const row = await this.db.get<Table>(`${SELECT_TABLE} WHERE restaurant_id = ? AND reservation_code = ?`, [restaurantId, code])
        return row ? this.mapRow(row) : null
    }

    async findOccupiedByClient(clientId: string): Promise<Table | null> {
        const row = await this.db.get<Table>(`${SELECT_TABLE} WHERE occupied_by = ? AND status = 'ocupada'`, [clientId])
        return row ? this.mapRow(row) : null
    }

    async save(table: Table): Promise<void> {
        try {
            const existing = await this.findById(table.id)
            if (existing) {
                await this.db.run(
                    'UPDATE tables SET number = ?, description = ?, capacity = ?, status = ?, reservation_code = ?, occupied_by = ?, updated_at = ? WHERE id = ?',
                    [table.number, table.description, table.capacity, table.status, table.reservationCode, table.occupiedBy, table.updatedAt, table.id]
                )
            } else {
                await this.db.run(
                    'INSERT INTO tables (id, number, description, capacity, status, reservation_code, occupied_by, restaurant_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                    [table.id, table.number, table.description, table.capacity, table.status, table.reservationCode, table.occupiedBy, table.restaurantId, table.createdAt, table.updatedAt]
                )
            }
        } catch (error: any) {
            if (error?.code === 'SQLITE_CONSTRAINT') throw new DuplicatedTableNumberError()
            throw error
        }
    }

    async occupyIfStatus(id: string, expected: 'libre' | 'reservada', clientId: string, updatedAt: string): Promise<boolean> {
        const result = await this.db.run(
            "UPDATE tables SET status = 'ocupada', occupied_by = ?, reservation_code = NULL, updated_at = ? WHERE id = ? AND status = ?",
            [clientId, updatedAt, id, expected]
        )
        return result.changes === 1
    }

    private mapRow(row: Table): Table {
        return { ...row, status: normalizeTableStatus(row.status) }
    }
}
