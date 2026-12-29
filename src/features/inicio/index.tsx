import { Link } from '@tanstack/react-router'
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  KeyRound,
  Loader2,
  MessageCircle,
  PiggyBank,
  Receipt,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { diasHasta, fechaCorta, hoyEnLima, sumarMeses } from '@/lib/fechas'
import { formatoMoneda } from '@/lib/formato'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { cn } from '@/lib/utils'
import { normalizarTelefono } from '@/lib/whatsapp'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { Panel } from '@/components/panel'
import { PlataformaLogo } from '@/components/plataforma-logo'
import {
  useCambiarVencimientoCuenta,
  useCuentas,
  type Cuenta,
} from '@/features/cuentas/api'
import { useVeTodo } from '@/features/suscripcion/api'
import { useAccionesVenta } from '@/features/ventas/acciones'
import type { VentaFila } from '@/features/ventas/api'
import { EstadoBadge } from '@/features/ventas/components/estado-badge'
import { MensajeRecordatorioDialog } from '@/features/ventas/components/mensaje-recordatorio-dialog'
import { DIAS_VENCIDA_VISIBLE, useParaRenovar, useResumenMes } from './api'

/** Días de anticipación para avisar de cuentas de proveedores. */
const DIAS_AVISO_CUENTA = 7

function nombreMes() {
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    month: 'long',
  }).format(new Date())
}

function fechaLarga() {
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())
}

export function Inicio() {
  const resumen = useResumenMes()
  const paraRenovar = useParaRenovar()
  const cuentas = useCuentas()
  const veTodo = useVeTodo()

  const hoy = hoyEnLima()
  const cuentasPorVencer = (cuentas.data ?? []).filter(
    (c) =>
      c.activo &&
      c.fechaVencimiento !== null &&
      diasHasta(c.fechaVencimiento, hoy) <= DIAS_AVISO_CUENTA
  )
  const sinVentas = resumen.data && !resumen.data.hayVentas

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Inicio'
        description={`Hoy es ${fechaLarga()}. Esto es lo que necesita tu atención.`}
      />

      <ResumenMes
        cargando={resumen.isLoading}
        error={resumen.isError}
        mes={resumen.data?.mes ?? null}
        porRenovar={paraRenovar.data?.length ?? 0}
        conGanancia={veTodo}
      />

      {sinVentas && (
        <section className='flex flex-col items-start gap-5 rounded-xl border border-dashed bg-card/60 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8'>
          <div className='flex items-start gap-4'>
            <span className='flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground'>
              <Sparkles className='size-5' />
            </span>
            <div className='space-y-1'>
              <h2 className='font-heading text-lg font-semibold tracking-tight'>
                Registra tu primera venta
              </h2>
              <p className='max-w-xl text-sm text-muted-foreground'>
                Elige el cliente y el producto. El precio y la fecha de
                vencimiento se completan solos desde el catálogo.
              </p>
            </div>
          </div>
          <Button variant='outline' asChild className='gap-2'>
            <Link to='/catalogo'>
              <BookOpen className='size-4' />
              Revisar catálogo
            </Link>
          </Button>
        </section>
      )}

      <div className='grid grid-cols-1 gap-6 lg:grid-cols-2'>
        <Panel
          title='Clientes por renovar'
          description={`Vencen en 3 días o vencieron hace menos de ${DIAS_VENCIDA_VISIBLE}`}
          action={
            <div className='flex gap-1'>
              {veTodo && <MensajeRecordatorioDialog />}
              <Button variant='ghost' size='sm' asChild>
                <Link to='/ventas'>Ver ventas</Link>
              </Button>
            </div>
          }
        >
          {paraRenovar.isLoading ? (
            <FilasCargando />
          ) : paraRenovar.isError ? (
            <ErrorPanel onReintentar={() => void paraRenovar.refetch()} />
          ) : paraRenovar.data?.length ? (
            <ul className='divide-y'>
              {paraRenovar.data.map((v) => (
                <FilaRenovar key={v.id} venta={v} />
              ))}
            </ul>
          ) : (
            <EmptyState
              size='compact'
              icon={CheckCircle2}
              title='Todo al día'
              description='Ningún cliente vence en los próximos 3 días.'
            />
          )}
        </Panel>

        {veTodo && (
          <Panel
            title='Cuentas que vencen'
            description={`Vencen en los próximos ${DIAS_AVISO_CUENTA} días o ya vencieron`}
            action={
              <Button variant='ghost' size='sm' asChild>
                <Link to='/cuentas'>Ver cuentas</Link>
              </Button>
            }
          >
            {cuentas.isLoading ? (
              <FilasCargando />
            ) : cuentas.isError ? (
              <ErrorPanel onReintentar={() => void cuentas.refetch()} />
            ) : cuentasPorVencer.length ? (
              <ul className='divide-y'>
                {cuentasPorVencer.map((c) => (
                  <FilaCuenta key={c.id} cuenta={c} hoy={hoy} />
                ))}
              </ul>
            ) : (
              <EmptyState
                size='compact'
                icon={KeyRound}
                title='Sin pagos pendientes'
                description='Ninguna cuenta de proveedor vence esta semana.'
              />
            )}
          </Panel>
        )}
      </div>
    </div>
  )
}

function ResumenMes({
  cargando,
  error,
  mes,
  porRenovar,
  conGanancia,
}: {
  cargando: boolean
  error: boolean
  mes: {
    ingresos: number | null
    ganancia: number | null
    ventas: number | null
    ingresos_mes_anterior: number | null
    diferencia: number | null
    variacion_pct: number | null
  } | null
  porRenovar: number
  conGanancia: boolean
}) {
  const nombre = nombreMes()
  const ingresos = mes?.ingresos ?? 0
  const anterior = mes?.ingresos_mes_anterior
  const diferencia = mes?.diferencia ?? 0
  const sube = diferencia >= 0

  const comparacion =
    anterior == null || anterior === 0
      ? 'Sin ventas el mes anterior para comparar'
      : `${sube ? '+' : '−'}${formatoMoneda(Math.abs(diferencia))} ${
          mes?.variacion_pct != null
            ? `(${sube ? '+' : '−'}${Math.abs(mes.variacion_pct)} %) `
            : ''
        }frente al mes anterior`

  const metricas = [
    {
      etiqueta: 'Ventas del mes',
      valor: String(mes?.ventas ?? 0),
      detalle: 'Sin contar anuladas',
      icono: Receipt,
      alerta: false,
    },
    ...(conGanancia
      ? [
          {
            etiqueta: 'Ganancia del mes',
            valor: formatoMoneda(mes?.ganancia ?? 0),
            detalle: 'Ingresos menos costos',
            icono: PiggyBank,
            alerta: false,
          },
        ]
      : []),
    {
      etiqueta: 'Por renovar',
      valor: String(porRenovar),
      detalle:
        porRenovar === 1
          ? 'Cliente para escribir hoy'
          : 'Clientes para escribir hoy',
      icono: CalendarClock,
      alerta: porRenovar > 0,
    },
  ]

  return (
    <section
      aria-labelledby='resumen-mes'
      className='overflow-hidden rounded-xl border bg-card'
    >
      <div className='grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,2fr)]'>
        <div className='flex flex-col justify-between gap-6 bg-primary-soft p-6 sm:p-8'>
          <h2
            id='resumen-mes'
            className='text-sm font-medium text-primary-soft-foreground'
          >
            Ingresos de {nombre}
          </h2>
          <div>
            {cargando ? (
              <Skeleton className='h-14 w-48' />
            ) : (
              <p className='font-heading text-5xl leading-none font-bold tracking-[-0.03em] text-foreground tabular-nums sm:text-6xl'>
                {formatoMoneda(ingresos)}
              </p>
            )}
            <p
              className={cn(
                'mt-3 flex items-center gap-1 text-sm',
                anterior
                  ? sube
                    ? 'text-estado-vigente-text'
                    : 'text-estado-vencida-text'
                  : 'text-muted-foreground'
              )}
            >
              {error ? (
                'No se pudieron cargar los ingresos'
              ) : (
                <>
                  {anterior ? (
                    sube ? (
                      <ArrowUpRight className='size-4' />
                    ) : (
                      <ArrowDownRight className='size-4' />
                    )
                  ) : null}
                  {comparacion}
                </>
              )}
            </p>
          </div>
        </div>

        <dl className='grid divide-y sm:auto-cols-fr sm:grid-flow-col sm:divide-x sm:divide-y-0 lg:border-s'>
          {metricas.map((m) => (
            <div key={m.etiqueta} className='flex flex-col gap-4 p-6'>
              <dt className='flex items-center gap-2 text-sm text-muted-foreground'>
                <span
                  className={cn(
                    'flex size-7 items-center justify-center rounded-md',
                    m.alerta
                      ? 'bg-estado-por-vencer-bg text-estado-por-vencer'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  <m.icono className='size-3.5' />
                </span>
                {m.etiqueta}
              </dt>
              <dd className='mt-auto'>
                {cargando ? (
                  <Skeleton className='h-9 w-20' />
                ) : (
                  <span className='font-heading block text-3xl font-bold tracking-tight text-foreground tabular-nums'>
                    {m.valor}
                  </span>
                )}
                <span
                  className={cn(
                    'mt-1 block text-xs',
                    m.alerta
                      ? 'font-medium text-estado-por-vencer-text'
                      : 'text-muted-foreground'
                  )}
                >
                  {m.detalle}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function FilaRenovar({ venta }: { venta: VentaFila }) {
  const { renovar, enlaceRecordatorio } = useAccionesVenta()
  const enlace = enlaceRecordatorio(venta)
  return (
    <li className='space-y-2.5 px-6 py-3'>
      <div className='flex items-center gap-3'>
        <div className='min-w-0 flex-1'>
          <p className='truncate text-sm font-medium'>{venta.cliente_nombre}</p>
          <p className='truncate text-xs text-muted-foreground'>
            {venta.plataforma_nombre} · vence{' '}
            {venta.fecha_fin ? fechaCorta(venta.fecha_fin) : '—'} ·{' '}
            {formatoMoneda(venta.precio_venta ?? 0)}
          </p>
        </div>
        <EstadoBadge estado={venta.estado} dias={venta.dias_restantes} />
      </div>
      <div className='flex flex-wrap gap-2'>
        {enlace ? (
          <Button variant='outline' size='sm' className='gap-1.5' asChild>
            <a href={enlace} target='_blank' rel='noreferrer'>
              <MessageCircle className='size-3.5' />
              Recordar por WhatsApp
            </a>
          </Button>
        ) : (
          <span className='self-center text-xs text-muted-foreground'>
            Sin teléfono para WhatsApp
          </span>
        )}
        <Button
          variant='outline'
          size='sm'
          className='gap-1.5'
          onClick={() => renovar(venta)}
        >
          <RefreshCw className='size-3.5' />
          Renovar
        </Button>
      </div>
    </li>
  )
}

function FilaCuenta({ cuenta, hoy }: { cuenta: Cuenta; hoy: string }) {
  const cambiar = useCambiarVencimientoCuenta()
  const fecha = cuenta.fechaVencimiento ?? hoy
  const dias = diasHasta(fecha, hoy)
  const numero = normalizarTelefono(cuenta.proveedor?.whatsapp)

  async function renovada() {
    // Si ya venció, el proveedor suele contar el mes desde hoy
    const nueva = sumarMeses(dias < 0 ? hoy : fecha, 1)
    try {
      await cambiar.mutateAsync({ id: cuenta.id, fecha: nueva })
      toast.success(`Ahora vence el ${fechaCorta(nueva)}`, {
        action: {
          label: 'Deshacer',
          onClick: () =>
            void cambiar.mutateAsync({
              id: cuenta.id,
              fecha: cuenta.fechaVencimiento,
            }),
        },
      })
    } catch (error) {
      toast.error(extractErrorMessage(error))
    }
  }

  return (
    <li className='space-y-2.5 px-6 py-3'>
      <div className='flex items-center gap-3'>
        <PlataformaLogo
          nombre={cuenta.plataforma.nombre}
          color={cuenta.plataforma.color}
          logoUrl={cuenta.plataforma.logoUrl}
          tamano='xs'
        />
        <div className='min-w-0 flex-1'>
          <p className='truncate text-sm font-medium'>
            {cuenta.plataforma.nombre}
            <span className='font-normal text-muted-foreground'>
              {' '}
              · {cuenta.proveedor ? cuenta.proveedor.nombre : 'propia'}
            </span>
          </p>
          <p className='truncate text-xs text-muted-foreground'>
            {cuenta.correo ?? cuenta.usuario ?? 'Sin correo'} ·{' '}
            {formatoMoneda(cuenta.costo ?? 0)}
          </p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
            dias < 0
              ? 'bg-estado-vencida-bg text-estado-vencida-text'
              : 'bg-estado-por-vencer-bg text-estado-por-vencer-text'
          )}
        >
          {dias < 0
            ? `Venció hace ${Math.abs(dias)} d`
            : dias === 0
              ? 'Vence hoy'
              : `En ${dias} d · ${fechaCorta(fecha)}`}
        </span>
      </div>
      <div className='flex flex-wrap gap-2'>
        <Button
          variant='outline'
          size='sm'
          className='gap-1.5'
          onClick={() => void renovada()}
          disabled={cambiar.isPending}
        >
          {cambiar.isPending ? (
            <Loader2 className='size-3.5 animate-spin' />
          ) : (
            <CheckCircle2 className='size-3.5' />
          )}
          Ya la renové
        </Button>
        {numero && (
          <Button variant='outline' size='sm' className='gap-1.5' asChild>
            <a
              href={`https://wa.me/${numero}`}
              target='_blank'
              rel='noreferrer'
            >
              <MessageCircle className='size-3.5' />
              Escribir a {cuenta.proveedor?.nombre}
            </a>
          </Button>
        )}
      </div>
    </li>
  )
}

function FilasCargando() {
  return (
    <div className='space-y-3 p-6'>
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className='h-10 w-full' />
      ))}
    </div>
  )
}

function ErrorPanel({ onReintentar }: { onReintentar: () => void }) {
  return (
    <EmptyState
      size='compact'
      icon={AlertCircle}
      title='No se pudo cargar'
      description='Revisa tu conexión e inténtalo otra vez.'
      actions={
        <Button variant='outline' size='sm' onClick={onReintentar}>
          Reintentar
        </Button>
      }
    />
  )
}
