import { type ReactNode } from 'react'
import { Store, UserRound } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Elige de dónde viene la cuenta: de un proveedor (y entonces se pide cuál)
 * o propia. Una cuenta propia es la que no tiene proveedor.
 */
export function OrigenCuenta({
  propia,
  onChange,
  children,
}: {
  propia: boolean
  onChange: (propia: boolean) => void
  /** Campo del proveedor, que solo se muestra si no es propia. */
  children: ReactNode
}) {
  const opciones = [
    { valor: false, etiqueta: 'De un proveedor', icono: Store },
    { valor: true, etiqueta: 'Es mía', icono: UserRound },
  ]
  return (
    <div className='space-y-3'>
      <div
        role='radiogroup'
        aria-label='De dónde viene la cuenta'
        className='grid grid-cols-2 gap-2'
      >
        {opciones.map((o) => {
          const activa = propia === o.valor
          return (
            <button
              key={o.etiqueta}
              type='button'
              role='radio'
              aria-checked={activa}
              onClick={() => onChange(o.valor)}
              className={cn(
                'flex min-h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                activa
                  ? 'border-primary bg-primary-soft text-primary-soft-foreground'
                  : 'text-muted-foreground hover:bg-muted'
              )}
            >
              <o.icono className='size-4' />
              {o.etiqueta}
            </button>
          )
        })}
      </div>
      {propia ? (
        <p className='text-xs text-muted-foreground'>
          Cuenta tuya: no se asocia a ningún proveedor y en Reportes aparece
          como «Cuentas propias».
        </p>
      ) : (
        children
      )}
    </div>
  )
}
