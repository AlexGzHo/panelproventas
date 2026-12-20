import { hoyEnLima, sumarMeses } from '@/lib/fechas'

export const RANGOS = [
  { valor: 'mes', etiqueta: 'Este mes' },
  { valor: 'mes_pasado', etiqueta: 'Mes pasado' },
  { valor: '3m', etiqueta: 'Últimos 3 meses' },
  { valor: '12m', etiqueta: 'Últimos 12 meses' },
  { valor: 'anio', etiqueta: 'Este año' },
] as const

export type Rango = (typeof RANGOS)[number]['valor']

/** Fechas AAAA-MM-DD (Lima) de inicio y fin de cada rango. */
export function limitesDeRango(rango: Rango, hoy: string = hoyEnLima()) {
  const inicioMes = `${hoy.slice(0, 7)}-01`
  switch (rango) {
    case 'mes':
      return { desde: inicioMes, hasta: hoy }
    case 'mes_pasado': {
      const desde = sumarMeses(inicioMes, -1)
      const fin = new Date(`${inicioMes}T00:00:00Z`)
      fin.setUTCDate(0)
      return { desde, hasta: fin.toISOString().slice(0, 10) }
    }
    case '3m':
      return { desde: sumarMeses(inicioMes, -2), hasta: hoy }
    case '12m':
      return { desde: sumarMeses(inicioMes, -11), hasta: hoy }
    case 'anio':
      return { desde: `${hoy.slice(0, 4)}-01-01`, hasta: hoy }
  }
}
