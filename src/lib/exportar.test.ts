import { describe, expect, it } from 'vitest'
import { aCsv } from './exportar'

describe('aCsv', () => {
  it('pone BOM, títulos y comillas solo donde hace falta', () => {
    const csv = aCsv(
      [
        { cliente: 'Ana, Torres', monto: 25.5 },
        { cliente: 'Dice "hola"', monto: null },
      ],
      [
        { titulo: 'Cliente', valor: (f) => f.cliente },
        { titulo: 'Monto', valor: (f) => f.monto },
      ]
    )
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Cliente,Monto',
      '"Ana, Torres",25.5',
      '"Dice ""hola""",',
    ])
  })
})
