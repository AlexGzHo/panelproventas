// Recibe los mensajes que la gente le escribe al bot de Telegram.
//   /start v…  → conecta el Telegram del vendedor (desde «Mis avisos»)
//   /start c…  → vincula a un cliente para que reciba sus avisos directo
//   /stop      → deja de recibir avisos
//
// Variables (Supabase → Edge Functions → Secrets):
//   TELEGRAM_BOT_TOKEN       token que da BotFather
//   TELEGRAM_WEBHOOK_SECRETO clave inventada; la misma que se pone en setWebhook

import { createClient } from 'npm:@supabase/supabase-js@2'
import { enviarTelegram } from '../_shared/telegram.ts'

const db = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } }
)
const TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? ''
const SECRETO = Deno.env.get('TELEGRAM_WEBHOOK_SECRETO') ?? ''

const AYUDA =
  'Hola 👋 Soy el bot de avisos de PRO VENTAS GC.\n\n' +
  'Si vendes suscripciones: abre el panel, entra a «Mis avisos» y pulsa «Conectar Telegram».\n' +
  'Si eres cliente: pídele a tu vendedor tu enlace para recibir los recordatorios aquí.\n\n' +
  'Escribe /stop para dejar de recibir mensajes.'

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok')
  if (!SECRETO || req.headers.get('x-telegram-bot-api-secret-token') !== SECRETO) {
    return new Response('no autorizado', { status: 401 })
  }

  // Telegram reintenta si no respondemos 200, así que todo error se registra y se responde 200
  try {
    const update = await req.json()
    const mensaje = update?.message
    const texto: string = (mensaje?.text ?? '').trim()
    const chatId: number | undefined = mensaje?.chat?.id
    if (!chatId || mensaje?.chat?.type !== 'private' || !texto) return new Response('ok')

    const nombre = [mensaje.from?.first_name, mensaje.from?.last_name].filter(Boolean).join(' ')

    if (texto.startsWith('/start')) {
      const codigo = texto.split(/\s+/)[1] ?? ''
      if (!/^[vc][0-9a-f]{20}$/.test(codigo)) {
        await enviarTelegram(TOKEN, chatId, AYUDA)
        return new Response('ok')
      }

      const { data, error } = await db.rpc('bot_vincular', {
        p_codigo: codigo,
        p_chat_id: chatId,
        p_nombre: nombre || null,
      })
      const fila = data?.[0]
      if (error || !fila) {
        await enviarTelegram(
          TOKEN,
          chatId,
          'Ese enlace ya se usó o venció. Pide uno nuevo en el panel y vuelve a abrirlo. 🙏'
        )
      } else if (fila.tipo === 'vendedor') {
        await enviarTelegram(
          TOKEN,
          chatId,
          `✅ Listo, ${fila.nombre}. Cada mañana te enviaré aquí los avisos de vencimiento de tus clientes, ` +
            'listos para reenviar o mandar por WhatsApp.\n\nEscribe /stop si quieres dejar de recibirlos.'
        )
      } else {
        await enviarTelegram(
          TOKEN,
          chatId,
          `✅ Hola ${String(fila.nombre).split(' ')[0]}. Desde ahora te avisaré aquí cuando tu suscripción ` +
            `esté por vencer. Tus recordatorios son de ${fila.negocio}.\n\nEscribe /stop si quieres dejar de recibirlos.`
        )
      }
      return new Response('ok')
    }

    if (texto.startsWith('/stop')) {
      await db.rpc('bot_desvincular', { p_chat_id: chatId })
      await enviarTelegram(TOKEN, chatId, 'Listo, ya no te enviaré avisos. Si cambias de idea, vuelve a abrir tu enlace.')
      return new Response('ok')
    }

    await enviarTelegram(TOKEN, chatId, AYUDA)
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('telegram-webhook', e)
  }
  return new Response('ok')
})
