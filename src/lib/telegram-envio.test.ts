import { afterEach, describe, expect, it, vi } from 'vitest'
import { enviarTelegram } from '../../supabase/functions/_shared/telegram'

const respuesta = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status })

afterEach(() => vi.unstubAllGlobals())

describe('envío por Telegram del bot', () => {
  it('manda el texto y los botones de WhatsApp', async () => {
    const fetch = vi.fn().mockResolvedValue(respuesta(200, { ok: true }))
    vi.stubGlobal('fetch', fetch)
    const r = await enviarTelegram('TOKEN', 101, 'Hola', [
      { text: 'WhatsApp', url: 'https://wa.me/51987654321?text=Hola' },
    ])
    expect(r).toEqual({ ok: true, bloqueado: false })
    const cuerpo = JSON.parse(fetch.mock.calls[0][1].body)
    expect(cuerpo.chat_id).toBe(101)
    expect(cuerpo.reply_markup.inline_keyboard[0][0].url).toContain('wa.me')
  })

  it('espera y reintenta cuando Telegram pide calma (429)', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        respuesta(429, { ok: false, parameters: { retry_after: 0 } })
      )
      .mockResolvedValueOnce(respuesta(200, { ok: true }))
    vi.stubGlobal('fetch', fetch)
    const r = await enviarTelegram('TOKEN', 102, 'Hola')
    expect(r.ok).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('marca como bloqueado al usuario que bloqueó el bot (403)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        respuesta(403, {
          ok: false,
          description: 'Forbidden: bot was blocked by the user',
        })
      )
    )
    const r = await enviarTelegram('TOKEN', 103, 'Hola')
    expect(r).toMatchObject({ ok: false, bloqueado: true })
  })

  it('no reintenta errores del mensaje (400)', async () => {
    const fetch = vi.fn().mockResolvedValue(
      respuesta(400, {
        ok: false,
        description: 'Bad Request: message is too long',
      })
    )
    vi.stubGlobal('fetch', fetch)
    const r = await enviarTelegram('TOKEN', 104, 'Hola')
    expect(r).toMatchObject({ ok: false, bloqueado: false })
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
