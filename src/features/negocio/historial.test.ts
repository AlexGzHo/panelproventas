import { describe, expect, it } from 'vitest'
import { formatoMoneda } from '@/lib/formato'
import { describirCambio } from './historial'

describe('historial', () => {
  it('describe una edición sin mostrar secretos', () => {
    expect(
      describirCambio(
        {
          tabla: 'cuentas',
          accion: 'editar',
          resumen: 'netflix@correo.com',
          cambios: { contrasena: 'cambiada', costo: [10, 12.5] },
        },
        String
      )
    ).toEqual({
      titulo: 'cambió Cuenta «netflix@correo.com»',
      detalle: `contraseña cambiada · costo: ${formatoMoneda(10)} → ${formatoMoneda(12.5)}`,
    })
  })

  it('describe archivar y restaurar', () => {
    expect(
      describirCambio(
        {
          tabla: 'clientes',
          accion: 'archivar',
          resumen: 'Ana',
          cambios: null,
        },
        String
      ).titulo
    ).toBe('mandó a la papelera Cliente «Ana»')
  })

  it('muestra nombres, no identificadores, al cambiar el vendedor', () => {
    const nombres: Record<string, string> = { a: 'Alex', b: 'Liz' }
    expect(
      describirCambio(
        {
          tabla: 'suscripciones',
          accion: 'editar',
          resumen: 'Venta a Ana',
          cambios: { vendido_por: ['a', 'b'] },
        },
        (id) => nombres[id]
      ).detalle
    ).toBe('vendido por: Alex → Liz')
  })
})
