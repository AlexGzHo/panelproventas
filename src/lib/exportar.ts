/**
 * Exporta filas a CSV que Excel abre bien en español: UTF-8 con BOM (para
 * tildes y ñ), una fila de títulos y valores entre comillas cuando hace falta.
 */
export type Columna<T> = {
  titulo: string
  valor: (fila: T) => string | number | null | undefined
}

function celda(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined) return ''
  const texto = String(valor)
  return /[",\n\r;]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
}

export function aCsv<T>(filas: T[], columnas: Columna<T>[]): string {
  const lineas = [
    columnas.map((c) => celda(c.titulo)).join(','),
    ...filas.map((f) => columnas.map((c) => celda(c.valor(f))).join(',')),
  ]
  return '\uFEFF' + lineas.join('\r\n')
}

export function descargarCsv<T>(
  nombre: string,
  filas: T[],
  columnas: Columna<T>[]
) {
  const blob = new Blob([aCsv(filas, columnas)], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre.endsWith('.csv') ? nombre : `${nombre}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
