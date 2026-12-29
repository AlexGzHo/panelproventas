import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { TablesInsert } from '@/types/database'
import { supabase } from '@/lib/supabase'
import { costosDelNegocio } from '@/features/cuentas/api'
import { camposDePlataforma, type CampoAcceso } from '@/features/cuentas/campos'

export const TIPOS_CUENTA = [
  { valor: 'perfil', etiqueta: 'Perfil' },
  { valor: 'cuenta_completa', etiqueta: 'Cuenta completa' },
  { valor: 'compartida', etiqueta: 'Compartida' },
  { valor: 'otro', etiqueta: 'Otro' },
] as const

export type PlataformaCatalogo = {
  id: number
  nombre: string
  color: string | null
  logoUrl: string | null
  activo: boolean
  campos: CampoAcceso[]
  /** Común: la publica la administración y la ven todos los negocios. */
  comun: boolean
}

export type ProductoCatalogo = {
  id: number
  plataformaId: number
  plataforma: string
  color: string | null
  nombre: string
  tipoCuenta: string
  duracionMeses: number
  precio: number
  /** null: quien mira es vendedor y no ve costos. */
  costo: number | null
  activo: boolean
}

export type ProveedorCatalogo = {
  id: number
  nombre: string
  whatsapp: string | null
  notas: string | null
  activo: boolean
  cuentas: number
}

export function usePlataformasCatalogo(
  opciones: { soloComunes?: boolean } = {}
) {
  return useQuery({
    queryKey: [
      'catalogo',
      'plataformas',
      opciones.soloComunes ? 'comunes' : 'todas',
    ],
    queryFn: async (): Promise<PlataformaCatalogo[]> => {
      let consulta = supabase
        .from('plataformas')
        .select(
          'id, nombre, color, logo_url, activo, campos_acceso, negocio_id'
        )
        .order('nombre')
      if (opciones.soloComunes) consulta = consulta.is('negocio_id', null)
      const { data, error } = await consulta
      if (error) throw error
      return (data ?? []).map((p) => ({
        id: p.id,
        nombre: p.nombre,
        color: p.color,
        logoUrl: p.logo_url,
        activo: p.activo,
        campos: camposDePlataforma(p.campos_acceso),
        comun: p.negocio_id === null,
      }))
    },
  })
}

export function useProductosCatalogo() {
  return useQuery({
    queryKey: ['catalogo', 'productos'],
    queryFn: async (): Promise<ProductoCatalogo[]> => {
      const costos = await costosDelNegocio()
      const { data, error } = await supabase
        .from('productos')
        .select(
          'id, nombre, tipo_cuenta, duracion_meses, precio_venta, activo, plataformas ( id, nombre, color )'
        )
      if (error) throw error
      return (data ?? [])
        .map((p) => ({
          id: p.id,
          plataformaId: p.plataformas.id,
          plataforma: p.plataformas.nombre,
          color: p.plataformas.color,
          nombre: p.nombre,
          tipoCuenta: p.tipo_cuenta,
          duracionMeses: p.duracion_meses,
          precio: Number(p.precio_venta),
          costo: costos?.productos[p.id] ?? null,
          activo: p.activo,
        }))
        .sort(
          (a, b) =>
            a.plataforma.localeCompare(b.plataforma) ||
            a.duracionMeses - b.duracionMeses ||
            a.nombre.localeCompare(b.nombre)
        )
    },
  })
}

export function useProveedoresCatalogo() {
  return useQuery({
    queryKey: ['catalogo', 'proveedores'],
    queryFn: async (): Promise<ProveedorCatalogo[]> => {
      const { data, error } = await supabase
        .from('proveedores')
        .select('id, nombre, whatsapp, notas, activo, cuentas ( id )')
        .order('nombre')
      if (error) throw error
      return (data ?? []).map((p) => ({
        id: p.id,
        nombre: p.nombre,
        whatsapp: p.whatsapp,
        notas: p.notas,
        activo: p.activo,
        cuentas: p.cuentas.length,
      }))
    },
  })
}

function useInvalidarCatalogo() {
  const queryClient = useQueryClient()
  return () => {
    for (const clave of [
      'catalogo',
      'productos',
      'plataformas',
      'proveedores',
      'cuentas',
      'ventas',
      'inicio',
    ]) {
      void queryClient.invalidateQueries({ queryKey: [clave] })
    }
  }
}

function errorAmigable(error: { code?: string; message?: string }) {
  if (error.code === '23505' && !/duplicate key/i.test(error.message ?? '')) {
    return new Error(error.message)
  }
  if (error.code === '23505') return new Error('Ya existe uno con ese nombre.')
  return error
}

export function useGuardarPlataforma() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: async ({
      id,
      ...datos
    }: Omit<TablesInsert<'plataformas'>, 'id'> & { id?: number }) => {
      const { data, error } = id
        ? await supabase
            .from('plataformas')
            .update(datos)
            .eq('id', id)
            .select('id')
        : await supabase.from('plataformas').insert(datos).select('id')
      if (error) throw errorAmigable(error)
      if (!data?.length) {
        throw new Error(
          'Esta plataforma es común: solo la administración puede cambiarla.'
        )
      }
    },
    onSuccess: invalidar,
  })
}

export function useGuardarProducto() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: async ({
      id,
      ...datos
    }: Omit<TablesInsert<'productos'>, 'id'> & { id?: number }) => {
      const { error } = id
        ? await supabase.from('productos').update(datos).eq('id', id)
        : await supabase.from('productos').insert(datos)
      if (error) throw errorAmigable(error)
    },
    onSuccess: invalidar,
  })
}

export function useGuardarProveedor() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: async ({
      id,
      ...datos
    }: Omit<TablesInsert<'proveedores'>, 'id'> & { id?: number }) => {
      const { error } = id
        ? await supabase.from('proveedores').update(datos).eq('id', id)
        : await supabase.from('proveedores').insert(datos)
      if (error) throw errorAmigable(error)
    },
    onSuccess: invalidar,
  })
}
