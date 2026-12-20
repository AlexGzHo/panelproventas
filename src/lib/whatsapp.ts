/**
 * Enlaces de WhatsApp (wa.me) para escribir a un cliente con el mensaje
 * ya escrito. Abre WhatsApp y la persona pulsa Enviar: no hay envío
 * automático.
 */

/** Deja solo dígitos y agrega 51 (Perú) a celulares de 9 dígitos. */
export function normalizarTelefono(telefono: string | null | undefined) {
  const digitos = (telefono ?? '').replace(/\D/g, '')
  if (digitos.length === 9 && digitos.startsWith('9')) return `51${digitos}`
  return digitos.length >= 8 ? digitos : null
}

export function enlaceWhatsApp(
  telefono: string | null | undefined,
  mensaje: string
) {
  const numero = normalizarTelefono(telefono)
  if (!numero) return null
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`
}

/** Mensaje de recordatorio por defecto. Las palabras entre llaves se reemplazan. */
export const PLANTILLA_RECORDATORIO =
  'Hola {nombre}, tu suscripción de {plataforma} {vence}. Renovarla cuesta {precio}. {pago}¿Deseas renovarla?'

export const VARIABLES_RECORDATORIO = [
  { clave: '{nombre}', ayuda: 'primer nombre del cliente' },
  { clave: '{plataforma}', ayuda: 'Netflix, ChatGPT…' },
  {
    clave: '{vence}',
    ayuda: '«vence el 22/12/2026», «vence hoy» o «venció el…»',
  },
  { clave: '{precio}', ayuda: 'precio de la venta, por ejemplo S/ 25.00' },
  { clave: '{pago}', ayuda: 'tu forma de pago, si la escribiste' },
] as const

export function mensajeRecordatorio(datos: {
  cliente: string
  plataforma: string
  fechaFin: string
  diasRestantes: number
  /** Precio ya formateado, por ejemplo «S/ 25.00». */
  precio?: string
  /** Cómo te pagan, por ejemplo «Yape o Plin al 987 654 321». */
  pago?: string
  plantilla?: string
}) {
  const nombre = datos.cliente.trim().split(/\s+/)[0] ?? datos.cliente
  const vence =
    datos.diasRestantes < 0
      ? `venció el ${datos.fechaFin}`
      : datos.diasRestantes === 0
        ? 'vence hoy'
        : `vence el ${datos.fechaFin}`
  const pago = datos.pago?.trim()
    ? `Puedes pagar por ${datos.pago.trim()}. `
    : ''
  const valores: Record<string, string> = {
    '{nombre}': nombre,
    '{plataforma}': datos.plataforma,
    '{vence}': vence,
    '{precio}': datos.precio ?? '',
    '{pago}': pago,
  }
  let plantilla = datos.plantilla?.trim() || PLANTILLA_RECORDATORIO
  // Sin precio conocido, se quita la frase del precio de la plantilla por defecto
  if (!datos.precio)
    plantilla = plantilla.replace(' Renovarla cuesta {precio}.', '')
  return plantilla
    .replace(
      /\{(nombre|plataforma|vence|precio|pago)\}/g,
      (m) => valores[m] ?? m
    )
    .replace(/ {2,}/g, ' ')
    .trim()
}
