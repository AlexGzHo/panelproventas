import { describe, expect, it } from 'vitest'
import { diasHasta, fechaCorta } from './fechas'

describe('fechas de vencimiento', () => {
  it('cuenta los días entre dos fechas', () => {
    expect(diasHasta('2026-12-22', '2026-12-19')).toBe(3)
    expect(diasHasta('2026-12-18', '2026-12-19')).toBe(-1)
    expect(diasHasta('2026-12-19', '2026-12-19')).toBe(0)
  })

  it('muestra la fecha sin correrla un día', () => {
    expect(fechaCorta('2027-01-05')).toBe('05/01/2027')
  })
})
