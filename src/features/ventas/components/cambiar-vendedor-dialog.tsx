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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useCambiarVendedor, useVendedores, type VentaFila } from '../api'

type Props = {
  venta: VentaFila | null
  onOpenChange: (abierto: boolean) => void
}

export function CambiarVendedorDialog({ venta, onOpenChange }: Props) {
  return (
    <Dialog open={venta !== null} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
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
  venta: VentaFila
  onListo: () => void
}) {
  const { activos } = useVendedores()
  const cambiar = useCambiarVendedor()
  const [vendedor, setVendedor] = useState(venta.vendido_por ?? '')

  async function guardar() {
    if (!venta.id) return
    try {
      await cambiar.mutateAsync({ id: venta.id, vendedor })
      toast.success('Vendedor cambiado')
      onListo()
    } catch (error) {
      toast.error(extractErrorMessage(error))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Cambiar vendedor</DialogTitle>
        <DialogDescription>
          La venta de {venta.cliente_nombre} ({venta.plataforma_nombre}) y su
          ganancia contarán para quien elijas. Quién la registró no cambia.
        </DialogDescription>
      </DialogHeader>
      <Select value={vendedor} onValueChange={setVendedor}>
        <SelectTrigger className='w-full' aria-label='Vendido por'>
          <SelectValue placeholder='Elige quién vendió' />
        </SelectTrigger>
        <SelectContent>
          {activos.map((v) => (
            <SelectItem key={v.id} value={v.id}>
              {v.nombre}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <DialogFooter>
        <Button variant='outline' onClick={onListo}>
          Cancelar
        </Button>
        <Button
          disabled={
            !vendedor || vendedor === venta.vendido_por || cambiar.isPending
          }
          onClick={() => void guardar()}
        >
          {cambiar.isPending && <Loader2 className='size-4 animate-spin' />}
          Guardar
        </Button>
      </DialogFooter>
    </>
  )
}
