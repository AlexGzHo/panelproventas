import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export type TablaPapelera = 'clientes' | 'cuentas' | 'cuenta_perfiles'

export type ElementoPapelera = {
  tabla: TablaPapelera
  id: number
  titulo: string
  detalle: string
  archivadoEn: string
  conVentas: boolean
}

export const DIAS_PAPELERA = 30

export function diasRestantes(archivadoEn: string, ahora = Date.now()) {
  const pasados = Math.floor((ahora - Date.parse(archivadoEn)) / 86_400_000)
  return Math.max(0, DIAS_PAPELERA - pasados)
}

export function usePapelera() {
  return useQuery({
    queryKey: ['papelera'],
    queryFn: async (): Promise<ElementoPapelera[]> => {
      const [clientes, cuentas, perfiles] = await Promise.all([
        supabase
          .from('clientes')
          .select('id, nombre, telefono, archivado_en, suscripciones ( count )')
          .not('archivado_en', 'is', null)
          .order('archivado_en', { ascending: false }),
        supabase
          .from('cuentas')
          .select(
            'id, correo, usuario, archivado_en, plataformas ( nombre ), suscripciones ( count )'
          )
          .not('archivado_en', 'is', null)
          .order('archivado_en', { ascending: false }),
        supabase
          .from('cuenta_perfiles')
          .select(
            'id, nombre, archivado_en, cuentas ( correo, usuario, archivado_en, plataformas ( nombre ) )'
          )
          .not('archivado_en', 'is', null)
          .order('archivado_en', { ascending: false }),
      ])
      for (const r of [clientes, cuentas, perfiles]) if (r.error) throw r.error

      const cuenta = (n: number | undefined) => (n ?? 0) > 0
      return [
        ...(clientes.data ?? []).map((c) => ({
          tabla: 'clientes' as const,
          id: c.id,
          titulo: c.nombre,
          detalle: c.telefono ?? 'Cliente',
          archivadoEn: c.archivado_en!,
          conVentas: cuenta(c.suscripciones[0]?.count),
        })),
        ...(cuentas.data ?? []).map((c) => ({
          tabla: 'cuentas' as const,
          id: c.id,
          titulo: `${c.plataformas.nombre} · ${c.correo ?? c.usuario ?? 'sin correo'}`,
          detalle: 'Cuenta con sus perfiles',
          archivadoEn: c.archivado_en!,
          conVentas: cuenta(c.suscripciones[0]?.count),
        })),
        ...(perfiles.data ?? [])
          // Los perfiles de una cuenta borrada se restauran con la cuenta
          .filter((p) => !p.cuentas.archivado_en)
          .map((p) => ({
            tabla: 'cuenta_perfiles' as const,
            id: p.id,
            titulo: `Perfil «${p.nombre}»`,
            detalle: `${p.cuentas.plataformas.nombre} · ${p.cuentas.correo ?? p.cuentas.usuario ?? ''}`,
            archivadoEn: p.archivado_en!,
            conVentas: false,
          })),
      ]
    },
  })
}

function useInvalidar() {
  const qc = useQueryClient()
  return () => {
    for (const clave of [
      'papelera',
      'clientes',
      'cuentas',
      'inicio',
      'ventas',
    ]) {
      void qc.invalidateQueries({ queryKey: [clave] })
    }
  }
}

export function useRestaurar() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: async ({ tabla, id }: { tabla: TablaPapelera; id: number }) => {
      const { error } = await supabase
        .from(tabla)
        .update({ archivado_en: null })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidar,
  })
}

export function useBorrarDefinitivo() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: async ({ tabla, id }: { tabla: TablaPapelera; id: number }) => {
      const { error } = await supabase.from(tabla).delete().eq('id', id)
      if (error) {
        if (error.code === '23503') {
          throw new Error(
            'Tiene ventas registradas y las ventas no se borran. Se queda en la papelera, sin estorbar en tus listas.'
          )
        }
        throw error
      }
    },
    onSuccess: invalidar,
  })
}
