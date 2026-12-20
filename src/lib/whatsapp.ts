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

export function mensajeRecordatorio(datos: {
  cliente: string
  plataforma: string
  fechaFin: string
  diasRestantes: number
}) {
  const nombre = datos.cliente.trim().split(/\s+/)[0] ?? datos.cliente
  const cuando =
    datos.diasRestantes < 0
      ? `venció el ${datos.fechaFin}`
      : datos.diasRestantes === 0
        ? 'vence hoy'
        : `vence el ${datos.fechaFin}`
  return `Hola ${nombre}, tu suscripción de ${datos.plataforma} ${cuando}. ¿Deseas renovarla?`
}
