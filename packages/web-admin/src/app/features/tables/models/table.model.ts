export type TableStatus = 'libre' | 'ocupada' | 'reservada'

export interface Table {
  id: string
  number: number
  description: string | null
  capacity: number
  status: TableStatus
  reservationCode: string | null
  occupiedBy: string | null
  restaurantId: string
  createdAt: string
  updatedAt: string
}

export interface TableDto {
  number: number
  description: string | null
  capacity: number
}
