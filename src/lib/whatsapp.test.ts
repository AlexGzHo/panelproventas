import { describe, expect, it } from 'vitest'
import {
  enlaceWhatsApp,
  mensajeRecordatorio,
  normalizarTelefono,
} from './whatsapp'

describe('whatsapp', () => {
  it('agrega el código de Perú a celulares de 9 dígitos', () => {
    expect(normalizarTelefono('987 654 321')).toBe('51987654321')
    expect(normalizarTelefono('+51 987654321')).toBe('51987654321')
    expect(normalizarTelefono('123')).toBeNull()
  })

  it('arma el enlace con el mensaje codificado', () => {
    expect(enlaceWhatsApp('987654321', 'Hola Ana')).toBe(
      'https://wa.me/51987654321?text=Hola%20Ana'
    )
    expect(enlaceWhatsApp(null, 'x')).toBeNull()
  })

  it('redacta el recordatorio según los días que faltan', () => {
    expect(
      mensajeRecordatorio({
        cliente: 'Ana Torres',
        plataforma: 'Netflix',
        fechaFin: '22/12/2026',
        diasRestantes: 3,
      })
    ).toBe('Hola Ana, tu suscripción de Netflix vence el 22/12/2026. ¿Deseas renovarla?')
    expect(
      mensajeRecordatorio({
        cliente: 'Luis',
        plataforma: 'ChatGPT',
        fechaFin: '19/12/2026',
        diasRestantes: 0,
      })
    ).toContain('vence hoy')
  })
})
