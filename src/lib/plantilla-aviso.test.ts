import { describe, expect, it } from 'vitest'
import originalBot from '../../supabase/functions/_shared/plantilla.ts?raw'
import {
  PLANTILLA_FABRICA,
  enlaceWhatsAppAviso,
  renderizarAviso,
  textoDias,
} from './plantilla-aviso'
import copiaPanel from './plantilla-aviso.ts?raw'

const base = {
  cliente: 'Carla Ruiz',
  plataforma: 'Netflix',
  fechaFin: '2026-12-23',
  dias: 3,
  precio: 15,
  pago: 'Yape al 999 888 777',
  vendedor: 'Vero Streaming',
}

describe('plantilla de avisos', () => {
  it('es la misma que usa el bot', () => {
    const sinCabecera = (fuente: string) =>
      fuente.split('\n').slice(3).join('\n')
    expect(sinCabecera(copiaPanel)).toBe(sinCabecera(originalBot))
  })

  it('arma la plantilla de fábrica', () => {
    expect(renderizarAviso(PLANTILLA_FABRICA, base)).toBe(
      'Hola Carla 👋\nTu Netflix vence el 23/12/2026 (te quedan 3 días) ⏳\nRenueva ahora por S/ 15.00 con Yape al 999 888 777 y sigue sin cortes 🎬\n— Vero Streaming'
    )
  })

  it('dice los días en palabras', () => {
    expect(textoDias(1)).toBe('te queda 1 día')
    expect(textoDias(0)).toBe('es hoy')
    expect(textoDias(-2)).toBe('venció hace 2 días')
  })

  it('quita lo que falta sin dejar huecos', () => {
    const texto = renderizarAviso(PLANTILLA_FABRICA, {
      ...base,
      precio: null,
      pago: '',
      vendedor: '',
    })
    expect(texto).toBe(
      'Hola Carla 👋\nTu Netflix vence el 23/12/2026 (te quedan 3 días) ⏳\nRenueva ahora con Yape o Plin y sigue sin cortes 🎬'
    )
  })

  it('acepta los campos antiguos y plantillas propias', () => {
    expect(
      renderizarAviso('Hola {nombre}, tu {plataforma} {vence} 🙌', {
        ...base,
        dias: 0,
      })
    ).toBe('Hola Carla, tu Netflix vence hoy 🙌')
    expect(renderizarAviso('', base)).toContain('Hola Carla 👋')
  })

  it('arma el enlace de WhatsApp', () => {
    expect(enlaceWhatsAppAviso('987 654 321', 'hola')).toBe(
      'https://wa.me/51987654321?text=hola'
    )
    expect(enlaceWhatsAppAviso('', 'hola')).toBeNull()
  })
})
