import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { TablesUpdate } from '@/types/database'
import { useRecordatorioStore } from '@/stores/recordatorio-store'
import { PLANTILLA_FABRICA } from '@/lib/plantilla-aviso'
import { supabase } from '@/lib/supabase'
import { useSuscripcion } from '@/features/suscripcion/api'

export function useAjustesAvisos(
  opciones: { esperandoTelegram?: boolean } = {}
) {
  return useQuery({
    queryKey: ['avisos', 'ajustes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ajustes_negocio')
        .select(
          'negocio_id, nombre_visible, plantilla_aviso, dias_aviso, pago_texto, avisos_activos, avisar_clientes, telegram_chat_id, telegram_nombre, telegram_conectado_en, actualizado_en'
        )
        .maybeSingle()
      if (error) throw error
      return data
    },
    // Mientras se espera que el vendedor abra el bot, se revisa cada 3 s
    refetchInterval: (consulta) =>
      opciones.esperandoTelegram && !consulta.state.data?.telegram_chat_id
        ? 3000
        : false,
  })
}

export function useGuardarAjustesAvisos() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (datos: TablesUpdate<'ajustes_negocio'>) => {
      const { data, error } = await supabase
        .from('ajustes_negocio')
        .update(datos)
        .not('negocio_id', 'is', null)
        .select('negocio_id')
      if (error) throw error
      if (!data?.length)
        throw new Error('No se pudo guardar: tu panel está en solo lectura.')
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['avisos'] }),
  })
}

/** Usuario del bot y nombre de la plataforma (los pone la admin). */
export function usePlataformaInfo() {
  return useQuery({
    queryKey: ['configuracion', 'publica'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('configuracion')
        .select('telegram_bot, nombre_plataforma')
        .single()
      if (error) throw error
      return data
    },
    staleTime: 10 * 60_000,
  })
}

export function enlaceBot(bot: string | null | undefined, codigo: string) {
  return bot ? `https://t.me/${bot.replace(/^@/, '')}?start=${codigo}` : null
}

export async function codigoTelegramVendedor() {
  const { data, error } = await supabase.rpc('codigo_telegram_vendedor')
  if (error) throw error
  return data
}

export function useDesconectarTelegram() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('desconectar_telegram_vendedor')
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['avisos'] }),
  })
}

export function useEnviarPrueba() {
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('enviar-avisos', {
        body: { prueba: true },
      })
      if (error) {
        const detalle = await (error as { context?: Response }).context
          ?.json()
          .catch(() => null)
        throw new Error(
          detalle?.error ??
            'No se pudo enviar la prueba. ¿Ya está configurado el bot?'
        )
      }
      return data
    },
  })
}

export function useAvisosRecientes() {
  return useQuery({
    queryKey: ['avisos', 'recientes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('avisos_enviados')
        .select(
          'id, destino, dias, estado, intentos, reclamado_en, enviado_en, suscripciones ( clientes ( nombre ) )'
        )
        .order('reclamado_en', { ascending: false })
        .limit(15)
      if (error) throw error
      return data ?? []
    },
  })
}

export async function codigoTelegramCliente(clienteId: number) {
  const { data, error } = await supabase.rpc('codigo_telegram_cliente', {
    p_cliente: clienteId,
  })
  if (error) throw error
  return data
}

export function useDesvincularCliente() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (clienteId: number) => {
      const { error } = await supabase.rpc('desvincular_telegram_cliente', {
        p_cliente: clienteId,
      })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clientes'] }),
  })
}

/**
 * Plantilla, forma de pago y firma con que se arman los avisos (WhatsApp y
 * Telegram). Si el negocio no cambió la plantilla de fábrica pero tenía un
 * mensaje guardado en este equipo (versión anterior), se usa ese.
 */
export function usePlantillaAvisos() {
  const { data: ajustes } = useAjustesAvisos()
  const { data: suscripcion } = useSuscripcion()
  const local = useRecordatorioStore()
  const plantillaDb = ajustes?.plantilla_aviso ?? PLANTILLA_FABRICA
  const usarLocal =
    plantillaDb === PLANTILLA_FABRICA && local.plantilla.trim() !== ''
  return {
    plantilla: usarLocal ? local.plantilla : plantillaDb,
    pago: ajustes?.pago_texto || local.pago,
    vendedor:
      ajustes?.nombre_visible?.trim() || suscripcion?.negocio_nombre || '',
  }
}
