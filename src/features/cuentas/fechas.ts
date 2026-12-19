/** Fecha de hoy en Lima como AAAA-MM-DD. */
export function hoyEnLima(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/** Días entre hoy (Lima) y una fecha AAAA-MM-DD. Negativo si ya pasó. */
export function diasHasta(fecha: string, hoy: string = hoyEnLima()): number {
  const ms = Date.parse(`${fecha}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)
  return Math.round(ms / 86_400_000)
}

/** Muestra una fecha AAAA-MM-DD como dd/mm/aaaa sin correrla un día por la zona horaria. */
export function fechaCorta(fecha: string): string {
  const [a, m, d] = fecha.split('-')
  return `${d}/${m}/${a}`
}
