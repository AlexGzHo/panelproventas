// Envío de mensajes por la API de Telegram, con reintentos y sin pasarse
// del ritmo que Telegram permite (1 mensaje por segundo en cada chat).

export interface BotonUrl {
  text: string
  url: string
}

export interface ResultadoEnvio {
  ok: boolean
  /** El usuario bloqueó el bot o el chat ya no existe: hay que dejar de escribirle. */
  bloqueado: boolean
  error?: string
}

const ultimoEnvio = new Map<number, number>()
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function enviarTelegram(
  token: string,
  chatId: number,
  texto: string,
  botones: BotonUrl[] = []
): Promise<ResultadoEnvio> {
  const previo = ultimoEnvio.get(chatId) ?? 0
  const espera = previo + 1050 - Date.now()
  if (espera > 0) await esperar(espera)

  const cuerpo: Record<string, unknown> = {
    chat_id: chatId,
    text: texto.slice(0, 4000),
    disable_web_page_preview: true,
  }
  if (botones.length) {
    cuerpo.reply_markup = { inline_keyboard: botones.map((b) => [b]) }
  }

  for (let intento = 1; intento <= 3; intento++) {
    let respuesta: Response
    try {
      respuesta = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(15000),
      })
    } catch (e) {
      if (intento === 3) return { ok: false, bloqueado: false, error: String(e) }
      await esperar(1000 * intento)
      continue
    }
    ultimoEnvio.set(chatId, Date.now())

    if (respuesta.ok) return { ok: true, bloqueado: false }

    const datos = await respuesta.json().catch(() => ({}))
    const descripcion = String(datos?.description ?? respuesta.statusText)

    if (respuesta.status === 429) {
      const segundos = Number(datos?.parameters?.retry_after ?? 3)
      await esperar(Math.min(segundos, 30) * 1000)
      continue
    }
    if (respuesta.status === 403 || /chat not found|user is deactivated/i.test(descripcion)) {
      return { ok: false, bloqueado: true, error: descripcion }
    }
    if (respuesta.status >= 500 && intento < 3) {
      await esperar(1000 * intento)
      continue
    }
    return { ok: false, bloqueado: false, error: descripcion }
  }
  return { ok: false, bloqueado: false, error: 'Telegram no respondió' }
}
