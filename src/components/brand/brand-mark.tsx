import { cn } from '@/lib/utils'

type BrandMarkProps = {
  className?: string
}

/**
 * Monograma de PROVENTAS. Reemplaza el ícono genérico de escudo para que la
 * marca se reconozca en la barra lateral, el login y la pestaña.
 */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span
      aria-hidden='true'
      className={cn(
        'font-heading inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-[13px] font-extrabold tracking-[-0.04em] text-primary-foreground shadow-[inset_0_-2px_0_rgb(0_0_0/0.18)]',
        className
      )}
    >
      PV
    </span>
  )
}
