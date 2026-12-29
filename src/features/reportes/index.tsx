import { useState, type ReactNode } from 'react'
import {
  AlertCircle,
  BarChart3,
  Download,
  Loader2,
  PiggyBank,
  Receipt,
  Repeat,
  UserRound,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { descargarCsv, type Columna } from '@/lib/exportar'
import { fechaCorta } from '@/lib/fechas'
import { formatoMoneda } from '@/lib/formato'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { MetricCard, Panel } from '@/components/panel'
import { useCuentas, useOcupacionPerfiles } from '@/features/cuentas/api'
import { useVeTodo } from '@/features/suscripcion/api'
import {
  COLUMNAS_COSTO,
  useVendedores,
  type VentaFila,
} from '@/features/ventas/api'
import {
  RANGOS,
  limitesDeRango,
  useMesesDelRango,
  useReporte,
  ventasDelRango,
  type Grupo,
  type Rango,
} from './api'
import { GraficoMeses } from './components/grafico-meses'

export function Reportes() {
  const [rango, setRango] = useState<Rango>('12m')
  const { desde, hasta } = limitesDeRango(rango)
  const reporte = useReporte(desde, hasta)
  const meses = useMesesDelRango(desde, hasta)
  const cuentas = useCuentas()
  const ocupados = useOcupacionPerfiles()
  const { hayVarios, nombreDe } = useVendedores()
  const veTodo = useVeTodo()
  const [exportando, setExportando] = useState(false)

  const r = reporte.data
  const ingresos = r?.ingresos ?? 0
  const ganancia = r?.ganancia ?? 0
  const tasa = r?.terminadas
    ? Math.round((100 * r.renovadas) / r.terminadas)
    : null
  const orden = veTodo ? 'Ordenado por ganancia' : 'Ordenado por ingresos'

  const perfilesLibres = (cuentas.data ?? [])
    .filter((c) => c.activo)
    .flatMap((c) =>
      c.perfiles
        .filter((p) => !ocupados.data?.has(p.id))
        .map((p) => ({ cuenta: c, perfil: p }))
    )

  const cargando = reporte.isLoading || meses.isLoading
  const etiquetaRango = RANGOS.find((r) => r.valor === rango)?.etiqueta ?? ''

  async function exportar() {
    setExportando(true)
    try {
      descargarCsv(
        `ventas_${desde}_a_${hasta}`,
        await ventasDelRango(desde, hasta),
        columnas
      )
    } catch (error) {
      toast.error(extractErrorMessage(error))
    } finally {
      setExportando(false)
    }
  }

  const columnas: Columna<VentaFila>[] = [
    { titulo: 'Fecha de venta', valor: (v) => fechaCorta(v.fecha_venta!) },
    { titulo: 'Cliente', valor: (v) => v.cliente_nombre },
    { titulo: 'Teléfono', valor: (v) => v.cliente_telefono },
    { titulo: 'Plataforma', valor: (v) => v.plataforma_nombre },
    { titulo: 'Producto', valor: (v) => v.producto_nombre },
    ...(veTodo
      ? [
          {
            titulo: 'Proveedor',
            valor: (v: VentaFila) =>
              v.proveedor_nombre ?? (v.cuenta_id ? 'Cuenta propia' : ''),
          },
        ]
      : []),
    { titulo: 'Inicio', valor: (v) => fechaCorta(v.fecha_inicio!) },
    { titulo: 'Vence', valor: (v) => fechaCorta(v.fecha_fin!) },
    { titulo: 'Precio (S/)', valor: (v) => v.precio_venta?.toFixed(2) },
    ...(veTodo ? COLUMNAS_COSTO : []),
    { titulo: 'Pago', valor: (v) => v.metodo_pago },
    { titulo: 'Vendido por', valor: (v) => nombreDe(v.vendido_por) },
    { titulo: 'Renovación', valor: (v) => (v.renovacion_de ? 'Sí' : 'No') },
  ]

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Reportes'
        description={
          veTodo
            ? 'Cómo te fue en el tiempo: ganancia, plataformas, proveedores y clientes.'
            : 'Cómo van tus ventas en el tiempo.'
        }
        actions={
          <>
            <Select value={rango} onValueChange={(v) => setRango(v as Rango)}>
              <SelectTrigger size='sm' className='w-44' aria-label='Periodo'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RANGOS.map((r) => (
                  <SelectItem key={r.valor} value={r.valor}>
                    {r.etiqueta}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant='outline'
              size='sm'
              className='gap-1.5'
              disabled={!r?.ventas || exportando}
              onClick={() => void exportar()}
            >
              {exportando ? (
                <Loader2 className='size-3.5 animate-spin' />
              ) : (
                <Download className='size-3.5' />
              )}
              Exportar CSV
            </Button>
          </>
        }
      />

      {reporte.isError || meses.isError ? (
        <div className='rounded-xl border bg-card'>
          <EmptyState
            icon={AlertCircle}
            title='No se pudieron cargar los reportes'
            description='Revisa tu conexión e inténtalo otra vez.'
            actions={
              <Button
                variant='outline'
                onClick={() => {
                  void reporte.refetch()
                  void meses.refetch()
                }}
              >
                Reintentar
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <div className='grid gap-6 sm:grid-cols-2 xl:grid-cols-4'>
            {cargando ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className='h-32 rounded-xl' />
              ))
            ) : (
              <>
                <MetricCard
                  label='Ingresos'
                  value={formatoMoneda(ingresos)}
                  detail={etiquetaRango}
                  icon={<Wallet className='size-3.5' />}
                />
                {veTodo && (
                  <MetricCard
                    label='Ganancia'
                    value={formatoMoneda(ganancia)}
                    detail={
                      ingresos > 0
                        ? `${Math.round((100 * ganancia) / ingresos)} % de lo que vendiste`
                        : 'Ingresos menos costos'
                    }
                    icon={<PiggyBank className='size-3.5' />}
                  />
                )}
                <MetricCard
                  label='Ventas'
                  value={String(r?.ventas ?? 0)}
                  detail={`${r?.renovaciones ?? 0} ${r?.renovaciones === 1 ? 'fue renovación' : 'fueron renovaciones'}`}
                  icon={<Receipt className='size-3.5' />}
                />
                <MetricCard
                  label='Tasa de renovación'
                  value={tasa === null ? '—' : `${tasa} %`}
                  detail={
                    r?.terminadas
                      ? `${r.renovadas} de ${r.terminadas} que vencieron`
                      : 'Aún no vence ninguna en este periodo'
                  }
                  icon={<Repeat className='size-3.5' />}
                />
              </>
            )}
          </div>

          <Panel
            title={veTodo ? 'Ingresos y ganancia por mes' : 'Ingresos por mes'}
            description={etiquetaRango}
          >
            {cargando ? (
              <Skeleton className='m-6 h-60' />
            ) : meses.data?.length ? (
              <GraficoMeses meses={meses.data} />
            ) : (
              <EmptyState
                size='compact'
                icon={BarChart3}
                title='Sin ventas en este periodo'
                description='Elige un periodo más largo o registra ventas.'
              />
            )}
          </Panel>

          {hayVarios && (
            <Panel title='Por vendedor' description={orden}>
              <TablaGrupos
                grupos={(r?.vendedores ?? []).map((g) => ({
                  ...g,
                  color: undefined,
                  nombre: nombreDe(g.clave),
                }))}
                cargando={cargando}
              />
            </Panel>
          )}

          <div className='grid gap-6 lg:grid-cols-2'>
            <Panel title='Por plataforma' description={orden}>
              <TablaGrupos grupos={r?.plataformas ?? []} cargando={cargando} />
            </Panel>
            {veTodo && (
              <Panel
                title='Por origen de la cuenta'
                description='Proveedores, cuentas propias y ventas sin cuenta'
              >
                <TablaGrupos
                  grupos={(r?.origenes ?? []).map((g) => ({
                    ...g,
                    color: undefined,
                  }))}
                  cargando={cargando}
                />
              </Panel>
            )}
          </div>

          <div className='grid gap-6 lg:grid-cols-2'>
            <Panel
              title='Mejores clientes'
              description='Los 5 que más compraron'
            >
              {cargando ? (
                <Filas />
              ) : r?.clientes.length ? (
                <ol className='divide-y'>
                  {r.clientes.map((c, i) => (
                    <li
                      key={c.clave}
                      className='flex items-center gap-3 px-6 py-3'
                    >
                      <span className='font-heading w-5 text-sm font-semibold text-muted-foreground tabular-nums'>
                        {i + 1}
                      </span>
                      <span className='min-w-0 flex-1 truncate text-sm font-medium'>
                        {c.nombre}
                      </span>
                      <span className='text-right'>
                        <span className='block text-sm font-medium tabular-nums'>
                          {formatoMoneda(c.ingresos)}
                        </span>
                        <span className='block text-xs text-muted-foreground'>
                          {c.ventas} {c.ventas === 1 ? 'compra' : 'compras'}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <SinDatos />
              )}
            </Panel>
            <Panel
              title='Perfiles libres'
              description='De cuentas activas, sin venta vigente hoy'
            >
              {cuentas.isLoading || ocupados.isLoading ? (
                <Filas />
              ) : perfilesLibres.length ? (
                <ul className='divide-y'>
                  {perfilesLibres.map(({ cuenta, perfil }) => (
                    <li
                      key={perfil.id}
                      className='flex items-center gap-3 px-6 py-3'
                    >
                      <UserRound className='size-4 shrink-0 text-muted-foreground' />
                      <span className='min-w-0 flex-1'>
                        <span className='block truncate text-sm font-medium'>
                          {perfil.nombre}
                        </span>
                        <span className='block truncate text-xs text-muted-foreground'>
                          {cuenta.plataforma.nombre} ·{' '}
                          {cuenta.correo ?? cuenta.usuario ?? 'Sin correo'}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  size='compact'
                  icon={UserRound}
                  title='Todos los perfiles están ocupados'
                  description='Cuando un perfil quede sin venta vigente, aparecerá aquí para venderlo.'
                />
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  )
}

function TablaGrupos({
  grupos,
  cargando,
}: {
  grupos: Grupo[]
  cargando: boolean
}) {
  if (cargando) return <Filas />
  if (!grupos.length) return <SinDatos />
  const conGanancia = grupos[0].ganancia !== null
  return (
    <table className='w-full text-sm'>
      <thead>
        <tr className='border-b text-left text-xs text-muted-foreground'>
          <th className='px-6 py-2.5 font-medium'>Nombre</th>
          <th className='py-2.5 text-right font-medium'>Ventas</th>
          <th
            className={cn(
              'py-2.5 text-right font-medium',
              !conGanancia && 'pe-6'
            )}
          >
            Ingresos
          </th>
          {conGanancia && (
            <th className='py-2.5 ps-3 pe-6 text-right font-medium'>
              Ganancia
            </th>
          )}
        </tr>
      </thead>
      <tbody className='tabular-nums'>
        {grupos.map((g) => (
          <tr key={g.clave} className='border-b last:border-0'>
            <td className='max-w-0 px-6 py-2.5'>
              <span className='flex items-center gap-2'>
                {g.color !== undefined && (
                  <span
                    aria-hidden
                    className='size-2 shrink-0 rounded-full bg-muted-foreground'
                    style={g.color ? { backgroundColor: g.color } : undefined}
                  />
                )}
                <span className='truncate font-medium'>{g.nombre}</span>
              </span>
            </td>
            <td className='py-2.5 text-right'>{g.ventas}</td>
            <td className={cn('py-2.5 text-right', !conGanancia && 'pe-6')}>
              {formatoMoneda(g.ingresos)}
            </td>
            {g.ganancia !== null && (
              <td className='py-2.5 ps-3 pe-6 text-right font-medium'>
                {formatoMoneda(g.ganancia)}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Filas(): ReactNode {
  return (
    <div className='space-y-3 p-6'>
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className='h-10 w-full' />
      ))}
    </div>
  )
}

function SinDatos() {
  return (
    <EmptyState
      size='compact'
      icon={BarChart3}
      title='Sin ventas en este periodo'
      description='Elige un periodo más largo.'
    />
  )
}
