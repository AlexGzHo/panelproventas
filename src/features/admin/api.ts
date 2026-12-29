import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Database, TablesUpdate } from '@/types/database'
import { supabase } from '@/lib/supabase'

export type NegocioAdmin =
  Database['public']['Functions']['admin_negocios']['Returns'][number]

export function useAdminNegocios() {
  return useQuery({
    queryKey: ['admin', 'negocios'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_negocios')
      if (error) throw error
      return data ?? []
    },
    refetchOnWindowFocus: true,
  })
}

function useInvalidarAdmin() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['admin'] })
}

export function useDarTiempo() {
  const invalidar = useInvalidarAdmin()
  return useMutation({
    mutationFn: async (v: { negocio: number; dias: number; nota?: string }) => {
      const { data, error } = await supabase.rpc('admin_dar_tiempo', {
        p_negocio: v.negocio,
        p_dias: v.dias,
        p_nota: v.nota,
      })
      if (error) throw error
      return data
    },
    onSuccess: invalidar,
  })
}

export function useSuspender() {
  const invalidar = useInvalidarAdmin()
  return useMutation({
    mutationFn: async (v: {
      negocio: number
      suspender: boolean
      motivo?: string
    }) => {
      const { error } = await supabase.rpc('admin_suspender', {
        p_negocio: v.negocio,
        p_suspender: v.suspender,
        p_motivo: v.motivo,
      })
      if (error) throw error
    },
    onSuccess: invalidar,
  })
}

export function useMaxPersonas(negocio: number) {
  return useQuery({
    queryKey: ['admin', 'max-personas', negocio],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('negocios')
        .select('max_personas')
        .eq('id', negocio)
        .single()
      if (error) throw error
      return data.max_personas
    },
  })
}

export function useCambiarMaxPersonas() {
  const invalidar = useInvalidarAdmin()
  return useMutation({
    mutationFn: async (v: { negocio: number; max: number }) => {
      const { error } = await supabase.rpc('admin_cambiar_max_personas', {
        p_negocio: v.negocio,
        p_max: v.max,
      })
      if (error) throw error
    },
    onSuccess: invalidar,
  })
}

export async function entrarSoporte(negocio: number) {
  const { error } = await supabase.rpc('admin_entrar_soporte', {
    p_negocio: negocio,
  })
  if (error) throw error
}

export type PagoAdmin = {
  id: number
  negocio_id: number
  monto: number
  metodo: string
  numero_operacion: string
  comprobante_path: string | null
  estado: 'pendiente' | 'aprobado' | 'rechazado'
  motivo_rechazo: string | null
  dias: number
  creado_en: string
  revisado_en: string | null
  negocios: { nombre: string } | null
}

export function usePagosAdmin(estado: 'pendiente' | 'revisados') {
  return useQuery({
    queryKey: ['admin', 'pagos', estado],
    queryFn: async () => {
      let consulta = supabase
        .from('pagos')
        .select(
          'id, negocio_id, monto, metodo, numero_operacion, comprobante_path, estado, motivo_rechazo, dias, creado_en, revisado_en, negocios ( nombre )'
        )
      consulta =
        estado === 'pendiente'
          ? consulta.eq('estado', 'pendiente').order('creado_en')
          : consulta
              .neq('estado', 'pendiente')
              .order('revisado_en', { ascending: false })
              .limit(50)
      const { data, error } = await consulta
      if (error) throw error
      return (data ?? []) as PagoAdmin[]
    },
    refetchOnWindowFocus: true,
  })
}

export function useAprobarPago() {
  const invalidar = useInvalidarAdmin()
  return useMutation({
    mutationFn: async (pago: number) => {
      const { data, error } = await supabase.rpc('admin_aprobar_pago', {
        p_pago: pago,
      })
      if (error) throw error
      return data
    },
    onSuccess: invalidar,
  })
}

export function useRechazarPago() {
  const invalidar = useInvalidarAdmin()
  return useMutation({
    mutationFn: async (v: { pago: number; motivo: string }) => {
      const { error } = await supabase.rpc('admin_rechazar_pago', {
        p_pago: v.pago,
        p_motivo: v.motivo,
      })
      if (error) throw error
    },
    onSuccess: invalidar,
  })
}

export type Configuracion = Database['public']['Tables']['configuracion']['Row']

export function useConfiguracion() {
  return useQuery({
    queryKey: ['configuracion'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('configuracion')
        .select('*')
        .single()
      if (error) throw error
      return data
    },
    staleTime: 5 * 60_000,
  })
}

export function useGuardarConfiguracion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (datos: TablesUpdate<'configuracion'>) => {
      const { data, error } = await supabase
        .from('configuracion')
        .update(datos)
        .eq('id', 1)
        .select('id')
      if (error) throw error
      if (!data?.length)
        throw new Error('Solo la admin puede cambiar la configuración.')
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['configuracion'] })
      qc.invalidateQueries({ queryKey: ['suscripcion'] })
      qc.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}
