import { useDeferredValue, useState } from 'react'
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Users,
} from 'lucide-react'
import { useNuevaVentaStore } from '@/stores/nueva-venta-store'
import { fechaCorta } from '@/lib/fechas'
import { formatoMoneda } from '@/lib/formato'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { POR_PAGINA } from '@/features/ventas/api'
import { useClientes, type ClienteResumen } from './api'
import { FichaClienteSheet } from './components/ficha-cliente-sheet'

export function Clientes() {
  const { openNuevaVenta } = useNuevaVentaStore()
  const [busqueda, setBusqueda] = useState('')
  const [pagina, setPagina] = useState(0)
  const [abiertoId, setAbiertoId] = useState<number | null>(null)
  const busquedaDiferida = useDeferredValue(busqueda)

  const clientes = useClientes({ busqueda: busquedaDiferida, pagina })
  const filas = clientes.data?.filas ?? []
  const total = clientes.data?.total ?? 0
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA))
  const abierto: ClienteResumen | null =
    filas.find((c) => c.id === abiertoId) ?? null
  const buscando = busquedaDiferida.trim() !== ''

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Clientes'
        description='Tus clientes, lo que te compraron y su WhatsApp a un toque.'
      />

      <Card className='gap-0 py-0 shadow-none'>
        <div className='flex flex-col gap-3 border-b px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6'>
          <p className='text-sm text-muted-foreground tabular-nums'>
            {clientes.isLoading
              ? 'Cargando…'
              : `${total} ${total === 1 ? 'cliente' : 'clientes'}`}
          </p>
          <div className='relative w-full sm:w-72'>
            <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              aria-label='Buscar cliente'
              placeholder='Nombre o teléfono'
              className='ps-9'
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value)
                setPagina(0)
              }}
            />
          </div>
        </div>

        {clientes.isLoading ? (
          <div className='space-y-3 p-6'>
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className='h-12 w-full' />
            ))}
          </div>
        ) : clientes.isError ? (
          <EmptyState
            icon={AlertCircle}
            title='No se pudieron cargar los clientes'
            description='Revisa tu conexión e inténtalo otra vez.'
            actions={
              <Button variant='outline' onClick={() => void clientes.refetch()}>
                Reintentar
              </Button>
            }
          />
        ) : filas.length === 0 ? (
          <EmptyState
            icon={Users}
            title={
              buscando ? 'Ningún cliente coincide' : 'Todavía no hay clientes'
            }
            description={
              buscando
                ? 'Prueba con otra parte del nombre o del número.'
                : 'Los clientes se crean solos al registrar una venta, sin pasos extra.'
            }
            actions={
              buscando ? undefined : (
                <Button onClick={openNuevaVenta} className='gap-2'>
                  <Plus className='size-4' />
                  Registrar venta
                </Button>
              )
            }
          />
        ) : (
          <ul className='divide-y'>
            {filas.map((c) => (
              <li key={c.id}>
                <button
                  type='button'
                  onClick={() => setAbiertoId(c.id)}
                  className='flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none sm:px-6'
                >
                  <span className='font-heading flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary-soft-foreground'>
                    {c.nombre.trim().charAt(0).toUpperCase()}
                  </span>
                  <span className='min-w-0 flex-1'>
                    <span className='block truncate text-sm font-medium'>
                      {c.nombre}
                    </span>
                    <span className='block truncate text-xs text-muted-foreground'>
                      {c.telefono ?? 'Sin teléfono'}
                    </span>
                  </span>
                  <span className='hidden text-right sm:block'>
                    <span className='block text-sm font-medium tabular-nums'>
                      {formatoMoneda(c.total)}
                    </span>
                    <span className='block text-xs text-muted-foreground'>
                      {c.compras} {c.compras === 1 ? 'compra' : 'compras'}
                      {c.ultimaVenta &&
                        ` · última ${fechaCorta(c.ultimaVenta)}`}
                    </span>
                  </span>
                  <ChevronRight className='size-4 shrink-0 text-muted-foreground' />
                </button>
              </li>
            ))}
          </ul>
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

      <FichaClienteSheet
        cliente={abierto}
        onOpenChange={(a) => !a && setAbiertoId(null)}
      />
    </div>
  )
}
