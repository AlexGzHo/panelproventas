import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type { Tables, TablesInsert } from '@/types/database'
import type { NuevaVenta } from '@/types/ventas'
import { hoyEnLima } from '@/lib/fechas'
import { supabase } from '@/lib/supabase'

export type VentaFila = Tables<'v_suscripciones'>

export const ESTADOS = [
  { valor: 'todas', etiqueta: 'Todas' },
  { valor: 'vigente', etiqueta: 'Vigentes' },
  { valor: 'por_vencer', etiqueta: 'Por vencer' },
  { valor: 'vencida', etiqueta: 'Vencidas' },
  { valor: 'renovada', etiqueta: 'Renovadas' },
  { valor: 'anulada', etiqueta: 'Anuladas' },
] as const

export const TODOS_LOS_VENDEDORES = 'todos'

export type FiltroEstado = (typeof ESTADOS)[number]['valor']

export const POR_PAGINA = 25

export const METODOS_PAGO = [
  { valor: 'yape', etiqueta: 'Yape' },
  { valor: 'plin', etiqueta: 'Plin' },
  { valor: 'transferencia', etiqueta: 'Transferencia' },
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'otro', etiqueta: 'Otro' },
] as const

/** Quita caracteres que PostgREST interpreta en filtros. */
export function limpiarBusqueda(q: string) {
  return q.replace(/[%,()*\\]/g, ' ').trim()
}

/** Todas las ventas del filtro actual (sin paginar), para exportar. */
export async function ventasParaExportar(filtros: {
  estado: FiltroEstado
  busqueda: string
  vendedor: string
}) {
  let consulta = supabase
    .from('v_suscripciones')
    .select('*')
    .order('fecha_venta', { ascending: false })
    .order('id', { ascending: false })
    .range(0, 9999)
  if (filtros.estado !== 'todas')
    consulta = consulta.eq('estado', filtros.estado)
  if (filtros.vendedor !== TODOS_LOS_VENDEDORES)
    consulta = consulta.eq('vendido_por', filtros.vendedor)
  const q = limpiarBusqueda(filtros.busqueda)
  if (q)
    consulta = consulta.or(
      `cliente_nombre.ilike.%${q}%,cliente_telefono.ilike.%${q}%,plataforma_nombre.ilike.%${q}%`
    )
  const { data, error } = await consulta
  if (error) throw error
  return data ?? []
}

export function useVentas(filtros: {
  estado: FiltroEstado
  busqueda: string
  vendedor: string
  pagina: number
}) {
  return useQuery({
    queryKey: ['ventas', filtros],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const desde = filtros.pagina * POR_PAGINA
      let consulta = supabase
        .from('v_suscripciones')
        .select('*', { count: 'exact' })
        .order('fecha_venta', { ascending: false })
        .order('id', { ascending: false })
        .range(desde, desde + POR_PAGINA - 1)

      if (filtros.estado !== 'todas')
        consulta = consulta.eq('estado', filtros.estado)
      if (filtros.vendedor !== TODOS_LOS_VENDEDORES)
        consulta = consulta.eq('vendido_por', filtros.vendedor)
      const q = limpiarBusqueda(filtros.busqueda)
      if (q)
        consulta = consulta.or(
          `cliente_nombre.ilike.%${q}%,cliente_telefono.ilike.%${q}%,plataforma_nombre.ilike.%${q}%`
        )

      const { data, error, count } = await consulta
      if (error) throw error
      return { filas: data ?? [], total: count ?? 0 }
    },
  })
}

/** Personas del negocio. Con una sola activa no hace falta elegir vendedor. */
export function useVendedores() {
  const { data } = useQuery({
    queryKey: ['vendedores'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('vendedores_del_negocio')
      if (error) throw error
      return data ?? []
    },
  })
  const todos = data ?? []
  return {
    todos,
    activos: todos.filter((v) => v.activo),
    hayVarios: todos.length > 1,
    nombreDe: (id: string | null | undefined) =>
      todos.find((v) => v.id === id)?.nombre ?? 'Sin vendedor',
  }
}

export type ProductoVenta = {
  id: number
  nombre: string
  precio: number
  duracionMeses: number
  plataforma: { id: number; nombre: string; color: string | null }
}

export function useProductosActivos() {
  return useQuery({
    queryKey: ['productos', 'activos'],
    queryFn: async (): Promise<ProductoVenta[]> => {
      const { data, error } = await supabase
        .from('productos')
        .select(
          'id, nombre, precio_venta, duracion_meses, plataformas ( id, nombre, color, activo )'
        )
        .eq('activo', true)
        .order('nombre')
      if (error) throw error
      return (data ?? [])
        .filter((p) => p.plataformas.activo)
        .map((p) => ({
          id: p.id,
          nombre: p.nombre,
          precio: p.precio_venta,
          duracionMeses: p.duracion_meses,
          plataforma: {
            id: p.plataformas.id,
            nombre: p.plataformas.nombre,
            color: p.plataformas.color,
          },
        }))
        .sort(
          (a, b) =>
            a.plataforma.nombre.localeCompare(b.plataforma.nombre) ||
            a.nombre.localeCompare(b.nombre)
        )
    },
  })
}

export function useBuscarClientes(busqueda: string) {
  const q = limpiarBusqueda(busqueda)
  return useQuery({
    queryKey: ['clientes', 'buscar', q],
    enabled: q.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clientes')
        .select('id, nombre, telefono')
        .is('archivado_en', null)
        .or(`nombre.ilike.%${q}%,telefono.ilike.%${q}%`)
        .order('nombre')
        .limit(8)
      if (error) throw error
      return data ?? []
    },
  })
}

export type DatosNuevaVenta = Omit<NuevaVenta, 'cliente_id'> & {
  cliente_id?: number
  nuevo_cliente?: { nombre: string; telefono?: string }
}

export function useCrearVenta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      nuevo_cliente,
      cliente_id,
      ...venta
    }: DatosNuevaVenta) => {
      let clienteId = cliente_id
      if (!clienteId && nuevo_cliente) {
        const { data, error } = await supabase
          .from('clientes')
          .insert({
            nombre: nuevo_cliente.nombre,
            telefono: nuevo_cliente.telefono || null,
          })
          .select('id')
          .single()
        if (error) throw error
        clienteId = data.id
      }
      if (!clienteId) throw new Error('Elige o crea un cliente')

      // Precio, costo y fecha de fin los completa la base desde el catálogo
      const fila: NuevaVenta = { ...venta, cliente_id: clienteId }
      // Los tipos generados piden precio, costo y fecha_fin aunque el trigger
      // los complete; NuevaVenta los deja opcionales.
      const { data, error } = await supabase
        .from('suscripciones')
        .insert(fila as TablesInsert<'suscripciones'>)
        .select('id')
        .single()
      if (error) throw error
      return data.id
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ventas'] })
      void queryClient.invalidateQueries({ queryKey: ['inicio'] })
      void queryClient.invalidateQueries({ queryKey: ['clientes'] })
      void queryClient.invalidateQueries({ queryKey: ['cuentas'] })
      void queryClient.invalidateQueries({ queryKey: ['reportes'] })
    },
  })
}

export function useCambiarVendedor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, vendedor }: { id: number; vendedor: string }) => {
      const { error } = await supabase
        .from('suscripciones')
        .update({ vendido_por: vendedor })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ventas'] })
      void queryClient.invalidateQueries({ queryKey: ['reportes'] })
      void queryClient.invalidateQueries({ queryKey: ['negocio'] })
    },
  })
}

export function useAnularVenta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, motivo }: { id: number; motivo: string }) => {
      const { error } = await supabase
        .from('suscripciones')
        .update({ anulada: true, anulada_motivo: motivo })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ventas'] })
      void queryClient.invalidateQueries({ queryKey: ['inicio'] })
      void queryClient.invalidateQueries({ queryKey: ['cuentas'] })
      void queryClient.invalidateQueries({ queryKey: ['reportes'] })
    },
  })
}

/**
 * Pasa a un cliente a otra cuenta o perfil, por ejemplo si la cuenta se cayó.
 * Cambia la venta elegida y, si tenía cuenta, también las demás ventas
 * vigentes del mismo cliente en esa misma cuenta y perfil (su renovación ya
 * pagada), para que no queden repartidas.
 */
export function useCambiarCuentaVenta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      ventaId,
      cuentaId,
      perfilId,
    }: {
      ventaId: number
      cuentaId: number
      perfilId: number | null
    }) => {
      const { data: venta, error: errorVenta } = await supabase
        .from('suscripciones')
        .select('id, cliente_id, cuenta_id, cuenta_perfil_id')
        .eq('id', ventaId)
        .single()
      if (errorVenta) throw errorVenta

      const cambio = { cuenta_id: cuentaId, cuenta_perfil_id: perfilId }
      let consulta = supabase.from('suscripciones').update(cambio)
      if (venta.cuenta_id === null) {
        consulta = consulta.eq('id', ventaId)
      } else {
        consulta = consulta
          .eq('cliente_id', venta.cliente_id)
          .eq('cuenta_id', venta.cuenta_id)
          .eq('anulada', false)
          .gte('fecha_fin', hoyEnLima())
        consulta =
          venta.cuenta_perfil_id === null
            ? consulta.is('cuenta_perfil_id', null)
            : consulta.eq('cuenta_perfil_id', venta.cuenta_perfil_id)
      }
      const { error } = await consulta
      if (error) throw error
    },
    onSuccess: () => {
      for (const clave of [
        'ventas',
        'inicio',
        'clientes',
        'cuentas',
        'reportes',
      ]) {
        void queryClient.invalidateQueries({ queryKey: [clave] })
      }
    },
  })
}
