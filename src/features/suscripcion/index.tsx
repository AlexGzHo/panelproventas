import { useState } from 'react'
import { Loader2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { fechaCorta } from '@/lib/fechas'
import { formatoMoneda } from '@/lib/formato'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PageHeader } from '@/components/page-header'
import { Panel } from '@/components/panel'
import {
  TIPOS_COMPROBANTE,
  useMisPagos,
  useRenombrarNegocio,
  useSubirPago,
  useSuscripcion,
  verComprobante,
  type MiSuscripcion,
} from './api'
import { EstadoSuscripcionBadge } from './components/estado-suscripcion-badge'

const METODOS = [
  { valor: 'yape', etiqueta: 'Yape' },
  { valor: 'plin', etiqueta: 'Plin' },
  { valor: 'transferencia', etiqueta: 'Transferencia' },
  { valor: 'otro', etiqueta: 'Otro' },
]

export function MiSuscripcionPagina() {
  const { data: s, isLoading } = useSuscripcion()

  if (isLoading) {
    return (
      <Loader2 className='mx-auto mt-20 size-6 animate-spin text-muted-foreground' />
    )
  }
  if (!s || s.es_admin) {
    return (
      <PageHeader
        title='Mi suscripción'
        description='Esta cuenta es de administración: no tiene suscripción propia.'
      />
    )
  }

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Mi suscripción'
        description={
          s.es_dueno
            ? 'Aquí ves hasta cuándo puedes usar el panel y subes tu comprobante de pago.'
            : 'Aquí ves hasta cuándo se puede usar el panel. El pago lo hace el dueño del negocio.'
        }
      />
      <div className='grid gap-6 lg:grid-cols-2'>
        <Estado s={s} />
        {s.es_dueno && <SubirPago s={s} />}
      </div>
      <HistorialPagos />
      {s.es_dueno && <NombreNegocio actual={s.negocio_nombre ?? ''} />}
    </div>
  )
}

function Estado({ s }: { s: MiSuscripcion }) {
  const dias = s.dias_restantes
  const exento = s.vence === null
  return (
    <Panel
      title={s.negocio_nombre ?? 'Mi negocio'}
      description='Estado de tu acceso'
    >
      <div className='flex flex-1 flex-col gap-5 p-6'>
        <div className='flex items-center gap-3'>
          <EstadoSuscripcionBadge estado={s.estado} />
          {s.pago_pendiente && (
            <span className='text-xs text-muted-foreground'>
              Pago en revisión
            </span>
          )}
        </div>
        {exento ? (
          <p className='text-sm text-muted-foreground'>
            Este negocio no paga suscripción.
          </p>
        ) : (
          <dl className='grid grid-cols-2 gap-4 text-sm'>
            <div>
              <dt className='text-muted-foreground'>
                {s.estado === 'prueba' ? 'Prueba hasta' : 'Pagado hasta'}
              </dt>
              <dd className='text-lg font-semibold'>
                {s.vence ? fechaCorta(s.vence) : '—'}
              </dd>
            </div>
            <div>
              <dt className='text-muted-foreground'>Días</dt>
              <dd className='text-lg font-semibold'>
                {dias === null
                  ? '—'
                  : dias >= 0
                    ? `quedan ${dias}`
                    : `venció hace ${Math.abs(dias)}`}
              </dd>
            </div>
            {s.estado === 'prueba' && (
              <div className='col-span-2'>
                <dt className='text-muted-foreground'>Ventas de prueba</dt>
                <dd className='text-lg font-semibold'>
                  {s.ventas_usadas} de {s.ventas_prueba}
                </dd>
              </div>
            )}
          </dl>
        )}
        {(s.estado === 'solo_lectura' || s.estado === 'bloqueado') && (
          <p className='rounded-lg bg-muted/60 p-3 text-sm'>
            Tus datos están guardados y no se borran. Cuando aprobemos tu pago,
            el panel vuelve a funcionar completo.
          </p>
        )}
        {s.estado === 'suspendido' && (
          <p className='rounded-lg bg-muted/60 p-3 text-sm'>
            Tu negocio está suspendido. Escríbenos para revisarlo; tus datos
            siguen guardados.
          </p>
        )}
      </div>
    </Panel>
  )
}

function SubirPago({ s }: { s: MiSuscripcion }) {
  const subir = useSubirPago()
  const [monto, setMonto] = useState(String(s.precio_mensual ?? ''))
  const [metodo, setMetodo] = useState('yape')
  const [operacion, setOperacion] = useState('')
  const [archivo, setArchivo] = useState<File | null>(null)

  if (s.vence === null) return null

  const enviar = (e: React.FormEvent) => {
    e.preventDefault()
    if (!archivo || !s.negocio_id) return
    subir.mutate(
      {
        negocioId: s.negocio_id,
        monto: Number(monto),
        metodo,
        numeroOperacion: operacion,
        archivo,
      },
      {
        onSuccess: () => {
          toast.success('Comprobante enviado', {
            description: 'Te avisaremos aquí cuando lo aprobemos.',
          })
          setOperacion('')
          setArchivo(null)
        },
      }
    )
  }

  return (
    <Panel
      title='Renovar'
      description={`${formatoMoneda(Number(s.precio_mensual ?? 0))} por ${s.dias_por_pago} días`}
    >
      <form onSubmit={enviar} className='flex flex-1 flex-col gap-4 p-6'>
        {s.datos_pago ? (
          <div className='rounded-lg bg-muted/60 p-3 text-sm'>
            <p className='font-medium'>Paga a:</p>
            <p className='whitespace-pre-line text-muted-foreground'>
              {s.datos_pago}
            </p>
          </div>
        ) : null}
        <div className='grid grid-cols-2 gap-3'>
          <div className='space-y-1.5'>
            <Label htmlFor='pago-monto'>Monto (S/)</Label>
            <Input
              id='pago-monto'
              type='number'
              min='1'
              step='0.01'
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              required
            />
          </div>
          <div className='space-y-1.5'>
            <Label>Método</Label>
            <Select value={metodo} onValueChange={setMetodo}>
              <SelectTrigger className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METODOS.map((m) => (
                  <SelectItem key={m.valor} value={m.valor}>
                    {m.etiqueta}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className='space-y-1.5'>
          <Label htmlFor='pago-operacion'>Número de operación</Label>
          <Input
            id='pago-operacion'
            value={operacion}
            onChange={(e) => setOperacion(e.target.value)}
            placeholder='Lo ves en tu Yape o en el voucher'
            required
            minLength={3}
            maxLength={40}
          />
        </div>
        <div className='space-y-1.5'>
          <Label htmlFor='pago-archivo'>Captura del pago</Label>
          <Input
            id='pago-archivo'
            type='file'
            accept={TIPOS_COMPROBANTE.join(',')}
            onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
            required
          />
          <p className='text-xs text-muted-foreground'>
            Foto o PDF de hasta 5 MB.
          </p>
        </div>
        <Button
          type='submit'
          className='mt-auto gap-2'
          disabled={subir.isPending || !archivo}
        >
          {subir.isPending ? (
            <Loader2 className='size-4 animate-spin' />
          ) : (
            <Upload className='size-4' />
          )}
          Enviar comprobante
        </Button>
      </form>
    </Panel>
  )
}

function HistorialPagos() {
  const { data: pagos = [] } = useMisPagos()
  if (!pagos.length) return null
  const ESTADO = {
    pendiente: 'En revisión',
    aprobado: 'Aprobado',
    rechazado: 'Rechazado',
  }
  return (
    <Panel title='Tus pagos' className='min-h-0'>
      <ul className='divide-y'>
        {pagos.map((p) => (
          <li
            key={p.id}
            className='flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-sm'
          >
            <div className='min-w-0'>
              <p className='font-medium'>
                {formatoMoneda(Number(p.monto))} · {p.metodo} · op.{' '}
                {p.numero_operacion}
              </p>
              <p className='text-xs text-muted-foreground'>
                Enviado el {fechaCorta(p.creado_en.slice(0, 10))}
                {p.estado === 'rechazado' && p.motivo_rechazo
                  ? ` · ${p.motivo_rechazo}`
                  : ''}
              </p>
            </div>
            <div className='flex items-center gap-2'>
              <span className='text-xs font-medium'>{ESTADO[p.estado]}</span>
              {p.comprobante_path && (
                <Button
                  size='sm'
                  variant='ghost'
                  onClick={() =>
                    verComprobante(p.comprobante_path!).catch(() =>
                      toast.error('No se pudo abrir el comprobante.')
                    )
                  }
                >
                  Ver
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function NombreNegocio({ actual }: { actual: string }) {
  const renombrar = useRenombrarNegocio()
  const [nombre, setNombre] = useState(actual)
  return (
    <Panel
      title='Nombre del negocio'
      description='Así te ve la administración y sale en tus avisos si no pones otro.'
      className='min-h-0'
    >
      <form
        className='flex flex-col gap-3 p-6 sm:flex-row'
        onSubmit={(e) => {
          e.preventDefault()
          renombrar.mutate(nombre, {
            onSuccess: () => toast.success('Nombre guardado'),
          })
        }}
      >
        <Input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={80}
          required
        />
        <Button
          type='submit'
          disabled={renombrar.isPending || nombre.trim() === actual}
        >
          Guardar
        </Button>
      </form>
    </Panel>
  )
}
