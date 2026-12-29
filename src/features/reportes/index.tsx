import { useState, type ReactNode } from 'react'
import {
  AlertCircle,
  BarChart3,
  Download,
  PiggyBank,
  Receipt,
  Repeat,
  UserRound,
  Wallet,
} from 'lucide-react'
import { descargarCsv } from '@/lib/exportar'
import { fechaCorta } from '@/lib/fechas'
import { formatoMoneda } from '@/lib/formato'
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
import { useVendedores } from '@/features/ventas/api'
import {
  RANGOS,
  limitesDeRango,
  useMesesDelRango,
  useRenovacion,
  useVentasDelRango,
  type Rango,
  type VentaReporte,
} from './api'
import { GraficoMeses } from './components/grafico-meses'

type Grupo = {
  clave: string
  nombre: string
  color?: string | null
  ventas: number
  ingresos: number
  ganancia: number
}

function agrupar(
  ventas: VentaReporte[],
  clave: (v: VentaReporte) => {
    clave: string
    nombre: string
    color?: string | null
  }
): Grupo[] {
  const mapa = new Map<string, Grupo>()
  for (const v of ventas) {
    const k = clave(v)
    const g = mapa.get(k.clave) ?? { ...k, ventas: 0, ingresos: 0, ganancia: 0 }
    g.ventas += 1
    g.ingresos += v.precio
    g.ganancia += v.precio - v.costo
    mapa.set(k.clave, g)
  }
  return [...mapa.values()].sort((a, b) => b.ganancia - a.ganancia)
}

export function Reportes() {
  const [rango, setRango] = useState<Rango>('12m')
  const { desde, hasta } = limitesDeRango(rango)
  const ventas = useVentasDelRango(desde, hasta)
  const meses = useMesesDelRango(desde, hasta)
  const renovacion = useRenovacion(desde, hasta)
  const cuentas = useCuentas()
  const ocupados = useOcupacionPerfiles()
  const { hayVarios, nombreDe } = useVendedores()

  const lista = ventas.data ?? []
  const ingresos = lista.reduce((s, v) => s + v.precio, 0)
  const ganancia = lista.reduce((s, v) => s + v.precio - v.costo, 0)
  const renovaciones = lista.filter((v) => v.esRenovacion).length
  const tasa =
    renovacion.data && renovacion.data.terminadas > 0
      ? Math.round(
          (100 * renovacion.data.renovadas) / renovacion.data.terminadas
        )
      : null

  const porPlataforma = agrupar(lista, (v) => ({
    clave: String(v.plataforma.id),
    nombre: v.plataforma.nombre,
    color: v.plataforma.color,
  }))
  const porProveedor = agrupar(lista, (v) =>
    v.proveedor
      ? { clave: String(v.proveedor.id), nombre: v.proveedor.nombre }
      : v.conCuenta
        ? { clave: 'propias', nombre: 'Cuentas propias' }
        : { clave: 'sin', nombre: 'Sin cuenta asignada' }
  )
  const porVendedor = agrupar(lista, (v) => ({
    clave: v.vendidoPor ?? 'sin',
    nombre: nombreDe(v.vendidoPor),
  }))
  const mejoresClientes = agrupar(lista, (v) => ({
    clave: String(v.cliente.id),
    nombre: v.cliente.nombre,
  }))
    .sort((a, b) => b.ingresos - a.ingresos)
    .slice(0, 5)

  const perfilesLibres = (cuentas.data ?? [])
    .filter((c) => c.activo)
    .flatMap((c) =>
      c.perfiles
        .filter((p) => !ocupados.data?.has(p.id))
        .map((p) => ({ cuenta: c, perfil: p }))
    )

  const cargando = ventas.isLoading || meses.isLoading
  const etiquetaRango = RANGOS.find((r) => r.valor === rango)?.etiqueta ?? ''

  function exportar() {
    descargarCsv(`ventas_${desde}_a_${hasta}`, lista, [
      { titulo: 'Fecha de venta', valor: (v) => fechaCorta(v.fechaVenta) },
      { titulo: 'Cliente', valor: (v) => v.cliente.nombre },
      { titulo: 'Teléfono', valor: (v) => v.cliente.telefono },
      { titulo: 'Plataforma', valor: (v) => v.plataforma.nombre },
      { titulo: 'Producto', valor: (v) => v.producto },
      {
        titulo: 'Proveedor',
        valor: (v) =>
          v.proveedor?.nombre ?? (v.conCuenta ? 'Cuenta propia' : ''),
      },
      { titulo: 'Inicio', valor: (v) => fechaCorta(v.fechaInicio) },
      { titulo: 'Vence', valor: (v) => fechaCorta(v.fechaFin) },
      { titulo: 'Precio (S/)', valor: (v) => v.precio.toFixed(2) },
      { titulo: 'Costo (S/)', valor: (v) => v.costo.toFixed(2) },
      {
        titulo: 'Ganancia (S/)',
        valor: (v) => (v.precio - v.costo).toFixed(2),
      },
      { titulo: 'Pago', valor: (v) => v.metodoPago },
      { titulo: 'Vendido por', valor: (v) => nombreDe(v.vendidoPor) },
      { titulo: 'Renovación', valor: (v) => (v.esRenovacion ? 'Sí' : 'No') },
    ])
  }

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Reportes'
        description='Cómo te fue en el tiempo: ganancia, plataformas, proveedores y clientes.'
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
              disabled={!lista.length}
              onClick={exportar}
            >
              <Download className='size-3.5' />
              Exportar CSV
            </Button>
          </>
        }
      />

      {ventas.isError || meses.isError ? (
        <div className='rounded-xl border bg-card'>
          <EmptyState
            icon={AlertCircle}
            title='No se pudieron cargar los reportes'
            description='Revisa tu conexión e inténtalo otra vez.'
            actions={
              <Button
                variant='outline'
                onClick={() => {
                  void ventas.refetch()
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
                <MetricCard
                  label='Ventas'
                  value={String(lista.length)}
                  detail={`${renovaciones} ${renovaciones === 1 ? 'fue renovación' : 'fueron renovaciones'}`}
                  icon={<Receipt className='size-3.5' />}
                />
                <MetricCard
                  label='Tasa de renovación'
                  value={tasa === null ? '—' : `${tasa} %`}
                  detail={
                    renovacion.data?.terminadas
                      ? `${renovacion.data.renovadas} de ${renovacion.data.terminadas} que vencieron`
                      : 'Aún no vence ninguna en este periodo'
                  }
                  icon={<Repeat className='size-3.5' />}
                />
              </>
            )}
          </div>

          <Panel
            title='Ingresos y ganancia por mes'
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
            <Panel title='Por vendedor' description='Ordenado por ganancia'>
              <TablaGrupos grupos={porVendedor} cargando={cargando} />
            </Panel>
          )}

          <div className='grid gap-6 lg:grid-cols-2'>
            <Panel title='Por plataforma' description='Ordenado por ganancia'>
              <TablaGrupos grupos={porPlataforma} cargando={cargando} />
            </Panel>
            <Panel
              title='Por origen de la cuenta'
              description='Proveedores, cuentas propias y ventas sin cuenta'
            >
              <TablaGrupos grupos={porProveedor} cargando={cargando} />
            </Panel>
          </div>

          <div className='grid gap-6 lg:grid-cols-2'>
            <Panel
              title='Mejores clientes'
              description='Los 5 que más compraron'
            >
              {cargando ? (
                <Filas />
              ) : mejoresClientes.length ? (
                <ol className='divide-y'>
                  {mejoresClientes.map((c, i) => (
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
  return (
    <table className='w-full text-sm'>
      <thead>
        <tr className='border-b text-left text-xs text-muted-foreground'>
          <th className='px-6 py-2.5 font-medium'>Nombre</th>
          <th className='py-2.5 text-right font-medium'>Ventas</th>
          <th className='py-2.5 text-right font-medium'>Ingresos</th>
          <th className='px-6 py-2.5 text-right font-medium'>Ganancia</th>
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
            <td className='py-2.5 text-right'>{formatoMoneda(g.ingresos)}</td>
            <td className='px-6 py-2.5 text-right font-medium'>
              {formatoMoneda(g.ganancia)}
            </td>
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
