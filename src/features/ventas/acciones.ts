import { useNuevaVentaStore } from '@/stores/nueva-venta-store'
import { useRecordatorioStore } from '@/stores/recordatorio-store'
import { diasHasta, fechaCorta, hoyEnLima } from '@/lib/fechas'
import { formatoMoneda } from '@/lib/formato'
import { enlaceWhatsApp, mensajeRecordatorio } from '@/lib/whatsapp'
import type { VentaFila } from './api'

/** Estados en los que una venta se puede renovar o recordar. */
export const RENOVABLES = new Set(['vigente', 'por_vencer', 'vencida'])

/** Renovar y recordar por WhatsApp: las usan Ventas e Inicio. */
export function useAccionesVenta() {
  const { abrirRenovacion } = useNuevaVentaStore()
  const { plantilla, pago } = useRecordatorioStore()

  function renovar(v: VentaFila) {
    if (!v.id || !v.cliente_id || !v.producto_id) return
    const hoy = hoyEnLima()
    // Si aún no venció, la nueva empieza cuando termina la anterior
    const fechaInicio = v.fecha_fin && v.fecha_fin > hoy ? v.fecha_fin : hoy
    abrirRenovacion({
      renovacionDe: v.id,
      clienteId: v.cliente_id,
      clienteNombre: v.cliente_nombre ?? undefined,
      clienteTelefono: v.cliente_telefono,
      productoId: v.producto_id,
      fechaInicio,
    })
  }

  function enlaceRecordatorio(v: VentaFila) {
    if (!v.fecha_fin || !v.cliente_nombre) return null
    return enlaceWhatsApp(
      v.cliente_telefono,
      mensajeRecordatorio({
        cliente: v.cliente_nombre,
        plataforma: v.plataforma_nombre ?? 'tu servicio',
        fechaFin: fechaCorta(v.fecha_fin),
        diasRestantes: v.dias_restantes ?? diasHasta(v.fecha_fin),
        precio:
          v.precio_venta != null ? formatoMoneda(v.precio_venta) : undefined,
        pago,
        plantilla,
      })
    )
  }

  return { renovar, enlaceRecordatorio }
}
