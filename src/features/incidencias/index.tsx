import { useState } from 'react'
import { Plus, Siren } from 'lucide-react'
import { toast } from 'sonner'
import { fechaCorta } from '@/lib/fechas'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { DialogoAccion } from '@/components/dialogo-accion'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { Panel } from '@/components/panel'
import { PlataformaLogo } from '@/components/plataforma-logo'
import { useUsosDeCuentas } from '@/features/cuentas/api'
import { usePuedeEscribir, useVeTodo } from '@/features/suscripcion/api'
import {
  etiquetaTipo,
  useIncidencias,
  useResolverIncidencia,
  type Incidencia,
} from './api'
import { NuevaIncidenciaDialog } from './components/nueva-incidencia-dialog'

export function Incidencias() {
  const { data: incidencias = [], isLoading } = useIncidencias()
  const puedeEscribir = usePuedeEscribir()
  const veTodo = useVeTodo()
  const [nueva, setNueva] = useState(false)
  const [resolver, setResolver] = useState<Incidencia | null>(null)
  const abiertas = incidencias.filter((i) => i.estado === 'abierta')
  const resueltas = incidencias.filter((i) => i.estado === 'resuelta')

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Incidencias'
        description='Caídas y cambios de las cuentas. Al resolverlas puedes compensar a tus clientes con días extra.'
        actions={
          <Button
            className='gap-2'
            onClick={() => setNueva(true)}
            disabled={!puedeEscribir}
          >
            <Plus className='size-4' />
            Reportar problema
          </Button>
        }
      />
      {isLoading ? null : !incidencias.length ? (
        <EmptyState
          icon={Siren}
          title='Sin incidencias'
          description='Cuando una cuenta se caiga o cambien sus datos, anótalo aquí para no olvidarlo.'
        />
      ) : (
        <>
          <Lista
            titulo='Abiertas'
            vacio='No hay problemas pendientes.'
            lista={abiertas}
            onResolver={puedeEscribir && veTodo ? setResolver : undefined}
          />
          {resueltas.length > 0 && (
            <Lista titulo='Resueltas' lista={resueltas} />
          )}
        </>
      )}
      <NuevaIncidenciaDialog abierto={nueva} onOpenChange={setNueva} />
      {resolver && (
        <ResolverDialog
          incidencia={resolver}
          onCerrar={() => setResolver(null)}
        />
      )}
    </div>
  )
}

function Lista({
  titulo,
  lista,
  vacio,
  onResolver,
}: {
  titulo: string
  lista: Incidencia[]
  vacio?: string
  onResolver?: (i: Incidencia) => void
}) {
  return (
    <Panel title={titulo} description={`${lista.length}`} className='min-h-0'>
      {!lista.length ? (
        <p className='p-6 text-sm text-muted-foreground'>{vacio}</p>
      ) : (
        <ul className='divide-y'>
          {lista.map((i) => (
            <li
              key={i.id}
              className='flex flex-wrap items-start gap-3 px-6 py-3'
            >
              {i.cuentas ? (
                <PlataformaLogo
                  nombre={i.cuentas.plataformas.nombre}
                  color={i.cuentas.plataformas.color}
                  logoUrl={i.cuentas.plataformas.logo_url}
                />
              ) : (
                <Siren className='mt-1 size-5 text-muted-foreground' />
              )}
              <div className='min-w-0 flex-1'>
                <p className='text-sm font-medium'>
                  {etiquetaTipo(i.tipo)}
                  {i.cuentas &&
                    ` · ${i.cuentas.plataformas.nombre} ${i.cuentas.correo ?? i.cuentas.usuario ?? ''}`}
                  {i.suscripciones?.clientes &&
                    ` · ${i.suscripciones.clientes.nombre}`}
                </p>
                <p className='text-sm text-muted-foreground'>{i.descripcion}</p>
                <p className='text-xs text-muted-foreground'>
                  {fechaCorta(i.creado_en.slice(0, 10))}
                  {i.estado === 'resuelta' &&
                    ` · resuelta${i.resuelta_en ? ` el ${fechaCorta(i.resuelta_en.slice(0, 10))}` : ''}` +
                      (i.dias_extra
                        ? ` · +${i.dias_extra} días a ${i.ventas_extendidas} ${i.ventas_extendidas === 1 ? 'venta' : 'ventas'}`
                        : '') +
                      (i.solucion ? ` · ${i.solucion}` : '')}
                </p>
              </div>
              {onResolver && (
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => onResolver(i)}
                >
                  Resolver
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function ResolverDialog({
  incidencia,
  onCerrar,
}: {
  incidencia: Incidencia
  onCerrar: () => void
}) {
  const resolver = useResolverIncidencia()
  const usos = useUsosDeCuentas()
  const [dias, setDias] = useState('0')
  const [solucion, setSolucion] = useState('')
  const afectados = incidencia.suscripcion_id
    ? 1
    : incidencia.cuenta_id
      ? (usos.data?.get(incidencia.cuenta_id)?.length ?? 0)
      : 0

  return (
    <DialogoAccion
      abierto
      onOpenChange={(a) => !a && onCerrar()}
      titulo='Resolver incidencia'
      descripcion={
        afectados
          ? `Si das días extra, se alarga el vencimiento de ${afectados === 1 ? 'la venta afectada' : `las ${afectados} ventas activas de esta cuenta`}.`
          : 'Esta incidencia no tiene ventas activas que compensar.'
      }
      confirmar='Marcar resuelta'
      pendiente={resolver.isPending}
      onConfirmar={() =>
        resolver.mutate(
          { id: incidencia.id, diasExtra: Number(dias) || 0, solucion },
          {
            onSuccess: (n) => {
              toast.success(
                Number(dias) > 0
                  ? `Resuelta: ${n} ${n === 1 ? 'venta recibió' : 'ventas recibieron'} ${dias} días extra`
                  : 'Incidencia resuelta'
              )
              onCerrar()
            },
          }
        )
      }
    >
      {afectados > 0 && (
        <div className='space-y-1.5'>
          <Label htmlFor='dias-extra'>Días extra para los clientes</Label>
          <Input
            id='dias-extra'
            type='number'
            min={0}
            max={60}
            value={dias}
            onChange={(e) => setDias(e.target.value)}
          />
        </div>
      )}
      <div className='space-y-1.5'>
        <Label htmlFor='solucion'>Cómo se resolvió (opcional)</Label>
        <Textarea
          id='solucion'
          rows={2}
          value={solucion}
          onChange={(e) => setSolucion(e.target.value)}
        />
      </div>
    </DialogoAccion>
  )
}
