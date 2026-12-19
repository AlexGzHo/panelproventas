import { Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  LineChart,
  PiggyBank,
  Plus,
  Receipt,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { useNuevaVentaStore } from '@/stores/nueva-venta-store'
import { formatoMoneda } from '@/lib/formato'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'

type Metrica = {
  etiqueta: string
  valor: string
  detalle: string
  icono: LucideIcon
  alerta?: boolean
}

export function Inicio() {
  const { openNuevaVenta } = useNuevaVentaStore()

  const mes = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    month: 'long',
    year: 'numeric',
  }).format(new Date())
  const mesCapitalizado = mes.charAt(0).toUpperCase() + mes.slice(1)

  // Valores en cero hasta conectar las vistas de ingresos (Fase 3).
  const metricas: Metrica[] = [
    {
      etiqueta: 'Ventas del mes',
      valor: '0',
      detalle: 'Suscripciones registradas',
      icono: Receipt,
    },
    {
      etiqueta: 'Ganancia estimada',
      valor: formatoMoneda(0),
      detalle: 'Ingresos menos costos',
      icono: PiggyBank,
    },
    {
      etiqueta: 'Por vencer en 3 días',
      valor: '0',
      detalle: 'Cuentas para renovar',
      icono: AlertTriangle,
      alerta: true,
    },
  ]

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Inicio'
        description={`Resumen de ${mesCapitalizado.toLowerCase()}`}
      />

      {/* Resumen del mes: una sola pieza con la cifra principal y tres métricas de apoyo */}
      <section
        aria-labelledby='resumen-mes'
        className='overflow-hidden rounded-xl border bg-card'
      >
        <div className='grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,2fr)]'>
          <div className='relative flex flex-col justify-between gap-6 bg-primary-soft p-6 sm:p-8'>
            <div className='flex items-center justify-between gap-3'>
              <h2
                id='resumen-mes'
                className='text-sm font-medium text-primary-soft-foreground'
              >
                Ingresos de {mesCapitalizado.toLowerCase()}
              </h2>
              <span className='inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-card/70 px-2.5 py-1 text-xs font-medium text-primary-soft-foreground'>
                <CalendarClock className='size-3.5' />
                Mes en curso
              </span>
            </div>
            <div>
              <p className='font-heading text-5xl leading-none font-bold tracking-[-0.03em] text-foreground tabular-nums sm:text-6xl'>
                {formatoMoneda(0)}
              </p>
              <p className='mt-3 text-sm text-muted-foreground'>
                Sin ventas el mes anterior para comparar
              </p>
            </div>
          </div>

          <dl className='grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:border-s'>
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
                  <span className='font-heading block text-3xl font-bold tracking-tight text-foreground tabular-nums'>
                    {m.valor}
                  </span>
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

      {/* Primer paso: invita a registrar la primera venta */}
      <section className='flex flex-col items-start gap-5 rounded-xl border border-dashed bg-card/60 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8'>
        <div className='flex items-start gap-4'>
          <span className='flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground'>
            <Sparkles className='size-5' />
          </span>
          <div className='space-y-1'>
            <h2 className='font-heading text-lg font-semibold tracking-tight'>
              Registra tu primera venta del mes
            </h2>
            <p className='max-w-xl text-sm text-muted-foreground'>
              Elige el cliente y el producto. El precio, el costo y la fecha de
              vencimiento se completan solos desde el catálogo.
            </p>
          </div>
        </div>
        <div className='flex w-full flex-wrap gap-2.5 sm:w-auto sm:flex-nowrap'>
          <Button variant='outline' asChild className='gap-2'>
            <Link to='/catalogo'>
              <BookOpen className='size-4' />
              Revisar catálogo
            </Link>
          </Button>
          <Button onClick={openNuevaVenta} className='gap-2'>
            <Plus className='size-4' />
            Registrar venta
          </Button>
        </div>
      </section>

      <div className='grid grid-cols-1 gap-6 lg:grid-cols-2'>
        <Card className='gap-0 py-0 shadow-none'>
          <CardHeader className='border-b px-6 py-5 [.border-b]:pb-5'>
            <CardTitle className='font-heading text-base'>
              Vencimientos próximos
            </CardTitle>
            <CardDescription>
              Cuentas que vencen en los próximos 3 días y vencidas recientes
            </CardDescription>
          </CardHeader>
          <CardContent className='px-6'>
            <EmptyState
              size='compact'
              icon={CalendarClock}
              title='Todo al día'
              description='No hay cuentas por renovar en este momento.'
            />
          </CardContent>
        </Card>

        <Card className='gap-0 py-0 shadow-none'>
          <CardHeader className='border-b px-6 py-5 [.border-b]:pb-5'>
            <CardTitle className='font-heading text-base'>
              Ingresos de los últimos 12 meses
            </CardTitle>
            <CardDescription>
              Ventas e ingresos mes a mes para comparar tu avance
            </CardDescription>
          </CardHeader>
          <CardContent className='px-6'>
            <EmptyState
              size='compact'
              icon={LineChart}
              title='Aún sin historial'
              description='El gráfico aparece cuando registres ventas en al menos un mes.'
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
