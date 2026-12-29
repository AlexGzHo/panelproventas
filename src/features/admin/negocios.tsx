import { useMemo, useState } from 'react'
import { Building2, Clock, Eye, Hourglass, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { fechaCorta } from '@/lib/fechas'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { DialogoAccion } from '@/components/dialogo-accion'
import { PageHeader } from '@/components/page-header'
import { MetricCard, Panel } from '@/components/panel'
import { EstadoSuscripcionBadge } from '@/features/suscripcion/components/estado-suscripcion-badge'
import {
  entrarSoporte,
  useAdminNegocios,
  useCambiarMaxPersonas,
  useDarTiempo,
  useMaxPersonas,
  useSuspender,
  type NegocioAdmin,
} from './api'

export function AdminNegocios() {
  const { data: negocios = [], isLoading } = useAdminNegocios()
  const [busqueda, setBusqueda] = useState('')
  const [tiempo, setTiempo] = useState<NegocioAdmin | null>(null)
  const [suspender, setSuspender] = useState<NegocioAdmin | null>(null)
  const [personas, setPersonas] = useState<NegocioAdmin | null>(null)

  const resumen = useMemo(
    () => ({
      total: negocios.length,
      activos: negocios.filter((n) =>
        ['activo', 'por_vencer'].includes(n.estado)
      ).length,
      prueba: negocios.filter((n) => n.estado === 'prueba').length,
      vencidos: negocios.filter((n) =>
        ['solo_lectura', 'bloqueado'].includes(n.estado)
      ).length,
      pagos: negocios.reduce((s, n) => s + n.pagos_pendientes, 0),
    }),
    [negocios]
  )

  const filtrados = negocios.filter((n) =>
    `${n.nombre} ${n.dueno_correo ?? ''} ${n.dueno_nombre ?? ''}`
      .toLowerCase()
      .includes(busqueda.trim().toLowerCase())
  )

  const soporte = async (n: NegocioAdmin) => {
    try {
      await entrarSoporte(n.id)
      window.location.assign('/')
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : 'No se pudo entrar en modo soporte.'
      )
    }
  }

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Negocios'
        description='Cada vendedor con su estado de suscripción. Aquí no se ven sus clientes ni sus contraseñas.'
      />
      <div className='grid grid-cols-2 gap-6 lg:grid-cols-4'>
        <MetricCard
          label='Negocios'
          value={String(resumen.total)}
          icon={<Building2 className='size-4' />}
        />
        <MetricCard
          label='Pagando'
          value={String(resumen.activos)}
          icon={<Clock className='size-4' />}
        />
        <MetricCard
          label='En prueba'
          value={String(resumen.prueba)}
          icon={<Hourglass className='size-4' />}
        />
        <MetricCard
          label='Pagos por revisar'
          value={String(resumen.pagos)}
          tone={resumen.pagos ? 'alerta' : 'default'}
          icon={<Wallet className='size-4' />}
        />
      </div>

      <Panel
        title='Todos los negocios'
        description={`${resumen.vencidos} vencidos o en solo lectura`}
        action={
          <Input
            placeholder='Buscar por nombre o correo'
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className='h-8 w-56'
          />
        }
      >
        {isLoading ? (
          <p className='p-6 text-sm text-muted-foreground'>Cargando…</p>
        ) : !filtrados.length ? (
          <p className='p-6 text-sm text-muted-foreground'>
            No hay negocios que coincidan.
          </p>
        ) : (
          <ul className='divide-y'>
            {filtrados.map((n) => (
              <li
                key={n.id}
                className='flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-3'
              >
                <div className='min-w-0 flex-1'>
                  <p className='flex flex-wrap items-center gap-2 text-sm font-medium'>
                    {n.nombre}
                    <EstadoSuscripcionBadge estado={n.estado} />
                    {n.exento && (
                      <span className='text-xs text-muted-foreground'>
                        no paga
                      </span>
                    )}
                  </p>
                  <p className='truncate text-xs text-muted-foreground'>
                    {n.dueno_correo ?? 'sin dueño'} · desde{' '}
                    {fechaCorta(n.creado_en.slice(0, 10))}
                    {n.ultimo_ingreso
                      ? ` · entró el ${fechaCorta(n.ultimo_ingreso.slice(0, 10))}`
                      : ''}
                  </p>
                </div>
                <div className='text-right text-xs text-muted-foreground'>
                  <p className='text-sm font-medium text-foreground tabular-nums'>
                    {n.ventas_mes} ventas este mes
                  </p>
                  <p>
                    {n.vence
                      ? `${n.en_prueba ? 'prueba' : 'pagado'} hasta ${fechaCorta(n.vence)}`
                      : 'sin vencimiento'}
                    {n.en_prueba ? ` · ${n.ventas_total} ventas` : ''}
                  </p>
                </div>
                <div className='flex items-center gap-2'>
                  <Button
                    size='sm'
                    variant='outline'
                    onClick={() => setTiempo(n)}
                  >
                    Dar tiempo
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size='sm'
                        variant='ghost'
                        aria-label={`Más acciones de ${n.nombre}`}
                      >
                        …
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align='end'>
                      <DropdownMenuItem
                        disabled={!n.soporte_hasta}
                        onSelect={() => void soporte(n)}
                      >
                        <Eye className='size-4' />
                        {n.soporte_hasta
                          ? `Ver en modo soporte (hasta ${new Date(n.soporte_hasta).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })})`
                          : 'Soporte: el vendedor no dio acceso'}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setPersonas(n)}>
                        Cambiar máximo de personas
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setSuspender(n)}>
                        {n.suspendido ? 'Reactivar' : 'Suspender'}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {tiempo && (
        <DarTiempoDialog negocio={tiempo} onCerrar={() => setTiempo(null)} />
      )}
      {personas && (
        <MaxPersonasDialog
          key={personas.id}
          negocio={personas}
          onCerrar={() => setPersonas(null)}
        />
      )}
      {suspender && (
        <SuspenderDialog
          negocio={suspender}
          onCerrar={() => setSuspender(null)}
        />
      )}
    </div>
  )
}

function DarTiempoDialog({
  negocio,
  onCerrar,
}: {
  negocio: NegocioAdmin
  onCerrar: () => void
}) {
  const dar = useDarTiempo()
  const [dias, setDias] = useState('30')
  const [nota, setNota] = useState('')
  return (
    <DialogoAccion
      abierto
      onOpenChange={(a) => !a && onCerrar()}
      titulo={`Dar tiempo a ${negocio.nombre}`}
      descripcion='Se suma desde su vencimiento, o desde hoy si ya venció. Usa un número negativo para corregir.'
      confirmar='Dar tiempo'
      pendiente={dar.isPending}
      deshabilitado={!Number(dias)}
      onConfirmar={() =>
        dar.mutate(
          { negocio: negocio.id, dias: Number(dias), nota },
          {
            onSuccess: (hasta) => {
              toast.success(
                `Listo: ${negocio.nombre} tiene acceso hasta el ${fechaCorta(String(hasta))}`
              )
              onCerrar()
            },
          }
        )
      }
    >
      <div className='space-y-1.5'>
        <Label htmlFor='dias'>Días</Label>
        <Input
          id='dias'
          type='number'
          min={-366}
          max={366}
          value={dias}
          onChange={(e) => setDias(e.target.value)}
        />
      </div>
      <div className='space-y-1.5'>
        <Label htmlFor='nota'>Nota (opcional)</Label>
        <Input
          id='nota'
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder='Pago en efectivo, cortesía…'
        />
      </div>
    </DialogoAccion>
  )
}

function MaxPersonasDialog({
  negocio,
  onCerrar,
}: {
  negocio: NegocioAdmin
  onCerrar: () => void
}) {
  const actual = useMaxPersonas(negocio.id)
  const cambiar = useCambiarMaxPersonas()
  const [max, setMax] = useState<string | null>(null)
  const valor = max ?? String(actual.data ?? '')
  return (
    <DialogoAccion
      abierto
      onOpenChange={(a) => !a && onCerrar()}
      titulo={`Personas de ${negocio.nombre}`}
      descripcion='Cuántas personas pueden usar este negocio, con el dueño incluido. Si bajas el número no se quita a nadie, pero no podrán sumar más.'
      confirmar='Guardar'
      pendiente={cambiar.isPending}
      deshabilitado={!Number(valor) || Number(valor) === actual.data}
      onConfirmar={() =>
        cambiar.mutate(
          { negocio: negocio.id, max: Number(valor) },
          {
            onSuccess: () => {
              toast.success(`${negocio.nombre}: máximo ${valor} personas`)
              onCerrar()
            },
          }
        )
      }
    >
      <div className='space-y-1.5'>
        <Label htmlFor='max-personas'>Máximo de personas</Label>
        <Input
          id='max-personas'
          type='number'
          min={1}
          max={50}
          value={valor}
          onChange={(e) => setMax(e.target.value)}
        />
      </div>
    </DialogoAccion>
  )
}

function SuspenderDialog({
  negocio,
  onCerrar,
}: {
  negocio: NegocioAdmin
  onCerrar: () => void
}) {
  const suspender = useSuspender()
  const [motivo, setMotivo] = useState('')
  const reactivar = negocio.suspendido
  return (
    <DialogoAccion
      abierto
      onOpenChange={(a) => !a && onCerrar()}
      titulo={
        reactivar
          ? `Reactivar ${negocio.nombre}`
          : `Suspender ${negocio.nombre}`
      }
      descripcion={
        reactivar
          ? 'Vuelve a tener acceso según su fecha de pago.'
          : 'No podrá entrar a su panel hasta que lo reactives. Sus datos no se borran.'
      }
      confirmar={reactivar ? 'Reactivar' : 'Suspender'}
      peligro={!reactivar}
      pendiente={suspender.isPending}
      onConfirmar={() =>
        suspender.mutate(
          { negocio: negocio.id, suspender: !reactivar, motivo },
          {
            onSuccess: () => {
              toast.success(
                reactivar ? 'Negocio reactivado' : 'Negocio suspendido'
              )
              onCerrar()
            },
          }
        )
      }
    >
      {!reactivar && (
        <div className='space-y-1.5'>
          <Label htmlFor='motivo'>Motivo</Label>
          <Textarea
            id='motivo'
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            rows={2}
          />
        </div>
      )}
    </DialogoAccion>
  )
}
