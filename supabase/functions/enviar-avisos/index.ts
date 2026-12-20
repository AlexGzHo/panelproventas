// Envía los avisos de vencimiento del día por Telegram.
//
// Dos formas de llamarla:
//   * Cron (cada 15 minutos de 8:00 a 10:45, hora de Lima): con la cabecera
//     x-avisos-secreto. Manda lo pendiente y lo que falló antes (hasta 3
//     intentos). La base de datos evita duplicados.
//   * Desde el panel, botón «Enviar prueba»: con la sesión del vendedor.
//     Le manda un ejemplo de su plantilla a su propio Telegram.
//
// Variables (Supabase → Edge Functions → Secrets):
//   TELEGRAM_BOT_TOKEN  token que da BotFather
//   AVISOS_SECRETO      clave larga inventada; la misma que usa el cron
//   RESEND_API_KEY, RESEND_FROM  (opcionales) respaldo por correo

import { createClient } from 'npm:@supabase/supabase-js@2'
import { enlaceWhatsAppAviso, renderizarAviso, fechaDiaMesAnio, precioSoles } from '../_shared/plantilla.ts'
import { enviarTelegram, type BotonUrl } from '../_shared/telegram.ts'

const URL_SUPABASE = Deno.env.get('SUPABASE_URL')!
const LLAVE_SERVICIO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const LLAVE_ANON = Deno.env.get('SUPABASE_ANON_KEY')!
const TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? ''
const SECRETO = Deno.env.get('AVISOS_SECRETO') ?? ''
const RESEND_KEY = Deno.env.get('RESEND_API_KEY') ?? ''
const RESEND_FROM = Deno.env.get('RESEND_FROM') ?? ''

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { ...CORS, 'content-type': 'application/json' },
  })

/** Compara dos textos sin revelar por el tiempo cuánto coinciden. */
function iguales(a: string, b: string) {
  if (!a || a.length !== b.length) return false
  let diferencia = 0
  for (let i = 0; i < a.length; i++) diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diferencia === 0
}

interface Aviso {
  aviso_id: number
  destino: 'vendedor' | 'cliente' | 'correo'
  negocio_id: number
  chat_id: number | null
  correo: string | null
  cliente_nombre: string
  cliente_telefono: string | null
  cliente_vinculado: boolean
  plataforma: string
  fecha_fin: string
  dias: number
  precio: number
  plantilla: string
  pago_texto: string
  vendedor: string
}

const TIEMPO_MAXIMO_MS = 110_000

async function modoCron() {
  if (!TOKEN) return json({ error: 'Falta TELEGRAM_BOT_TOKEN' }, 500)
  const db = createClient(URL_SUPABASE, LLAVE_SERVICIO, { auth: { persistSession: false } })
  const inicio = Date.now()
  const resumen = { enviados: 0, fallidos: 0, suscripcion: 0, correos: 0 }

  // 1. Recordatorio al vendedor de su propia suscripción a la plataforma
  const { data: porVencer } = await db.rpc('bot_reclamar_avisos_suscripcion')
  for (const s of porVencer ?? []) {
    const cuando = s.dias === 0 ? 'vence hoy' : `vence en ${s.dias} días (${fechaDiaMesAnio(s.vence)})`
    const texto =
      `🔔 Tu suscripción al panel ${cuando}.\n` +
      `Renueva por ${precioSoles(s.precio)} y sube tu comprobante en «Mi suscripción».` +
      (s.datos_pago ? `\n\nPuedes pagar a: ${s.datos_pago}` : '')
    const r = await enviarTelegram(TOKEN, Number(s.chat_id), texto)
    if (r.ok) resumen.suscripcion++
    else if (r.bloqueado) await db.rpc('bot_desvincular', { p_chat_id: s.chat_id })
  }

  // 2. Avisos a clientes, por tandas, hasta que no quede nada o se acabe el tiempo
  while (Date.now() - inicio < TIEMPO_MAXIMO_MS) {
    const { data, error } = await db.rpc('bot_reclamar_avisos', {
      p_limite: 40,
      p_con_correo: Boolean(RESEND_KEY && RESEND_FROM),
    })
    if (error) return json({ error: error.message, ...resumen }, 500)
    const avisos = (data ?? []) as Aviso[]
    if (!avisos.length) break

    const correos = new Map<string, Aviso[]>()
    const saludados = new Set<number>()

    for (const a of avisos) {
      const mensaje = renderizarAviso(a.plantilla, {
        cliente: a.cliente_nombre,
        plataforma: a.plataforma,
        fechaFin: a.fecha_fin,
        dias: a.dias,
        precio: a.precio,
        pago: a.pago_texto,
        vendedor: a.vendedor,
      })

      if (a.destino === 'correo') {
        const lista = correos.get(a.correo ?? '') ?? []
        lista.push(a)
        correos.set(a.correo ?? '', lista)
        continue
      }
      if (!a.chat_id) {
        await db.rpc('bot_marcar_aviso', { p_aviso: a.aviso_id, p_ok: false, p_error: 'sin chat' })
        continue
      }

      let texto = mensaje
      const botones: BotonUrl[] = []
      if (a.destino === 'vendedor') {
        if (!saludados.has(a.negocio_id)) {
          saludados.add(a.negocio_id)
          const { data: primero } = await db.rpc('bot_reclamar_resumen', { p_negocio: a.negocio_id })
          if (primero) {
            const cuantos = avisos.filter(
              (x) => x.negocio_id === a.negocio_id && x.destino === 'vendedor'
            ).length
            await enviarTelegram(
              TOKEN,
              a.chat_id,
              `☀️ Buenos días. Hoy toca avisar a ${cuantos} ${cuantos === 1 ? 'cliente' : 'clientes'}.\n` +
                'Reenvía cada mensaje o usa su botón de WhatsApp.'
            )
          }
        }
        if (a.cliente_vinculado) {
          texto = `${mensaje}\n\n✅ ${a.cliente_nombre} ya recibió este aviso por Telegram.`
        } else {
          const enlace = enlaceWhatsAppAviso(a.cliente_telefono, mensaje)
          if (enlace) botones.push({ text: `📲 Enviar a ${a.cliente_nombre.split(' ')[0]} por WhatsApp`, url: enlace })
        }
      }

      const r = await enviarTelegram(TOKEN, a.chat_id, texto, botones)
      await db.rpc('bot_marcar_aviso', { p_aviso: a.aviso_id, p_ok: r.ok, p_error: r.error ?? null })
      if (r.ok) resumen.enviados++
      else resumen.fallidos++
      if (r.bloqueado) await db.rpc('bot_desvincular', { p_chat_id: a.chat_id })
    }

    // Respaldo por correo: un solo correo por vendedor con todos sus avisos
    for (const [correo, lista] of correos) {
      const ok = correo ? await enviarCorreo(correo, lista) : false
      for (const a of lista) {
        await db.rpc('bot_marcar_aviso', {
          p_aviso: a.aviso_id,
          p_ok: ok,
          p_error: ok ? null : 'no se pudo enviar el correo',
        })
      }
      if (ok) resumen.correos++
    }
  }

  return json({ ok: true, ...resumen })
}

async function enviarCorreo(correo: string, avisos: Aviso[]) {
  const escapar = (t: string) =>
    t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const bloques = avisos.map((a) => {
    const mensaje = renderizarAviso(a.plantilla, {
      cliente: a.cliente_nombre,
      plataforma: a.plataforma,
      fechaFin: a.fecha_fin,
      dias: a.dias,
      precio: a.precio,
      pago: a.pago_texto,
      vendedor: a.vendedor,
    })
    const enlace = enlaceWhatsAppAviso(a.cliente_telefono, mensaje)
    return (
      `<div style="margin:0 0 16px;padding:12px;border:1px solid #e5e7eb;border-radius:8px">` +
      `<p style="white-space:pre-line;margin:0 0 8px">${escapar(mensaje)}</p>` +
      (enlace ? `<a href="${enlace}">Enviar a ${escapar(a.cliente_nombre)} por WhatsApp</a>` : '') +
      `</div>`
    )
  })
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${RESEND_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [correo],
        subject: `Avisos de hoy: ${avisos.length} ${avisos.length === 1 ? 'cliente' : 'clientes'}`,
        html: `<p>Estos clientes tienen su suscripción por vencer:</p>${bloques.join('')}`,
      }),
    })
    return r.ok
  } catch {
    return false
  }
}

async function modoPrueba(autorizacion: string) {
  if (!TOKEN) return json({ error: 'El bot todavía no está configurado.' }, 503)
  const db = createClient(URL_SUPABASE, LLAVE_ANON, {
    auth: { persistSession: false },
    global: { headers: { Authorization: autorizacion } },
  })
  const { data: ajustes, error } = await db
    .from('ajustes_negocio')
    .select('telegram_chat_id, plantilla_aviso, pago_texto, nombre_visible')
    .maybeSingle()
  if (error || !ajustes) return json({ error: 'No encontré tu negocio.' }, 403)
  if (!ajustes.telegram_chat_id) return json({ error: 'Primero conecta tu Telegram.' }, 400)

  const { data: sus } = await db.rpc('mi_suscripcion')
  if (sus?.[0]?.en_soporte) return json({ error: 'En modo soporte no se envían pruebas.' }, 403)
  const vendedor = ajustes.nombre_visible?.trim() || sus?.[0]?.negocio_nombre || ''
  const hoy = new Date(Date.now() - 5 * 3600_000)
  hoy.setUTCDate(hoy.getUTCDate() + 3)
  const mensaje = renderizarAviso(ajustes.plantilla_aviso, {
    cliente: 'Carla Ruiz',
    plataforma: 'Netflix',
    fechaFin: hoy.toISOString().slice(0, 10),
    dias: 3,
    precio: 15,
    pago: ajustes.pago_texto,
    vendedor,
  })
  const r = await enviarTelegram(TOKEN, Number(ajustes.telegram_chat_id), `🧪 Prueba de tu aviso:\n\n${mensaje}`)
  return r.ok ? json({ ok: true }) : json({ error: r.error ?? 'Telegram no aceptó el mensaje' }, 502)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Usa POST' }, 405)

  const secreto = req.headers.get('x-avisos-secreto') ?? ''
  if (secreto) {
    if (!iguales(secreto, SECRETO)) return json({ error: 'No autorizado' }, 401)
    return await modoCron()
  }

  const autorizacion = req.headers.get('authorization') ?? ''
  if (autorizacion.startsWith('Bearer ')) return await modoPrueba(autorizacion)

  return json({ error: 'No autorizado' }, 401)
})
