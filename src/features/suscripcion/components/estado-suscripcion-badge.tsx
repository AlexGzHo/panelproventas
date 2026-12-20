import { cn } from '@/lib/utils'
import { ESTADOS_SUSCRIPCION, type EstadoSuscripcion } from '../api'

const CLASE = {
  positivo: 'bg-estado-vigente-bg text-estado-vigente-text',
  atencion: 'bg-estado-por-vencer-bg text-estado-por-vencer-text',
  negativo: 'bg-estado-vencida-bg text-estado-vencida-text',
  neutral: 'bg-estado-renovada-bg text-estado-renovada-text',
} as const

export function EstadoSuscripcionBadge({ estado }: { estado: string }) {
  const e =
    ESTADOS_SUSCRIPCION[estado as EstadoSuscripcion] ??
    ESTADOS_SUSCRIPCION.activo
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        CLASE[e.tono]
      )}
    >
      {e.etiqueta}
    </span>
  )
}
