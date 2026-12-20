import { cn } from '@/lib/utils'

const ESTILO: Record<string, { etiqueta: string; clase: string }> = {
  vigente: {
    etiqueta: 'Vigente',
    clase: 'bg-estado-vigente-bg text-estado-vigente-text',
  },
  por_vencer: {
    etiqueta: 'Por vencer',
    clase: 'bg-estado-por-vencer-bg text-estado-por-vencer-text',
  },
  vencida: {
    etiqueta: 'Vencida',
    clase: 'bg-estado-vencida-bg text-estado-vencida-text',
  },
  renovada: {
    etiqueta: 'Renovada',
    clase: 'bg-estado-renovada-bg text-estado-renovada-text',
  },
  anulada: {
    etiqueta: 'Anulada',
    clase: 'bg-estado-anulada-bg text-estado-anulada-text line-through',
  },
}

export function EstadoBadge({
  estado,
  dias,
}: {
  estado: string | null
  dias?: number | null
}) {
  const e = ESTILO[estado ?? ''] ?? ESTILO.vigente
  const detalle =
    (estado === 'por_vencer' || estado === 'vigente') && dias != null
      ? dias === 0
        ? 'hoy'
        : `${dias} d`
      : estado === 'vencida' && dias != null
        ? `hace ${Math.abs(dias)} d`
        : null
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        e.clase
      )}
    >
      {e.etiqueta}
      {detalle && <span className='font-normal opacity-80'>· {detalle}</span>}
    </span>
  )
}
