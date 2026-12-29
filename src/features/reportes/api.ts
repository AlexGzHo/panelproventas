import { useQuery } from '@tanstack/react-query'
import { todasLasFilas } from '@/lib/paginas'
import { supabase } from '@/lib/supabase'

export { RANGOS, limitesDeRango, type Rango } from './rangos'

export type Grupo = {
  clave: string
  nombre: string | null
  color?: string | null
  ventas: number
  ingresos: number
  /** null: quien mira es vendedor y no ve ganancias. */
  ganancia: number | null
}

export type Reporte = {
  ventas: number
  renovaciones: number
  ingresos: number
  ganancia: number | null
  /** Ventas que vencieron dentro del periodo, y cuántas se renovaron. */
  terminadas: number
  renovadas: number
  clientes: {
    clave: string
    nombre: string
    ventas: number
    ingresos: number
  }[]
  plataformas: Grupo[]
  origenes: Grupo[]
  vendedores: Grupo[]
}

/** Totales del periodo (sin anuladas), sumados en la base. */
export function useReporte(desde: string, hasta: string) {
  return useQuery({
    queryKey: ['reportes', 'resumen', desde, hasta],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('reporte_ventas', {
        p_desde: desde,
        p_hasta: hasta,
      })
      if (error) throw error
      return data as Reporte
    },
  })
}

/** Cada venta no anulada del periodo, para exportar. */
export function ventasDelRango(desde: string, hasta: string) {
  return todasLasFilas((primera, ultima) =>
    supabase
      .from('v_suscripciones')
      .select('*')
      .eq('anulada', false)
      .gte('fecha_venta', desde)
      .lte('fecha_venta', hasta)
      .order('fecha_venta', { ascending: false })
      .order('id', { ascending: false })
      .range(primera, ultima)
  )
}

/** Meses del rango desde la vista de ingresos (incluye meses en cero). */
export function useMesesDelRango(desde: string, hasta: string) {
  return useQuery({
    queryKey: ['reportes', 'meses', desde, hasta],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_ingresos_mensuales')
        .select('mes, ventas, ingresos, ganancia')
        .gte('mes', `${desde.slice(0, 7)}-01`)
        .lte('mes', hasta)
        .order('mes')
      if (error) throw error
      return (data ?? []).map((m) => ({
        mes: m.mes ?? '',
        ventas: Number(m.ventas ?? 0),
        ingresos: Number(m.ingresos ?? 0),
        ganancia: m.ganancia === null ? null : Number(m.ganancia),
      }))
    },
  })
}
