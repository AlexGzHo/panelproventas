import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export const TIPOS_INCIDENCIA = [
  { valor: 'caida', etiqueta: 'Se cayó la cuenta' },
  { valor: 'cambio_acceso', etiqueta: 'Cambiaron la contraseña o el correo' },
  { valor: 'perfil_ocupado', etiqueta: 'Perfil ocupado o borrado' },
  { valor: 'pago', etiqueta: 'Problema de pago' },
  { valor: 'otro', etiqueta: 'Otro' },
] as const

export const etiquetaTipo = (tipo: string) =>
  TIPOS_INCIDENCIA.find((t) => t.valor === tipo)?.etiqueta ?? tipo

export function useIncidencias() {
  return useQuery({
    queryKey: ['incidencias'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('incidencias')
        .select(
          `id, tipo, descripcion, estado, dias_extra, ventas_extendidas, solucion, creado_en, resuelta_en,
           cuenta_id, cuentas ( correo, usuario, plataformas ( nombre, color, logo_url ) ),
           suscripcion_id, suscripciones ( clientes ( nombre ) )`
        )
        .order('estado')
        .order('creado_en', { ascending: false })
        .limit(100)
      if (error) throw error
      return data ?? []
    },
  })
}

export type Incidencia = NonNullable<
  ReturnType<typeof useIncidencias>['data']
>[number]

function useInvalidar() {
  const qc = useQueryClient()
  return () => {
    for (const clave of [
      'incidencias',
      'ventas',
      'inicio',
      'cuentas',
      'clientes',
    ]) {
      void qc.invalidateQueries({ queryKey: [clave] })
    }
  }
}

export function useCrearIncidencia() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: async (datos: {
      cuenta_id: number | null
      suscripcion_id?: number | null
      tipo: string
      descripcion: string
    }) => {
      const { error } = await supabase.from('incidencias').insert(datos)
      if (error) throw error
    },
    onSuccess: invalidar,
  })
}

export function useResolverIncidencia() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: async (v: {
      id: number
      diasExtra: number
      solucion: string
    }) => {
      const { data, error } = await supabase.rpc('resolver_incidencia', {
        p_incidencia: v.id,
        p_dias_extra: v.diasExtra,
        p_solucion: v.solucion,
      })
      if (error) throw error
      return data
    },
    onSuccess: invalidar,
  })
}
