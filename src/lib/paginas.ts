const TAMANO = 1000

/**
 * Trae todas las filas de una consulta, de 1000 en 1000: Supabase nunca
 * entrega más por pedido, aunque se pida un rango mayor. La consulta debe
 * tener un orden fijo para no repetir ni saltarse filas.
 */
export async function todasLasFilas<T>(
  pagina: (
    desde: number,
    hasta: number
  ) => PromiseLike<{ data: T[] | null; error: unknown }>
): Promise<T[]> {
  const filas: T[] = []
  for (;;) {
    const { data, error } = await pagina(
      filas.length,
      filas.length + TAMANO - 1
    )
    if (error) throw error
    filas.push(...(data ?? []))
    if ((data?.length ?? 0) < TAMANO) return filas
  }
}
