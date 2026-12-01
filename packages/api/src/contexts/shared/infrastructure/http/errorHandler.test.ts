import { describe, it, expect, vi } from 'vitest'
import { errorHandler } from './errorHandler.js'
import {
    TableNotFoundError, ReservationNotFoundError, TableNotAvailableError, DuplicatedTableNumberError,
    ClientAlreadyHasTableError, TableNotAssignedError, InvalidTableStatusError
} from '@errors/DomainErrors.js'

function runHandler(err: Error) {
    const res: any = { status: vi.fn().mockReturnThis(), json: vi.fn() }
    errorHandler(err, {} as any, res, vi.fn())
    return res
}

describe('errorHandler (mesas)', () => {
    it('responde 404 si la mesa o la reserva no existen', () => {
        expect(runHandler(new TableNotFoundError()).status).toHaveBeenCalledWith(404)
        expect(runHandler(new ReservationNotFoundError()).status).toHaveBeenCalledWith(404)
    })

    it('responde 409 ante conflictos', () => {
        for (const err of [new TableNotAvailableError(), new DuplicatedTableNumberError(), new ClientAlreadyHasTableError(), new TableNotAssignedError()]) {
            expect(runHandler(err).status).toHaveBeenCalledWith(409)
        }
    })

    it('responde 400 para un estado inválido', () => {
        expect(runHandler(new InvalidTableStatusError()).status).toHaveBeenCalledWith(400)
    })
})
