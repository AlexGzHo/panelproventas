import { describe, expect, it } from 'vitest'
import { diasHasta, fechaCorta, sumarMeses } from './fechas'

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

describe('sumarMeses', () => {
  it('suma meses como Postgres', () => {
    expect(sumarMeses('2026-12-19', 1)).toBe('2027-01-19')
    expect(sumarMeses('2027-01-31', 1)).toBe('2027-02-28')
    expect(sumarMeses('2026-11-30', 3)).toBe('2027-02-28')
  })
})
