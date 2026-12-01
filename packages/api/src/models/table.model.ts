import { randomInt } from 'crypto'
import { InvalidTableStatusError, InvalidTableNumberError, InvalidTableCapacityError } from '@errors/DomainErrors.js'

const VALID_TABLE_STATUSES = ['libre', 'ocupada', 'reservada'] as const
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export type TableStatusType = typeof VALID_TABLE_STATUSES[number]

export interface Table {
    id: string
    number: number
    description: string | null
    capacity: number
    status: TableStatusType
    reservationCode: string | null
    occupiedBy: string | null
    restaurantId: string
    createdAt: string
    updatedAt: string
}

export type PublicTable = Omit<Table, 'reservationCode' | 'occupiedBy'>

export function normalizeTableStatus(value: string): TableStatusType {
    const normalized = String(value ?? '').toLowerCase().trim()
    if (!VALID_TABLE_STATUSES.includes(normalized as TableStatusType)) {
        throw new InvalidTableStatusError(`Estado de mesa inválido: ${value}. Debe ser uno de: ${VALID_TABLE_STATUSES.join(', ')}`)
    }
    return normalized as TableStatusType
}

export function validateTableProps(props: { number: number, description?: string | null, capacity: number }) {
    if (!Number.isInteger(props.number) || props.number < 1) throw new InvalidTableNumberError()
    if (!Number.isInteger(props.capacity) || props.capacity < 1) throw new InvalidTableCapacityError()
    const description = props.description?.trim() ? props.description.trim() : null
    return { number: props.number, description, capacity: props.capacity }
}

export function generateReservationCode(length = 6): string {
    let code = ''
    for (let i = 0; i < length; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
    return code
}

export function normalizeReservationCode(value: string): string {
    return typeof value === 'string' ? value.trim().toUpperCase() : ''
}

export function toPublicTable(table: Table): PublicTable {
    const { reservationCode, occupiedBy, ...publicTable } = table
    return publicTable
}
