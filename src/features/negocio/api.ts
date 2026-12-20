import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export function useSoporte() {
  return useQuery({
    queryKey: ['negocio', 'soporte'],
    queryFn: async () => {
      const [accesos, visitas] = await Promise.all([
        supabase
          .from('accesos_soporte')
          .select('id, motivo, desde, hasta, revocado_en')
          .order('desde', { ascending: false })
          .limit(10),
        supabase
          .from('soporte_visitas')
          .select('id, entrado_en')
          .order('entrado_en', { ascending: false })
          .limit(20),
      ])
      if (accesos.error) throw accesos.error
      if (visitas.error) throw visitas.error
      const ahora = Date.now()
      const vigente =
        (accesos.data ?? []).find(
          (a) => !a.revocado_en && Date.parse(a.hasta) > ahora
        ) ?? null
      return {
        accesos: accesos.data ?? [],
        visitas: visitas.data ?? [],
        vigente,
      }
    },
  })
}

export function useDarSoporte() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { horas: number; motivo: string }) => {
      const { data, error } = await supabase.rpc('dar_acceso_soporte', {
        p_horas: v.horas,
        p_motivo: v.motivo,
      })
      if (error) throw error
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['negocio', 'soporte'] }),
  })
}

export function useQuitarSoporte() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('quitar_acceso_soporte')
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['negocio', 'soporte'] }),
  })
}

export const POR_PAGINA_HISTORIAL = 40

export function useHistorial(tabla: string, pagina: number) {
  return useQuery({
    queryKey: ['negocio', 'historial', tabla, pagina],
    queryFn: async () => {
      let consulta = supabase
        .from('historial')
        .select(
          'id, tabla, registro_id, accion, resumen, cambios, hecho_por, hecho_en',
          {
            count: 'exact',
          }
        )
        .order('hecho_en', { ascending: false })
        .range(
          pagina * POR_PAGINA_HISTORIAL,
          (pagina + 1) * POR_PAGINA_HISTORIAL - 1
        )
      if (tabla !== 'todas') consulta = consulta.eq('tabla', tabla)
      const { data, error, count } = await consulta
      if (error) throw error
      return { filas: data ?? [], total: count ?? 0 }
    },
  })
}

export function useLecturas() {
  return useQuery({
    queryKey: ['negocio', 'lecturas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('credenciales_lecturas')
        .select(
          'id, leido_en, leido_por, cuentas ( correo, usuario, plataformas ( nombre ) ), cuenta_perfiles ( nombre )'
        )
        .order('leido_en', { ascending: false })
        .limit(60)
      if (error) throw error
      return data ?? []
    },
  })
}
