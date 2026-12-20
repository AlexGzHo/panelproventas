import { useQuery } from '@tanstack/react-query'
import { hoyEnLima } from '@/lib/fechas'
import { supabase } from '@/lib/supabase'

export { RANGOS, limitesDeRango, type Rango } from './rangos'

export type VentaReporte = {
  id: number
  fechaVenta: string
  fechaInicio: string
  fechaFin: string
  precio: number
  costo: number
  metodoPago: string | null
  esRenovacion: boolean
  cliente: { id: number; nombre: string; telefono: string | null }
  producto: string
  plataforma: { id: number; nombre: string; color: string | null }
  proveedor: { id: number; nombre: string } | null
}

/** Ventas no anuladas vendidas dentro del rango. */
export function useVentasDelRango(desde: string, hasta: string) {
  return useQuery({
    queryKey: ['reportes', 'ventas', desde, hasta],
    queryFn: async (): Promise<VentaReporte[]> => {
      const { data, error } = await supabase
        .from('suscripciones')
        .select(
          `id, fecha_venta, fecha_inicio, fecha_fin, precio_venta, costo, metodo_pago, renovacion_de,
           clientes ( id, nombre, telefono ),
           productos ( nombre, plataformas ( id, nombre, color ) ),
           cuentas!suscripciones_cuenta_id_fkey ( proveedores ( id, nombre ) )`
        )
        .eq('anulada', false)
        .gte('fecha_venta', desde)
        .lte('fecha_venta', hasta)
        .order('fecha_venta', { ascending: false })
        .range(0, 9999)
      if (error) throw error
      return (data ?? []).map((s) => ({
        id: s.id,
        fechaVenta: s.fecha_venta,
        fechaInicio: s.fecha_inicio,
        fechaFin: s.fecha_fin,
        precio: Number(s.precio_venta),
        costo: Number(s.costo),
        metodoPago: s.metodo_pago,
        esRenovacion: s.renovacion_de !== null,
        cliente: {
          id: s.clientes.id,
          nombre: s.clientes.nombre,
          telefono: s.clientes.telefono,
        },
        producto: s.productos.nombre,
        plataforma: {
          id: s.productos.plataformas.id,
          nombre: s.productos.plataformas.nombre,
          color: s.productos.plataformas.color,
        },
        proveedor: s.cuentas?.proveedores
          ? {
              id: s.cuentas.proveedores.id,
              nombre: s.cuentas.proveedores.nombre,
            }
          : null,
      }))
    },
  })
}

/** Meses del rango desde la vista de ingresos (incluye meses en cero). */
export function useMesesDelRango(desde: string, hasta: string) {
  return useQuery({
    queryKey: ['reportes', 'meses', desde, hasta],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_ingresos_mensuales')
        .select('mes, ventas, ingresos, costos, ganancia')
        .gte('mes', `${desde.slice(0, 7)}-01`)
        .lte('mes', hasta)
        .order('mes')
      if (error) throw error
      return (data ?? []).map((m) => ({
        mes: m.mes ?? '',
        ventas: Number(m.ventas ?? 0),
        ingresos: Number(m.ingresos ?? 0),
        ganancia: Number(m.ganancia ?? 0),
      }))
    },
  })
}

/**
 * Tasa de renovación: de las ventas que terminaron dentro del rango (ya
 * vencidas), cuántas se renovaron.
 */
export function useRenovacion(desde: string, hasta: string) {
  return useQuery({
    queryKey: ['reportes', 'renovacion', desde, hasta],
    queryFn: async () => {
      const ayer = sumarDias(hoyEnLima(), -1)
      const tope = hasta < ayer ? hasta : ayer
      if (tope < desde) return { terminadas: 0, renovadas: 0 }
      const { data, error } = await supabase
        .from('v_suscripciones')
        .select('estado')
        .in('estado', ['renovada', 'vencida'])
        .gte('fecha_fin', desde)
        .lte('fecha_fin', tope)
        .range(0, 9999)
      if (error) throw error
      const filas = data ?? []
      return {
        terminadas: filas.length,
        renovadas: filas.filter((f) => f.estado === 'renovada').length,
      }
    },
  })
}

/** Perfiles de cuentas activas que hoy no tienen una venta vigente. */
export function usePerfilesOcupados() {
  return useQuery({
    queryKey: ['reportes', 'perfiles-ocupados'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('suscripciones')
        .select('cuenta_perfil_id')
        .eq('anulada', false)
        .gte('fecha_fin', hoyEnLima())
        .not('cuenta_perfil_id', 'is', null)
        .range(0, 9999)
      if (error) throw error
      return new Set((data ?? []).map((s) => s.cuenta_perfil_id as number))
    },
  })
}

function sumarDias(fecha: string, dias: number) {
  const d = new Date(`${fecha}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}
