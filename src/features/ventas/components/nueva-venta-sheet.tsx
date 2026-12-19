import { useEffect } from 'react'
import { PlusCircle, ShoppingBag } from 'lucide-react'
import { useNuevaVentaStore } from '@/stores/nueva-venta-store'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

export function NuevaVentaSheet() {
  const { isOpen, setIsOpen, openNuevaVenta } = useNuevaVentaStore()

  // Atajo de teclado: pulsar 'n' o 'N' fuera de campos de texto abre el Sheet
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() === 'n' &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        const target = event.target as HTMLElement | null
        const isEditable =
          target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.tagName === 'SELECT' ||
          target?.isContentEditable

        if (!isEditable) {
          event.preventDefault()
          openNuevaVenta()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [openNuevaVenta])

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent
        side='right'
        className='flex w-full flex-col p-0 sm:max-w-md'
      >
        <SheetHeader className='border-b p-6'>
          <div className='flex items-center gap-2'>
            <div className='flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground'>
              <ShoppingBag className='size-4' />
            </div>
            <div>
              <SheetTitle className='text-lg font-semibold'>
                Nueva venta
              </SheetTitle>
              <SheetDescription className='text-xs'>
                Cliente y producto: el resto se completa solo
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className='flex flex-1 flex-col gap-6 p-6'>
          <div className='flex items-start gap-3 rounded-xl border bg-muted/40 p-4'>
            <PlusCircle className='mt-0.5 size-4 shrink-0 text-muted-foreground' />
            <p className='text-sm text-muted-foreground'>
              El formulario de registro rápido estará disponible pronto. Así
              funcionará:
            </p>
          </div>
          <ol className='space-y-4'>
            {[
              ['Elige el cliente', 'Búscalo por nombre o créalo al momento.'],
              ['Elige el producto', 'Agrupado por plataforma, con su precio.'],
              [
                'Confirma y guarda',
                'Fechas y método de pago ya vienen listos.',
              ],
            ].map(([titulo, detalle], i) => (
              <li key={titulo} className='flex gap-3'>
                <span className='font-heading flex size-7 shrink-0 items-center justify-center rounded-full border bg-card text-xs font-semibold text-foreground tabular-nums'>
                  {i + 1}
                </span>
                <div>
                  <p className='text-sm font-medium text-foreground'>
                    {titulo}
                  </p>
                  <p className='text-sm text-muted-foreground'>{detalle}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </SheetContent>
    </Sheet>
  )
}
