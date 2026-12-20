import { useQuery } from '@tanstack/react-query'
import { hoyEnLima } from '@/lib/fechas'
import { supabase } from '@/lib/supabase'

/** Días hacia atrás en que una venta vencida todavía se muestra para renovar. */
export const DIAS_VENCIDA_VISIBLE = 7

export function useResumenMes() {
  return useQuery({
    queryKey: ['inicio', 'resumen'],
    queryFn: async () => {
      const mesActual = `${hoyEnLima().slice(0, 7)}-01`
      const { data, error } = await supabase
        .from('v_ingresos_mensuales')
        .select('*')
        .eq('mes', mesActual)
        .maybeSingle()
      if (error) throw error
      const { count, error: errorConteo } = await supabase
        .from('suscripciones')
        .select('id', { count: 'exact', head: true })
      if (errorConteo) throw errorConteo
      return { mes: data, hayVentas: (count ?? 0) > 0 }
    },
  })
}

/** Ventas por vencer (3 días) y vencidas hace poco, sin renovar ni anular. */
export function useParaRenovar() {
  return useQuery({
    queryKey: ['inicio', 'para-renovar'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_suscripciones')
        .select('*')
        .in('estado', ['por_vencer', 'vencida'])
        .gte('dias_restantes', -DIAS_VENCIDA_VISIBLE)
        .order('fecha_fin', { ascending: true })
        .limit(30)
      if (error) throw error
      return data ?? []
    },
  })
}
