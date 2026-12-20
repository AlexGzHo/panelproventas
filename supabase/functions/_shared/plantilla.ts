// Plantilla de avisos de vencimiento. Este archivo lo usan el bot
// (Supabase Edge Functions, Deno) y el panel (src/lib/plantilla-aviso.ts
// es una copia exacta, comprobada por un test). Sin dependencias.

export const PLANTILLA_FABRICA =
  'Hola {cliente} 👋\nTu {plataforma} vence el {fecha} ({dias}) ⏳\nRenueva ahora por {precio} con {pago} y sigue sin cortes 🎬\n— {vendedor}'

export const CAMPOS_AVISO = [
  { clave: '{cliente}', ayuda: 'primer nombre del cliente', ejemplo: 'Carla' },
  { clave: '{plataforma}', ayuda: 'Netflix, ChatGPT…', ejemplo: 'Netflix' },
  { clave: '{fecha}', ayuda: 'día en que vence', ejemplo: '23/12/2026' },
  {
    clave: '{dias}',
    ayuda: '«te quedan 3 días», «es hoy»…',
    ejemplo: 'te quedan 3 días',
  },
  { clave: '{precio}', ayuda: 'precio de la venta', ejemplo: 'S/ 15.00' },
  {
    clave: '{pago}',
    ayuda: 'cómo te pagan (Yape, Plin…)',
    ejemplo: 'Yape al 999 888 777',
  },
  {
    clave: '{vendedor}',
    ayuda: 'tu nombre o el de tu negocio',
    ejemplo: 'Vero Streaming',
  },
] as const

export interface DatosAviso {
  cliente: string
  plataforma: string
  /** Fecha de vencimiento en formato AAAA-MM-DD. */
  fechaFin: string
  /** Días que faltan (0 = vence hoy, negativo = ya venció). */
  dias: number
  precio?: number | null
  pago?: string | null
  vendedor?: string | null
}

export function textoDias(dias: number) {
  if (dias > 1) return `te quedan ${dias} días`
  if (dias === 1) return 'te queda 1 día'
  if (dias === 0) return 'es hoy'
  if (dias === -1) return 'venció ayer'
  return `venció hace ${Math.abs(dias)} días`
}

export function fechaDiaMesAnio(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split('-')
  return d && m && a ? `${d}/${m}/${a}` : iso
}

export function precioSoles(monto: number | null | undefined) {
  if (monto === null || monto === undefined || Number.isNaN(Number(monto)))
    return ''
  return `S/ ${Number(monto).toFixed(2)}`
}

/** Arma el mensaje con los datos del cliente. Acepta también {nombre} y {vence}. */
export function renderizarAviso(
  plantilla: string | null | undefined,
  datos: DatosAviso
) {
  const nombre = datos.cliente.trim().split(/\s+/)[0] || datos.cliente.trim()
  const fecha = fechaDiaMesAnio(datos.fechaFin)
  const precio = precioSoles(datos.precio)
  const pago = datos.pago?.trim() || 'Yape o Plin'
  const vence =
    datos.dias < 0
      ? `venció el ${fecha}`
      : datos.dias === 0
        ? 'vence hoy'
        : `vence el ${fecha}`
  const valores: Record<string, string> = {
    cliente: nombre,
    nombre,
    plataforma: datos.plataforma,
    fecha,
    dias: textoDias(datos.dias),
    precio,
    pago,
    vendedor: datos.vendedor?.trim() || '',
    vence,
  }
  let texto = (plantilla ?? '').trim() || PLANTILLA_FABRICA
  // Sin precio conocido, se quita la frase «por {precio}»
  if (!precio) texto = texto.replace(/ por \{precio\}/g, '')
  texto = texto.replace(
    /\{(cliente|nombre|plataforma|fecha|dias|precio|pago|vendedor|vence)\}/g,
    (_, campo: string) => valores[campo] ?? ''
  )
  return texto
    .split('\n')
    .map((linea) => linea.replace(/[ \t]{2,}/g, ' ').trimEnd())
    .filter(
      (linea, i, todas) =>
        !(linea.trim() === '—' || (linea === '' && todas[i - 1] === ''))
    )
    .join('\n')
    .trim()
}

/** Deja solo dígitos y agrega 51 (Perú) a celulares de 9 dígitos. */
export function telefonoWhatsApp(telefono: string | null | undefined) {
  const digitos = (telefono ?? '').replace(/\D/g, '')
  if (digitos.length === 9 && digitos.startsWith('9')) return `51${digitos}`
  return digitos.length >= 8 ? digitos : null
}

export function enlaceWhatsAppAviso(
  telefono: string | null | undefined,
  mensaje: string
) {
  const numero = telefonoWhatsApp(telefono)
  return numero
    ? `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`
    : null
}
