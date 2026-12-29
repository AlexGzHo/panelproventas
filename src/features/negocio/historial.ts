import type { Json } from '@/types/database'
import { formatoMoneda } from '@/lib/formato'

export const TABLAS_HISTORIAL: Record<string, string> = {
  clientes: 'Cliente',
  cuentas: 'Cuenta',
  cuenta_perfiles: 'Perfil',
  suscripciones: 'Venta',
  productos: 'Producto',
  plataformas: 'Plataforma',
  proveedores: 'Proveedor',
}

const ACCIONES: Record<string, string> = {
  crear: 'creó',
  editar: 'cambió',
  borrar: 'borró para siempre',
  archivar: 'mandó a la papelera',
  restaurar: 'restauró',
}

const CAMPOS: Record<string, string> = {
  nombre: 'nombre',
  telefono: 'teléfono',
  email: 'correo',
  correo: 'correo',
  usuario: 'usuario',
  enlace: 'enlace',
  notas: 'notas',
  costo: 'costo',
  precio_venta: 'precio',
  fecha_fin: 'vence',
  fecha_inicio: 'inicio',
  fecha_vencimiento: 'vence con el proveedor',
  anulada: 'anulada',
  anulada_motivo: 'motivo',
  activo: 'activo',
  proveedor_id: 'proveedor',
  cuenta_id: 'cuenta',
  cuenta_perfil_id: 'perfil',
  producto_id: 'producto',
  metodo_pago: 'pago',
  vendido_por: 'vendido por',
  contrasena: 'contraseña',
  pin: 'PIN',
  color: 'color',
  logo_url: 'logo',
  campos_acceso: 'datos de acceso',
  duracion_meses: 'duración',
  tipo_cuenta: 'tipo',
  whatsapp: 'WhatsApp',
}

function valor(
  campo: string,
  v: Json | undefined,
  nombreDe: (id: string) => string
): string {
  if (v === null || v === undefined || v === '') return 'vacío'
  if (campo === 'vendido_por') return nombreDe(String(v))
  if (typeof v === 'boolean') return v ? 'sí' : 'no'
  if ((campo === 'costo' || campo === 'precio_venta') && typeof v === 'number')
    return formatoMoneda(v)
  if (Array.isArray(v)) return v.join(', ')
  const texto = String(v)
  return texto.length > 40 ? `${texto.slice(0, 40)}…` : texto
}

/** Convierte una fila del historial en una frase corta. */
export function describirCambio(
  fila: {
    tabla: string
    accion: string
    resumen: string | null
    cambios: Json | null
  },
  nombreDe: (id: string) => string
) {
  const que = `${TABLAS_HISTORIAL[fila.tabla] ?? fila.tabla}${fila.resumen ? ` «${fila.resumen}»` : ''}`
  const titulo = `${ACCIONES[fila.accion] ?? fila.accion} ${que}`
  let detalle = ''
  if (
    fila.accion === 'editar' &&
    fila.cambios &&
    typeof fila.cambios === 'object' &&
    !Array.isArray(fila.cambios)
  ) {
    detalle = Object.entries(fila.cambios)
      .map(([campo, par]) => {
        const nombre = CAMPOS[campo] ?? campo
        if (typeof par === 'string') return `${nombre} ${par}`
        if (Array.isArray(par))
          return `${nombre}: ${valor(campo, par[0], nombreDe)} → ${valor(campo, par[1], nombreDe)}`
        return nombre
      })
      .join(' · ')
  }
  return { titulo, detalle }
}
