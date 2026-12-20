import { type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

/** Diálogo corto con un formulario y un botón de confirmar. */
export function DialogoAccion({
  abierto,
  onOpenChange,
  titulo,
  descripcion,
  children,
  confirmar,
  onConfirmar,
  pendiente,
  peligro,
  deshabilitado,
}: {
  abierto: boolean
  onOpenChange: (abierto: boolean) => void
  titulo: string
  descripcion?: ReactNode
  children?: ReactNode
  confirmar: string
  onConfirmar: () => void
  pendiente?: boolean
  peligro?: boolean
  deshabilitado?: boolean
}) {
  return (
    <Dialog open={abierto} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <form
          className='flex flex-col gap-4'
          onSubmit={(e) => {
            e.preventDefault()
            onConfirmar()
          }}
        >
          <DialogHeader>
            <DialogTitle>{titulo}</DialogTitle>
            {descripcion && (
              <DialogDescription>{descripcion}</DialogDescription>
            )}
          </DialogHeader>
          {children}
          <DialogFooter>
            <Button
              type='button'
              variant='ghost'
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type='submit'
              variant={peligro ? 'destructive' : 'default'}
              disabled={pendiente || deshabilitado}
              className='gap-2'
            >
              {pendiente && <Loader2 className='size-4 animate-spin' />}
              {confirmar}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
