import { describe, expect, it } from 'vitest'
import { limitesDeRango } from './rangos'

describe('limitesDeRango', () => {
  const hoy = '2026-03-15'
  it('calcula cada rango en fechas de Lima', () => {
    expect(limitesDeRango('mes', hoy)).toEqual({
      desde: '2026-03-01',
      hasta: hoy,
    })
    expect(limitesDeRango('mes_pasado', hoy)).toEqual({
      desde: '2026-02-01',
      hasta: '2026-02-28',
    })
    expect(limitesDeRango('3m', hoy)).toEqual({
      desde: '2026-01-01',
      hasta: hoy,
    })
    expect(limitesDeRango('12m', hoy)).toEqual({
      desde: '2025-04-01',
      hasta: hoy,
    })
    expect(limitesDeRango('anio', hoy)).toEqual({
      desde: '2026-01-01',
      hasta: hoy,
    })
  })
  it('el mes pasado de enero es diciembre del año anterior', () => {
    expect(limitesDeRango('mes_pasado', '2027-01-10')).toEqual({
      desde: '2026-12-01',
      hasta: '2026-12-31',
    })
  })
})
