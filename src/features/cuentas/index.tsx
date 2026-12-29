import { useMemo, useState } from 'react'
import { KeyRound, Plus, RotateCw, Search } from 'lucide-react'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { useVeTodo } from '@/features/suscripcion/api'
import {
  CambiarCuentaDialog,
  type VentaACambiar,
} from '@/features/ventas/components/cambiar-cuenta-dialog'
import { useCuentas, useUsosDeCuentas } from './api'
import { EditarCuentaSheet } from './components/editar-cuenta-sheet'
import { FichaCuenta } from './components/ficha-cuenta'
import { NuevaCuentaSheet } from './components/nueva-cuenta-sheet'

export function Cuentas() {
  const cuentas = useCuentas()
  const usos = useUsosDeCuentas()
  const veTodo = useVeTodo()
  const [cambiando, setCambiando] = useState<VentaACambiar | null>(null)
  const [abierta, setAbierta] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [editandoId, setEditandoId] = useState<number | null>(null)
  const editando = cuentas.data?.find((c) => c.id === editandoId) ?? null

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    const lista = cuentas.data ?? []
    if (!q) return lista
    return lista.filter((c) =>
      [c.plataforma.nombre, c.correo, c.usuario, c.proveedor?.nombre]
        .filter(Boolean)
        .some((t) => t!.toLowerCase().includes(q))
    )
  }, [cuentas.data, busqueda])

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Cuentas'
        description='Las cuentas del negocio, con sus datos de acceso listos para copiar.'
        actions={
          veTodo && (
            <Button onClick={() => setAbierta(true)} className='gap-2'>
              <Plus className='size-4' />
              Nueva cuenta
            </Button>
          )
        }
      />

      {(cuentas.data?.length ?? 0) > 0 && (
        <div className='relative w-full sm:w-80'>
          <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
          <Input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            aria-label='Buscar cuenta'
            placeholder={
              veTodo ? 'Plataforma, correo o proveedor' : 'Plataforma o correo'
            }
            className='h-10 ps-9'
          />
        </div>
      )}

      {cuentas.isLoading ? (
        <div className='grid gap-6 md:grid-cols-2 2xl:grid-cols-3'>
          {[0, 1].map((i) => (
            <Skeleton key={i} className='h-72 rounded-xl' />
          ))}
        </div>
      ) : cuentas.isError ? (
        <div className='rounded-xl border bg-card'>
          <EmptyState
            icon={KeyRound}
            title='No se pudieron cargar las cuentas'
            description={extractErrorMessage(cuentas.error)}
            actions={
              <Button
                variant='outline'
                className='gap-2'
                onClick={() => cuentas.refetch()}
              >
                <RotateCw className='size-4' />
                Reintentar
              </Button>
            }
          />
        </div>
      ) : (cuentas.data?.length ?? 0) === 0 ? (
        <div className='rounded-xl border bg-card'>
          <EmptyState
            icon={KeyRound}
            title='Todavía no hay cuentas'
            description={
              veTodo
                ? 'Registra la primera cuenta de tu proveedor. Cada plataforma pide solo sus datos: Netflix con perfiles y PIN, ChatGPT con correo y contraseña.'
                : 'El dueño o un socio del negocio las registra.'
            }
            actions={
              veTodo && (
                <Button onClick={() => setAbierta(true)} className='gap-2'>
                  <Plus className='size-4' />
                  Registrar cuenta
                </Button>
              )
            }
          />
        </div>
      ) : filtradas.length === 0 ? (
        <p className='text-sm text-muted-foreground'>
          Ninguna cuenta coincide con «{busqueda}».
        </p>
      ) : (
        <div className='grid gap-6 md:grid-cols-2 2xl:grid-cols-3'>
          {filtradas.map((c) => (
            <FichaCuenta
              key={c.id}
              cuenta={c}
              usos={usos.data?.get(c.id) ?? []}
              onEditar={veTodo ? () => setEditandoId(c.id) : undefined}
              onCambiar={(u) =>
                u.suscripcionId !== null &&
                setCambiando({
                  id: u.suscripcionId,
                  cliente: u.cliente,
                  telefono: u.telefono,
                })
              }
            />
          ))}
        </div>
      )}

      <NuevaCuentaSheet open={abierta} onOpenChange={setAbierta} />
      <CambiarCuentaDialog
        venta={cambiando}
        onOpenChange={(a) => !a && setCambiando(null)}
      />
      <EditarCuentaSheet
        cuenta={editando}
        clientesQueLaUsan={
          editando ? (usos.data?.get(editando.id)?.length ?? 0) : 0
        }
        onOpenChange={(a) => !a && setEditandoId(null)}
      />
    </div>
  )
}
