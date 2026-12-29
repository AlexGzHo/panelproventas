import { type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Eye, Info, TriangleAlert } from 'lucide-react'
import { fechaCorta } from '@/lib/fechas'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useSuscripcion } from '../api'

const plural = (n: number, uno: string, varios: string) =>
  `${n} ${n === 1 ? uno : varios}`

/** Franja superior: prueba, vencimiento, solo lectura o modo soporte. */
export function AvisoSuscripcion() {
  const { data: s } = useSuscripcion()
  const qc = useQueryClient()
  if (!s) return null

  if (s.en_soporte) {
    const salir = async () => {
      await supabase.rpc('admin_salir_soporte')
      qc.clear()
      window.location.assign('/admin')
    }
    return (
      <Franja
        tono='info'
        icono={<Eye className='size-4' />}
        mensaje={`Estás viendo «${s.negocio_nombre}» en modo soporte. Solo puedes mirar: no ves contraseñas ni puedes cambiar nada.`}
        accion={
          <Button size='sm' variant='outline' onClick={salir}>
            Salir del soporte
          </Button>
        }
      />
    )
  }

  const dias = s.dias_restantes ?? 0
  const irASuscripcion = s.es_dueno && (
    <Button asChild size='sm' variant='outline'>
      <Link to='/mi-suscripcion'>Mi suscripción</Link>
    </Button>
  )

  if (s.pago_pendiente && s.estado !== 'activo') {
    return (
      <Franja
        tono='info'
        icono={<Info className='size-4' />}
        mensaje='Recibimos tu comprobante y lo estamos revisando.'
        accion={irASuscripcion}
      />
    )
  }

  if (s.estado === 'prueba') {
    const quedan = Math.max(0, (s.ventas_prueba ?? 0) - (s.ventas_usadas ?? 0))
    const tiempo =
      dias === 0 ? 'termina hoy' : `te quedan ${plural(dias, 'día', 'días')}`
    return (
      <Franja
        tono='info'
        icono={<Info className='size-4' />}
        mensaje={`Estás en tu prueba gratis: ${tiempo} o ${plural(quedan, 'venta', 'ventas')}, lo que llegue primero.`}
        accion={irASuscripcion}
      />
    )
  }

  if (s.estado === 'por_vencer') {
    const cuando =
      dias === 0 ? 'vence hoy' : `vence en ${plural(dias, 'día', 'días')}`
    return (
      <Franja
        tono='atencion'
        icono={<TriangleAlert className='size-4' />}
        mensaje={`Tu suscripción ${cuando}. Renueva para seguir registrando ventas.`}
        accion={irASuscripcion}
      />
    )
  }

  if (s.estado === 'solo_lectura') {
    return (
      <Franja
        tono='atencion'
        icono={<TriangleAlert className='size-4' />}
        mensaje={`Tu acceso venció${s.vence ? ` el ${fechaCorta(s.vence)}` : ''}. Puedes ver tus datos, pero no registrar ni cambiar nada hasta que renueves.`}
        accion={irASuscripcion}
      />
    )
  }

  return null
}

function Franja({
  tono,
  icono,
  mensaje,
  accion,
}: {
  tono: 'info' | 'atencion'
  icono: ReactNode
  mensaje: string
  accion: ReactNode
}) {
  return (
    <div
      role='status'
      className={cn(
        'mb-6 flex flex-col gap-3 rounded-xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between',
        tono === 'atencion'
          ? 'bg-estado-por-vencer-bg text-estado-por-vencer-text'
          : 'bg-muted/50 text-foreground'
      )}
    >
      <p className='flex items-start gap-2'>
        <span className='mt-0.5 shrink-0'>{icono}</span>
        <span>{mensaje}</span>
      </p>
      <div className='shrink-0'>{accion}</div>
    </div>
  )
}
