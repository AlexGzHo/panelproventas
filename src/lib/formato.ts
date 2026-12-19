/**
 * Formateador de moneda en soles peruanos (PEN).
 * Formato: S/ 1,234.50
 */
export function formatoMoneda(monto: number): string {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(monto)
}

/**
 * Formateador de fecha en formato dd/mm/aaaa con zona horaria America/Lima.
 */
export function formatoFecha(fecha: string | Date | null | undefined): string {
  if (!fecha) return ''

  // Fechas sin hora (AAAA-MM-DD, como fecha_venta o fecha_fin): se muestran tal
  // cual. Convertirlas a Date las toma como medianoche UTC y en Lima saldrían
  // un día antes.
  if (typeof fecha === 'string') {
    const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha)
    if (soloFecha) {
      const [, anio, mes, dia] = soloFecha
      return `${dia}/${mes}/${anio}`
    }
  }
  const fechaObj = typeof fecha === 'string' ? new Date(fecha) : fecha
  if (isNaN(fechaObj.getTime())) return ''

  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(fechaObj)
}
