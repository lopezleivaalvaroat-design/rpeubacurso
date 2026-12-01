import { describe, it, expect } from 'vitest'
import { normalizeTableStatus, validateTableProps, generateReservationCode, normalizeReservationCode } from '@models/table.model.js'

describe('normalizeTableStatus', () => {
    it('acepta estados válidos sin importar mayúsculas ni espacios', () => {
        expect(normalizeTableStatus(' Libre ')).toBe('libre')
    })

    it('rechaza estados desconocidos', () => {
        expect(() => normalizeTableStatus('rota')).toThrow('Estado de mesa inválido')
    })
})

describe('validateTableProps', () => {
    it('devuelve los datos normalizados', () => {
        expect(validateTableProps({ number: 3, description: '  Terraza ', capacity: 4 }))
            .toEqual({ number: 3, description: 'Terraza', capacity: 4 })
    })

    it('convierte la descripción vacía en null', () => {
        expect(validateTableProps({ number: 1, description: '  ', capacity: 2 }).description).toBeNull()
    })

    it('rechaza un número de mesa no entero o menor que 1', () => {
        expect(() => validateTableProps({ number: 0, capacity: 2 })).toThrow('número de mesa')
        expect(() => validateTableProps({ number: 1.5, capacity: 2 })).toThrow('número de mesa')
    })

    it('rechaza una capacidad no entera o menor que 1', () => {
        expect(() => validateTableProps({ number: 1, capacity: 0 })).toThrow('capacidad')
        expect(() => validateTableProps({ number: 1, capacity: 'x' as any })).toThrow('capacidad')
    })
})

describe('códigos de reserva', () => {
    it('genera 6 caracteres sin letras ni números ambiguos', () => {
        for (let i = 0; i < 50; i++) {
            expect(generateReservationCode()).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/)
        }
    })

    it('normaliza el código escrito por el cliente', () => {
        expect(normalizeReservationCode('  k7m2qx ')).toBe('K7M2QX')
    })

    it('un código vacío o que no es texto devuelve cadena vacía', () => {
        expect(normalizeReservationCode('   ')).toBe('')
        expect(normalizeReservationCode(undefined as any)).toBe('')
    })
})
