import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/lib/handle-server-error'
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
import { Textarea } from '@/components/ui/textarea'
import { useAnularVenta, type VentaFila } from '../api'

type Props = {
  venta: VentaFila | null
  onOpenChange: (abierto: boolean) => void
}

export function AnularVentaDialog({ venta, onOpenChange }: Props) {
  const [motivo, setMotivo] = useState('')
  const anular = useAnularVenta()

  async function confirmar() {
    if (!venta?.id) return
    try {
      await anular.mutateAsync({ id: venta.id, motivo: motivo.trim() })
      toast.success('Venta anulada')
      setMotivo('')
      onOpenChange(false)
    } catch (error) {
      toast.error(extractErrorMessage(error))
    }
  }

  return (
    <Dialog
      open={venta !== null}
      onOpenChange={(abierto) => {
        if (!abierto) setMotivo('')
        onOpenChange(abierto)
      }}
    >
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>Anular venta</DialogTitle>
          <DialogDescription>
            La venta de {venta?.cliente_nombre} ({venta?.plataforma_nombre})
            deja de contar en tus ingresos. No se borra ni se puede reactivar:
            si fue un error, registra una venta nueva.
          </DialogDescription>
        </DialogHeader>
        <div className='space-y-2'>
          <Label htmlFor='motivo-anulacion'>Motivo</Label>
          <Textarea
            id='motivo-anulacion'
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder='Por ejemplo: el cliente no pagó'
            rows={3}
          />
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            variant='destructive'
            disabled={motivo.trim().length === 0 || anular.isPending}
            onClick={confirmar}
            className='gap-2'
          >
            {anular.isPending && <Loader2 className='size-4 animate-spin' />}
            Anular venta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
