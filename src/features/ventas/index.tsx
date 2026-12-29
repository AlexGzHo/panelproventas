import { useDeferredValue, useState } from 'react'
import {
  AlertCircle,
  ArrowLeftRight,
  Ban,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { useNuevaVentaStore } from '@/stores/nueva-venta-store'
import { descargarCsv } from '@/lib/exportar'
import { fechaCorta, hoyEnLima } from '@/lib/fechas'
import { formatoMoneda } from '@/lib/formato'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { PlataformaLogo } from '@/components/plataforma-logo'
import { useVeTodo } from '@/features/suscripcion/api'
import { RENOVABLES, useAccionesVenta } from './acciones'
import {
  COLUMNAS_COSTO,
  ESTADOS,
  POR_PAGINA,
  TODOS_LOS_VENDEDORES,
  useVendedores,
  useVentas,
  ventasParaExportar,
  type FiltroEstado,
  type VentaFila,
} from './api'
import { AnularVentaDialog } from './components/anular-venta-dialog'
import {
  CambiarCuentaDialog,
  type VentaACambiar,
} from './components/cambiar-cuenta-dialog'
import { CambiarVendedorDialog } from './components/cambiar-vendedor-dialog'
import { EstadoBadge } from './components/estado-badge'

export function Ventas() {
  const { openNuevaVenta } = useNuevaVentaStore()
  const [estado, setEstado] = useState<FiltroEstado>('todas')
  const [busqueda, setBusqueda] = useState('')
  const [vendedor, setVendedor] = useState(TODOS_LOS_VENDEDORES)
  const { todos: vendedores, hayVarios, nombreDe } = useVendedores()
  const veTodo = useVeTodo()
  const [pagina, setPagina] = useState(0)
  const [anulando, setAnulando] = useState<VentaFila | null>(null)
  const [cambiando, setCambiando] = useState<VentaACambiar | null>(null)
  const [cambiandoVendedor, setCambiandoVendedor] = useState<VentaFila | null>(
    null
  )
  function elegirCambio(v: VentaFila) {
    if (!v.id) return
    setCambiando({
      id: v.id,
      cliente: v.cliente_nombre ?? 'el cliente',
      telefono: v.cliente_telefono,
    })
  }
  const busquedaDiferida = useDeferredValue(busqueda)
  const [exportando, setExportando] = useState(false)

  async function exportar() {
    setExportando(true)
    try {
      const filas = await ventasParaExportar({
        estado,
        busqueda: busquedaDiferida,
        vendedor,
      })
      descargarCsv(`ventas_${hoyEnLima()}`, filas, [
        {
          titulo: 'Fecha de venta',
          valor: (v) => (v.fecha_venta ? fechaCorta(v.fecha_venta) : ''),
        },
        { titulo: 'Cliente', valor: (v) => v.cliente_nombre },
        { titulo: 'Teléfono', valor: (v) => v.cliente_telefono },
        { titulo: 'Plataforma', valor: (v) => v.plataforma_nombre },
        { titulo: 'Producto', valor: (v) => v.producto_nombre },
        {
          titulo: 'Inicio',
          valor: (v) => (v.fecha_inicio ? fechaCorta(v.fecha_inicio) : ''),
        },
        {
          titulo: 'Vence',
          valor: (v) => (v.fecha_fin ? fechaCorta(v.fecha_fin) : ''),
        },
        {
          titulo: 'Estado',
          valor: (v) =>
            ({
              vigente: 'Vigente',
              por_vencer: 'Por vencer',
              vencida: 'Vencida',
              renovada: 'Renovada',
              anulada: 'Anulada',
            })[v.estado ?? ''] ?? v.estado,
        },
        { titulo: 'Precio (S/)', valor: (v) => v.precio_venta?.toFixed(2) },
        ...(veTodo ? COLUMNAS_COSTO : []),
        { titulo: 'Pago', valor: (v) => v.metodo_pago },
        { titulo: 'Vendido por', valor: (v) => nombreDe(v.vendido_por) },
        { titulo: 'Motivo de anulación', valor: (v) => v.anulada_motivo },
      ])
    } catch (error) {
      toast.error(extractErrorMessage(error))
    } finally {
      setExportando(false)
    }
  }

  const ventas = useVentas({
    estado,
    busqueda: busquedaDiferida,
    vendedor,
    pagina,
  })
  const total = ventas.data?.total ?? 0
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA))
  const filas = ventas.data?.filas ?? []
  const filtrando =
    estado !== 'todas' ||
    vendedor !== TODOS_LOS_VENDEDORES ||
    busquedaDiferida.trim() !== ''

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Ventas'
        description='Cada suscripción que vendiste, con su estado y lo que falta hacer.'
        actions={
          <>
            <Button
              variant='outline'
              size='sm'
              className='gap-1.5'
              disabled={exportando || total === 0}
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

      <Card className='gap-0 py-0 shadow-none'>
        <div className='flex flex-col gap-3 border-b px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between'>
          <Tabs
            value={estado}
            onValueChange={(v) => {
              setEstado(v as FiltroEstado)
              setPagina(0)
            }}
          >
            <TabsList className='h-auto flex-wrap justify-start'>
              {ESTADOS.map((e) => (
                <TabsTrigger key={e.valor} value={e.valor}>
                  {e.etiqueta}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {hayVarios && (
            <Select
              value={vendedor}
              onValueChange={(v) => {
                setVendedor(v)
                setPagina(0)
              }}
            >
              <SelectTrigger
                className='w-full lg:ms-auto lg:w-44'
                aria-label='Filtrar por vendedor'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS_LOS_VENDEDORES}>
                  Vendedor: todos
                </SelectItem>
                {vendedores.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <div className='relative lg:w-64'>
            <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              aria-label='Buscar por cliente, teléfono o plataforma'
              placeholder='Cliente, teléfono o plataforma'
              className='ps-9'
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value)
                setPagina(0)
              }}
            />
          </div>
        </div>

        {ventas.isLoading ? (
          <CargandoFilas />
        ) : ventas.isError ? (
          <EmptyState
            icon={AlertCircle}
            title='No se pudieron cargar las ventas'
            description='Revisa tu conexión e inténtalo otra vez.'
            actions={
              <Button variant='outline' onClick={() => void ventas.refetch()}>
                Reintentar
              </Button>
            }
          />
        ) : filas.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={
              filtrando ? 'Ninguna venta coincide' : 'Todavía no hay ventas'
            }
            description={
              filtrando
                ? 'Prueba con otro estado o con otro nombre.'
                : 'Cada suscripción que registres aparecerá aquí con su estado: vigente, por vencer, vencida o renovada.'
            }
            actions={
              filtrando ? undefined : (
                <Button onClick={openNuevaVenta} className='gap-2'>
                  <Plus className='size-4' />
                  Registrar venta
                </Button>
              )
            }
          />
        ) : (
          <>
            <TablaVentas
              filas={filas}
              onAnular={setAnulando}
              onCambiar={elegirCambio}
              onVendedor={setCambiandoVendedor}
            />
            <TarjetasVentas
              filas={filas}
              onAnular={setAnulando}
              onCambiar={elegirCambio}
              onVendedor={setCambiandoVendedor}
            />
          </>
        )}

        {total > POR_PAGINA && (
          <div className='flex items-center justify-between border-t px-4 py-3 text-sm sm:px-6'>
            <span className='text-muted-foreground tabular-nums'>
              {pagina * POR_PAGINA + 1}–
              {Math.min(total, (pagina + 1) * POR_PAGINA)} de {total}
            </span>
            <div className='flex gap-2'>
              <Button
                variant='outline'
                size='icon'
                aria-label='Página anterior'
                disabled={pagina === 0}
                onClick={() => setPagina((p) => p - 1)}
              >
                <ChevronLeft className='size-4' />
              </Button>
              <Button
                variant='outline'
                size='icon'
                aria-label='Página siguiente'
                disabled={pagina + 1 >= paginas}
                onClick={() => setPagina((p) => p + 1)}
              >
                <ChevronRight className='size-4' />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <CambiarCuentaDialog
        venta={cambiando}
        onOpenChange={(a) => !a && setCambiando(null)}
      />
      <CambiarVendedorDialog
        venta={cambiandoVendedor}
        onOpenChange={(a) => !a && setCambiandoVendedor(null)}
      />
      <AnularVentaDialog
        venta={anulando}
        onOpenChange={(abierto) => !abierto && setAnulando(null)}
      />
    </div>
  )
}

/** Renovar y WhatsApp a la vista, con texto; anular queda en el menú «…». */
function AccionesVenta({
  venta,
  onAnular,
  onCambiar,
  onVendedor,
}: {
  venta: VentaFila
  onAnular: (v: VentaFila) => void
  onCambiar: (v: VentaFila) => void
  onVendedor: (v: VentaFila) => void
}) {
  const { renovar, enlaceRecordatorio } = useAccionesVenta()
  const { activos } = useVendedores()
  const renovable = RENOVABLES.has(venta.estado ?? '')
  const enlace = renovable ? enlaceRecordatorio(venta) : null
  const anulable = venta.estado !== 'anulada'
  const cambiable = venta.estado === 'vigente' || venta.estado === 'por_vencer'

  return (
    <div className='flex items-center justify-end gap-1.5'>
      {enlace && (
        <Button variant='outline' size='sm' className='gap-1.5' asChild>
          <a href={enlace} target='_blank' rel='noreferrer'>
            <MessageCircle className='size-3.5' />
            WhatsApp
          </a>
        </Button>
      )}
      {renovable && (
        <Button
          variant='outline'
          size='sm'
          className='gap-1.5'
          onClick={() => renovar(venta)}
        >
          <RefreshCw className='size-3.5' />
          Renovar
        </Button>
      )}
      {anulable && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant='ghost'
              size='icon'
              className='size-8'
              aria-label={`Más acciones de la venta de ${venta.cliente_nombre}`}
            >
              <MoreHorizontal className='size-4' />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end' className='w-48'>
            {cambiable && (
              <DropdownMenuItem onSelect={() => onCambiar(venta)}>
                <ArrowLeftRight className='size-4' />
                Cambiar cuenta
              </DropdownMenuItem>
            )}
            {activos.length > 1 && (
              <DropdownMenuItem onSelect={() => onVendedor(venta)}>
                <UserRound className='size-4' />
                Cambiar vendedor
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              variant='destructive'
              onSelect={() => onAnular(venta)}
            >
              <Ban className='size-4' />
              Anular venta
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

function Plataforma({ venta }: { venta: VentaFila }) {
  return (
    <span className='flex min-w-0 items-center gap-2'>
      <PlataformaLogo
        nombre={venta.plataforma_nombre ?? ''}
        color={venta.plataforma_color}
        logoUrl={venta.plataforma_logo}
        tamano='xs'
      />
      <span className='truncate'>
        {venta.plataforma_nombre}
        <span className='text-muted-foreground'>
          {' '}
          · {venta.producto_nombre}
        </span>
      </span>
    </span>
  )
}

type ListaProps = {
  filas: VentaFila[]
  onAnular: (v: VentaFila) => void
  onCambiar: (v: VentaFila) => void
  onVendedor: (v: VentaFila) => void
}

function TablaVentas({ filas, onAnular, onCambiar, onVendedor }: ListaProps) {
  const { hayVarios, nombreDe } = useVendedores()
  return (
    <div className='hidden md:block'>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className='ps-6'>Cliente</TableHead>
            <TableHead>Producto</TableHead>
            <TableHead>Vence</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className='text-right'>Precio</TableHead>
            <TableHead className='pe-6 text-right'>Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filas.map((v) => (
            <TableRow
              key={v.id}
              className={v.estado === 'anulada' ? 'opacity-60' : undefined}
            >
              <TableCell className='max-w-48 ps-6'>
                <p className='truncate font-medium'>{v.cliente_nombre}</p>
                <p className='text-xs text-muted-foreground'>
                  Vendida el {v.fecha_venta ? fechaCorta(v.fecha_venta) : '—'}
                  {hayVarios && ` · ${nombreDe(v.vendido_por)}`}
                </p>
              </TableCell>
              <TableCell className='max-w-64'>
                <Plataforma venta={v} />
              </TableCell>
              <TableCell className='tabular-nums'>
                {v.fecha_fin ? fechaCorta(v.fecha_fin) : '—'}
              </TableCell>
              <TableCell>
                <EstadoBadge estado={v.estado} dias={v.dias_restantes} />
              </TableCell>
              <TableCell className='text-right font-medium tabular-nums'>
                {formatoMoneda(v.precio_venta ?? 0)}
              </TableCell>
              <TableCell className='pe-6'>
                <AccionesVenta
                  venta={v}
                  onAnular={onAnular}
                  onCambiar={onCambiar}
                  onVendedor={onVendedor}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function TarjetasVentas({
  filas,
  onAnular,
  onCambiar,
  onVendedor,
}: ListaProps) {
  const { hayVarios, nombreDe } = useVendedores()
  return (
    <ul className='divide-y md:hidden'>
      {filas.map((v) => (
        <li
          key={v.id}
          className={`space-y-3 px-4 py-4 ${v.estado === 'anulada' ? 'opacity-60' : ''}`}
        >
          <div className='min-w-0 space-y-1.5'>
            <div className='flex items-center justify-between gap-2'>
              <p className='truncate font-medium'>{v.cliente_nombre}</p>
              <p className='shrink-0 font-medium tabular-nums'>
                {formatoMoneda(v.precio_venta ?? 0)}
              </p>
            </div>
            <div className='text-sm'>
              <Plataforma venta={v} />
            </div>
            <div className='flex items-center gap-2 text-xs text-muted-foreground'>
              <EstadoBadge estado={v.estado} dias={v.dias_restantes} />
              <span className='tabular-nums'>
                Vence {v.fecha_fin ? fechaCorta(v.fecha_fin) : '—'}
                {hayVarios && ` · ${nombreDe(v.vendido_por)}`}
              </span>
            </div>
          </div>
          <AccionesVenta
            venta={v}
            onAnular={onAnular}
            onCambiar={onCambiar}
            onVendedor={onVendedor}
          />
        </li>
      ))}
    </ul>
  )
}

function CargandoFilas() {
  return (
    <div className='space-y-3 p-6' aria-label='Cargando ventas'>
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className='h-12 w-full' />
      ))}
    </div>
  )
}
