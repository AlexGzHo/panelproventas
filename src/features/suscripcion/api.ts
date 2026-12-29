import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Database } from '@/types/database'
import { useAuthStore } from '@/stores/auth-store'
import { supabase } from '@/lib/supabase'

export type MiSuscripcion =
  Database['public']['Functions']['mi_suscripcion']['Returns'][number] & {
    /** Rol dentro del negocio; el dueño se sabe por es_dueno. */
    rol_negocio: string
  }

export type EstadoSuscripcion =
  | 'prueba'
  | 'activo'
  | 'por_vencer'
  | 'solo_lectura'
  | 'bloqueado'
  | 'suspendido'
  | 'admin'

export const ESTADOS_SUSCRIPCION: Record<
  EstadoSuscripcion,
  { etiqueta: string; tono: 'neutral' | 'positivo' | 'atencion' | 'negativo' }
> = {
  prueba: { etiqueta: 'Prueba gratis', tono: 'neutral' },
  activo: { etiqueta: 'Activo', tono: 'positivo' },
  por_vencer: { etiqueta: 'Por vencer', tono: 'atencion' },
  solo_lectura: { etiqueta: 'Solo lectura', tono: 'atencion' },
  bloqueado: { etiqueta: 'Vencido', tono: 'negativo' },
  suspendido: { etiqueta: 'Suspendido', tono: 'negativo' },
  admin: { etiqueta: 'Admin', tono: 'neutral' },
}

/** Estado de la suscripción del negocio de quien usa el panel. */
export function useSuscripcion() {
  const yo = useAuthStore((e) => e.user?.id)
  return useQuery({
    queryKey: ['suscripcion', yo],
    enabled: Boolean(yo),
    queryFn: async () => {
      const [suscripcion, perfil] = await Promise.all([
        supabase.rpc('mi_suscripcion'),
        supabase.from('perfiles').select('rol_negocio').eq('id', yo!).single(),
      ])
      if (suscripcion.error) throw suscripcion.error
      if (perfil.error) throw perfil.error
      const s = suscripcion.data?.[0]
      return s ? ({ ...s, ...perfil.data } as MiSuscripcion) : null
    },
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    refetchInterval: 5 * 60_000,
  })
}

/** Mientras carga se asume que sí, para no bloquear botones por un instante. */
export function usePuedeEscribir() {
  const { data } = useSuscripcion()
  return data ? data.puede_escribir : true
}

/**
 * Dueño y socio ven costos, ganancia y proveedores, y cambian catálogo y
 * cuentas. Aquí solo se decide qué mostrar: quien lo impide es la base.
 */
export function useVeTodo() {
  const { data: s } = useSuscripcion()
  return Boolean(s && (s.es_dueno || s.en_soporte || s.rol_negocio === 'socio'))
}

export const ROLES: Record<string, string> = {
  dueno: 'Dueño',
  socio: 'Socio',
  vendedor: 'Vendedor',
}

export function useRolTexto() {
  const { data: s } = useSuscripcion()
  if (!s) return ''
  if (s.es_admin) return 'Admin de la plataforma'
  return ROLES[s.es_dueno ? 'dueno' : s.rol_negocio] ?? ''
}

export type Pago = {
  id: number
  monto: number
  metodo: string
  numero_operacion: string
  comprobante_path: string | null
  estado: 'pendiente' | 'aprobado' | 'rechazado'
  motivo_rechazo: string | null
  dias: number
  creado_en: string
  revisado_en: string | null
}

export function useMisPagos() {
  return useQuery({
    queryKey: ['suscripcion', 'pagos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pagos')
        .select(
          'id, monto, metodo, numero_operacion, comprobante_path, estado, motivo_rechazo, dias, creado_en, revisado_en'
        )
        .order('creado_en', { ascending: false })
        .limit(24)
      if (error) throw error
      return (data ?? []) as Pago[]
    },
  })
}

export const TIPOS_COMPROBANTE = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]
export const MAXIMO_COMPROBANTE = 5 * 1024 * 1024

export function useSubirPago() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (datos: {
      negocioId: number
      monto: number
      metodo: string
      numeroOperacion: string
      archivo: File
    }) => {
      if (!TIPOS_COMPROBANTE.includes(datos.archivo.type)) {
        throw new Error('Sube una foto (PNG, JPG o WEBP) o un PDF.')
      }
      if (datos.archivo.size > MAXIMO_COMPROBANTE) {
        throw new Error('El archivo pesa más de 5 MB.')
      }
      const extension =
        datos.archivo.name.split('.').pop()?.toLowerCase() || 'png'
      const ruta = `${datos.negocioId}/${crypto.randomUUID()}.${extension}`
      const subida = await supabase.storage
        .from('comprobantes')
        .upload(ruta, datos.archivo, { contentType: datos.archivo.type })
      if (subida.error) throw subida.error

      const { error } = await supabase.from('pagos').insert({
        monto: datos.monto,
        metodo: datos.metodo,
        numero_operacion: datos.numeroOperacion.trim(),
        comprobante_path: ruta,
      })
      if (error) {
        if (error.code === '23505') {
          throw new Error('Ese número de operación ya se registró antes.')
        }
        throw error
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suscripcion'] })
    },
  })
}

/** Enlace temporal (5 minutos) para ver un comprobante privado. */
export async function verComprobante(ruta: string) {
  const { data, error } = await supabase.storage
    .from('comprobantes')
    .createSignedUrl(ruta, 300)
  if (error) throw error
  window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
}

export function useRenombrarNegocio() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (nombre: string) => {
      const { error } = await supabase.rpc('renombrar_negocio', {
        p_nombre: nombre,
      })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['suscripcion'] }),
  })
}
