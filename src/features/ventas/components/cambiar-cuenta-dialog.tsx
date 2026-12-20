import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { fechaCorta } from '@/lib/fechas'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useCuentas,
  useOcupacionPerfiles,
  type Cuenta,
} from '@/features/cuentas/api'
import { useCambiarCuentaVenta } from '../api'
import { VentaGuardada } from './venta-guardada'

export type VentaACambiar = {
  id: number
  cliente: string
  telefono: string | null
}

const NINGUNO = 'ninguno'

/**
 * Pasa a un cliente a otra cuenta o perfil de la misma plataforma, por
 * ejemplo si la cuenta se cayó. Al terminar, ofrece copiar sus datos nuevos.
 */
export function CambiarCuentaDialog({
  venta,
  onOpenChange,
}: {
  venta: VentaACambiar | null
  onOpenChange: (abierto: boolean) => void
}) {
  return (
    <Dialog open={venta !== null} onOpenChange={onOpenChange}>
      <DialogContent className='flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-md'>
        {venta && (
          <Contenido
            key={venta.id}
            venta={venta}
            onListo={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function Contenido({
  venta,
  onListo,
}: {
  venta: VentaACambiar
  onListo: () => void
}) {
  const cuentas = useCuentas()
  const ocupacion = useOcupacionPerfiles()
  const cambiar = useCambiarCuentaVenta()
  // Elección del usuario; mientras no elija, se muestra la cuenta actual
  const [eleccion, setEleccion] = useState<{
    cuentaId: string
    perfilId: string
  } | null>(null)
  const [listo, setListo] = useState<Cuenta | null>(null)

  const actual = useQuery({
    queryKey: ['ventas', 'detalle-cuenta', venta.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('suscripciones')
        .select(
          'cliente_id, cuenta_id, cuenta_perfil_id, productos ( plataforma_id )'
        )
        .eq('id', venta.id)
        .single()
      if (error) throw error
      return {
        clienteId: data.cliente_id,
        cuentaId: data.cuenta_id,
        perfilId: data.cuenta_perfil_id,
        plataformaId: data.productos.plataforma_id,
      }
    },
  })

  const cuentaId =
    eleccion?.cuentaId ??
    (actual.data?.cuentaId ? String(actual.data.cuentaId) : '')
  const perfilId =
    eleccion?.perfilId ??
    (actual.data?.perfilId ? String(actual.data.perfilId) : NINGUNO)
  const setPerfilId = (v: string) => setEleccion({ cuentaId, perfilId: v })

  const opciones = (cuentas.data ?? []).filter(
    (c) => c.activo && c.plataforma.id === actual.data?.plataformaId
  )
  const cuenta = opciones.find((c) => String(c.id) === cuentaId)

  function ocupante(perfil: number) {
    const o = ocupacion.data?.get(perfil)
    return o && o.clienteId !== actual.data?.clienteId ? o : null
  }

  const sinCambios =
    actual.data &&
    String(actual.data.cuentaId ?? '') === cuentaId &&
    String(actual.data.perfilId ?? NINGUNO) === perfilId

  async function guardar() {
    if (!cuenta) return
    try {
      await cambiar.mutateAsync({
        ventaId: venta.id,
        cuentaId: cuenta.id,
        perfilId: perfilId === NINGUNO ? null : Number(perfilId),
      })
      toast.success('Cuenta cambiada')
      setListo(cuenta)
    } catch (error) {
      toast.error(extractErrorMessage(error))
    }
  }

  if (listo) {
    return (
      <VentaGuardada
        titulo='Cuenta cambiada'
        cuenta={listo}
        perfilId={perfilId === NINGUNO ? null : Number(perfilId)}
        cliente={venta.cliente}
        telefono={venta.telefono}
        onListo={onListo}
      />
    )
  }

  return (
    <>
      <DialogHeader className='border-b p-6'>
        <DialogTitle>Cambiar la cuenta de {venta.cliente}</DialogTitle>
        <DialogDescription>
          Úsalo si la cuenta se cayó o le cambiaste el acceso. Se cambia su
          venta actual y, si ya pagó la siguiente, también esa.
        </DialogDescription>
      </DialogHeader>
      <div className='space-y-4 overflow-y-auto p-6'>
        {actual.isLoading || cuentas.isLoading ? (
          <Skeleton className='h-24 w-full' />
        ) : opciones.length === 0 ? (
          <p className='text-sm text-muted-foreground'>
            No tienes otras cuentas activas de esta plataforma. Registra una en
            Cuentas y vuelve aquí.
          </p>
        ) : (
          <>
            <div className='space-y-2'>
              <Label>Cuenta</Label>
              <Select
                value={cuentaId}
                onValueChange={(v) => {
                  const elegida = opciones.find((c) => String(c.id) === v)
                  const libre = elegida?.perfiles.find(
                    (p) => ocupante(p.id) === null
                  )
                  setEleccion({
                    cuentaId: v,
                    perfilId: libre ? String(libre.id) : NINGUNO,
                  })
                }}
              >
                <SelectTrigger className='w-full' aria-label='Cuenta'>
                  <SelectValue placeholder='Elige la cuenta' />
                </SelectTrigger>
                <SelectContent>
                  {opciones.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.correo ?? c.usuario ?? `Cuenta ${c.id}`}
                      {c.id === actual.data?.cuentaId ? ' · la actual' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {cuenta && cuenta.perfiles.length > 0 && (
              <div className='space-y-2'>
                <Label>Perfil</Label>
                <Select value={perfilId} onValueChange={setPerfilId}>
                  <SelectTrigger className='w-full' aria-label='Perfil'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NINGUNO}>Sin perfil</SelectItem>
                    {cuenta.perfiles.map((p) => {
                      const o = ocupante(p.id)
                      return (
                        <SelectItem key={p.id} value={String(p.id)}>
                          {p.nombre} ·{' '}
                          {o
                            ? `Ocupado por ${o.cliente} hasta ${fechaCorta(o.fechaFin)}`
                            : 'Libre'}
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>
            )}
          </>
        )}
      </div>
      <DialogFooter className='border-t p-6'>
        <Button variant='ghost' onClick={onListo}>
          Cancelar
        </Button>
        <Button
          onClick={() => void guardar()}
          disabled={!cuenta || sinCambios || cambiar.isPending}
        >
          {cambiar.isPending && <Loader2 className='size-4 animate-spin' />}
          Cambiar cuenta
        </Button>
      </DialogFooter>
    </>
  )
}
