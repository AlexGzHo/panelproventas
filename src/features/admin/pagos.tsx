import { useState } from 'react'
import { Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { fechaCorta } from '@/lib/fechas'
import { formatoMoneda } from '@/lib/formato'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { DialogoAccion } from '@/components/dialogo-accion'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { Panel } from '@/components/panel'
import { verComprobante } from '@/features/suscripcion/api'
import {
  useAprobarPago,
  usePagosAdmin,
  useRechazarPago,
  type PagoAdmin,
} from './api'

export function AdminPagos() {
  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Pagos por revisar'
        description='Revisa la captura y el número de operación en tu Yape o banco antes de aprobar. Al aprobar se suman los días al negocio.'
      />
      <Tabs defaultValue='pendiente'>
        <TabsList>
          <TabsTrigger value='pendiente'>Por revisar</TabsTrigger>
          <TabsTrigger value='revisados'>Revisados</TabsTrigger>
        </TabsList>
        <TabsContent value='pendiente'>
          <ListaPagos estado='pendiente' />
        </TabsContent>
        <TabsContent value='revisados'>
          <ListaPagos estado='revisados' />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ListaPagos({ estado }: { estado: 'pendiente' | 'revisados' }) {
  const { data: pagos = [], isLoading } = usePagosAdmin(estado)
  const aprobar = useAprobarPago()
  const [rechazar, setRechazar] = useState<PagoAdmin | null>(null)

  return (
    <Panel
      title={
        estado === 'pendiente' ? 'Comprobantes nuevos' : 'Últimos revisados'
      }
      className='min-h-0'
    >
      {isLoading ? (
        <p className='p-6 text-sm text-muted-foreground'>Cargando…</p>
      ) : !pagos.length ? (
        <EmptyState
          icon={Wallet}
          size='compact'
          title={
            estado === 'pendiente'
              ? 'No hay pagos por revisar'
              : 'Aún no revisaste pagos'
          }
          description={
            estado === 'pendiente'
              ? 'Cuando un vendedor suba su comprobante aparecerá aquí.'
              : ''
          }
        />
      ) : (
        <ul className='divide-y'>
          {pagos.map((p) => (
            <li
              key={p.id}
              className='flex flex-wrap items-center gap-3 px-6 py-3'
            >
              <div className='min-w-0 flex-1'>
                <p className='text-sm font-medium'>
                  {p.negocios?.nombre ?? `Negocio ${p.negocio_id}`} ·{' '}
                  {formatoMoneda(Number(p.monto))}
                </p>
                <p className='text-xs text-muted-foreground'>
                  {p.metodo} · op. {p.numero_operacion} · enviado el{' '}
                  {fechaCorta(p.creado_en.slice(0, 10))}
                  {p.estado !== 'pendiente' &&
                    ` · ${p.estado === 'aprobado' ? 'aprobado' : `rechazado: ${p.motivo_rechazo ?? ''}`}`}
                </p>
              </div>
              {p.comprobante_path && (
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() =>
                    verComprobante(p.comprobante_path!).catch(() =>
                      toast.error('No se pudo abrir el comprobante.')
                    )
                  }
                >
                  Ver captura
                </Button>
              )}
              {p.estado === 'pendiente' && (
                <>
                  <Button
                    size='sm'
                    variant='ghost'
                    onClick={() => setRechazar(p)}
                  >
                    Rechazar
                  </Button>
                  <Button
                    size='sm'
                    disabled={aprobar.isPending}
                    onClick={() =>
                      aprobar.mutate(p.id, {
                        onSuccess: (hasta) =>
                          toast.success(
                            `Aprobado: ${p.negocios?.nombre ?? 'el negocio'} tiene acceso hasta el ${fechaCorta(String(hasta))}`
                          ),
                      })
                    }
                  >
                    Aprobar +{p.dias} días
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {rechazar && (
        <RechazarDialog pago={rechazar} onCerrar={() => setRechazar(null)} />
      )}
    </Panel>
  )
}

function RechazarDialog({
  pago,
  onCerrar,
}: {
  pago: PagoAdmin
  onCerrar: () => void
}) {
  const rechazar = useRechazarPago()
  const [motivo, setMotivo] = useState('')
  return (
    <DialogoAccion
      abierto
      onOpenChange={(a) => !a && onCerrar()}
      titulo='Rechazar comprobante'
      descripcion='El vendedor verá este motivo en «Mi suscripción» para corregirlo.'
      confirmar='Rechazar'
      peligro
      pendiente={rechazar.isPending}
      deshabilitado={!motivo.trim()}
      onConfirmar={() =>
        rechazar.mutate(
          { pago: pago.id, motivo },
          {
            onSuccess: () => {
              toast.success('Pago rechazado')
              onCerrar()
            },
          }
        )
      }
    >
      <div className='space-y-1.5'>
        <Label htmlFor='motivo-rechazo'>Motivo</Label>
        <Textarea
          id='motivo-rechazo'
          rows={2}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder='No encuentro ese número de operación, el monto no coincide…'
        />
      </div>
    </DialogoAccion>
  )
}
