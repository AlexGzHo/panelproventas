import { useState } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DialogoAccion } from '@/components/dialogo-accion'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { Panel } from '@/components/panel'
import { usePuedeEscribir } from '@/features/suscripcion/api'
import {
  diasRestantes,
  useBorrarDefinitivo,
  usePapelera,
  useRestaurar,
  type ElementoPapelera,
} from './api'

const GRUPOS = [
  { tabla: 'clientes', titulo: 'Clientes' },
  { tabla: 'cuentas', titulo: 'Cuentas' },
  { tabla: 'cuenta_perfiles', titulo: 'Perfiles' },
] as const

export function Papelera() {
  const { data: elementos = [], isLoading } = usePapelera()
  const restaurar = useRestaurar()
  const puedeEscribir = usePuedeEscribir()
  const [borrar, setBorrar] = useState<ElementoPapelera | null>(null)

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Papelera'
        description='Lo que quitas se guarda aquí 30 días por si te equivocaste. Después se borra solo.'
      />
      {isLoading ? null : !elementos.length ? (
        <EmptyState
          icon={Trash2}
          title='La papelera está vacía'
          description='Cuando quites un cliente, una cuenta o un perfil, aparecerá aquí.'
        />
      ) : (
        GRUPOS.map((g) => {
          const lista = elementos.filter((e) => e.tabla === g.tabla)
          if (!lista.length) return null
          return (
            <Panel
              key={g.tabla}
              title={g.titulo}
              description={`${lista.length} en la papelera`}
              className='min-h-0'
            >
              <ul className='divide-y'>
                {lista.map((e) => {
                  const dias = diasRestantes(e.archivadoEn)
                  return (
                    <li
                      key={`${e.tabla}-${e.id}`}
                      className='flex flex-wrap items-center gap-3 px-6 py-3'
                    >
                      <div className='min-w-0 flex-1'>
                        <p className='truncate text-sm font-medium'>
                          {e.titulo}
                        </p>
                        <p className='truncate text-xs text-muted-foreground'>
                          {e.detalle} ·{' '}
                          {e.conVentas
                            ? 'tiene ventas: se queda aquí guardada'
                            : dias === 0
                              ? 'se borra hoy'
                              : `se borra en ${dias} ${dias === 1 ? 'día' : 'días'}`}
                        </p>
                      </div>
                      <Button
                        size='sm'
                        variant='outline'
                        className='gap-1.5'
                        disabled={!puedeEscribir || restaurar.isPending}
                        onClick={() =>
                          restaurar.mutate(
                            { tabla: e.tabla, id: e.id },
                            {
                              onSuccess: () =>
                                toast.success(`${e.titulo} volvió a su lugar`),
                            }
                          )
                        }
                      >
                        <RotateCcw className='size-3.5' />
                        Restaurar
                      </Button>
                      <Button
                        size='sm'
                        variant='ghost'
                        className='text-destructive'
                        disabled={!puedeEscribir}
                        onClick={() => setBorrar(e)}
                      >
                        Borrar ya
                      </Button>
                    </li>
                  )
                })}
              </ul>
            </Panel>
          )
        })
      )}
      {borrar && (
        <BorrarDialog elemento={borrar} onCerrar={() => setBorrar(null)} />
      )}
    </div>
  )
}

function BorrarDialog({
  elemento,
  onCerrar,
}: {
  elemento: ElementoPapelera
  onCerrar: () => void
}) {
  const borrar = useBorrarDefinitivo()
  return (
    <DialogoAccion
      abierto
      onOpenChange={(a) => !a && onCerrar()}
      titulo={`¿Borrar ${elemento.titulo} para siempre?`}
      descripcion={
        elemento.tabla === 'cuentas'
          ? 'Se borran la cuenta, sus perfiles y su contraseña guardada. No se puede deshacer.'
          : 'No se puede deshacer.'
      }
      confirmar='Borrar para siempre'
      peligro
      pendiente={borrar.isPending}
      onConfirmar={() =>
        borrar.mutate(
          { tabla: elemento.tabla, id: elemento.id },
          {
            onSuccess: () => {
              toast.success('Borrado')
              onCerrar()
            },
            onError: onCerrar,
          }
        )
      }
    />
  )
}
