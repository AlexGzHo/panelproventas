import type { TablesInsert } from './database'

type InsertSuscripcion = TablesInsert<'suscripciones'>
type CompletadosPorLaBase = 'precio_venta' | 'costo' | 'fecha_fin'

/**
 * Datos para registrar una venta. Precio, costo y fecha de fin son opcionales
 * porque el trigger `completar_suscripcion` los toma del catálogo. Los tipos
 * generados los marcan obligatorios (columnas NOT NULL sin default); usa este
 * tipo en lugar de `TablesInsert<'suscripciones'>` al insertar ventas.
 */
export type NuevaVenta = Omit<InsertSuscripcion, CompletadosPorLaBase> &
  Partial<Pick<InsertSuscripcion, CompletadosPorLaBase>>
