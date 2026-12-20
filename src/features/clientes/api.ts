import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { limpiarBusqueda, POR_PAGINA } from '@/features/ventas/api'

export type ClienteResumen = {
  id: number
  nombre: string
  telefono: string | null
  email: string | null
  notas: string | null
  compras: number
  total: number
  ultimaVenta: string | null
  telegramVinculado: boolean
}

export function useClientes(filtros: { busqueda: string; pagina: number }) {
  return useQuery({
    queryKey: ['clientes', 'lista', filtros],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const desde = filtros.pagina * POR_PAGINA
      let consulta = supabase
        .from('clientes')
        .select(
          'id, nombre, telefono, email, notas, telegram_chat_id, suscripciones ( precio_venta, fecha_venta, anulada )',
          { count: 'exact' }
        )
        .is('archivado_en', null)
        .order('nombre')
        .range(desde, desde + POR_PAGINA - 1)
      const q = limpiarBusqueda(filtros.busqueda)
      if (q) consulta = consulta.or(`nombre.ilike.%${q}%,telefono.ilike.%${q}%`)

      const { data, error, count } = await consulta
      if (error) throw error
      const filas: ClienteResumen[] = (data ?? []).map((c) => {
        const validas = c.suscripciones.filter((s) => !s.anulada)
        return {
          id: c.id,
          nombre: c.nombre,
          telefono: c.telefono,
          email: c.email,
          notas: c.notas,
          telegramVinculado: c.telegram_chat_id !== null,
          compras: validas.length,
          total: validas.reduce((suma, s) => suma + Number(s.precio_venta), 0),
          ultimaVenta: validas.reduce<string | null>(
            (ultima, s) =>
              !ultima || s.fecha_venta > ultima ? s.fecha_venta : ultima,
            null
          ),
        }
      })
      return { filas, total: count ?? 0 }
    },
  })
}

/** Todas las ventas de un cliente, la más reciente primero. */
export function useHistorialCliente(clienteId: number | null) {
  return useQuery({
    queryKey: ['ventas', 'cliente', clienteId],
    enabled: clienteId !== null,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_suscripciones')
        .select('*')
        .eq('cliente_id', clienteId!)
        .order('fecha_venta', { ascending: false })
        .order('id', { ascending: false })
      if (error) throw error
      return data ?? []
    },
  })
}

export type DatosCliente = {
  nombre: string
  telefono: string | null
  email: string | null
  notas: string | null
}

export function useEditarCliente() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...datos }: DatosCliente & { id: number }) => {
      const { error } = await supabase
        .from('clientes')
        .update(datos)
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['clientes'] })
      void queryClient.invalidateQueries({ queryKey: ['ventas'] })
      void queryClient.invalidateQueries({ queryKey: ['inicio'] })
    },
  })
}

/** Manda un cliente a la papelera por 30 días (sus ventas se quedan). */
export function useArchivarCliente() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase
        .from('clientes')
        .update({ archivado_en: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      for (const clave of ['clientes', 'papelera', 'inicio']) {
        void queryClient.invalidateQueries({ queryKey: [clave] })
      }
    },
  })
}
