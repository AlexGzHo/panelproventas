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
    ).toBe(
      'Hola Ana, tu suscripción de Netflix vence el 22/12/2026. ¿Deseas renovarla?'
    )
    expect(
      mensajeRecordatorio({
        cliente: 'Luis',
        plataforma: 'ChatGPT',
        fechaFin: '19/12/2026',
        diasRestantes: 0,
      })
    ).toContain('vence hoy')
  })

  it('incluye precio y forma de pago, y respeta una plantilla propia', () => {
    expect(
      mensajeRecordatorio({
        cliente: 'Ana',
        plataforma: 'Netflix',
        fechaFin: '22/12/2026',
        diasRestantes: 3,
        precio: 'S/ 25.00',
        pago: 'Yape o Plin al 987 654 321',
      })
    ).toBe(
      'Hola Ana, tu suscripción de Netflix vence el 22/12/2026. Renovarla cuesta S/ 25.00. Puedes pagar por Yape o Plin al 987 654 321. ¿Deseas renovarla?'
    )
    expect(
      mensajeRecordatorio({
        cliente: 'Luis Pérez',
        plataforma: 'ChatGPT',
        fechaFin: '10/12/2026',
        diasRestantes: -2,
        precio: 'S/ 20.00',
        plantilla: '{nombre}: {plataforma} {vence} ({precio}) {pago}',
      })
    ).toBe('Luis: ChatGPT venció el 10/12/2026 (S/ 20.00)')
  })
})
