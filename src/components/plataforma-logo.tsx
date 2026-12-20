import { useState } from 'react'
import { cn } from '@/lib/utils'

const TAMANOS = {
  xs: 'size-5 text-[10px] rounded-md',
  sm: 'size-7 text-xs rounded-lg',
  md: 'size-9 text-sm rounded-lg',
  lg: 'size-12 text-base rounded-xl',
} as const

/**
 * Logo de una plataforma. Si no tiene imagen (o no carga), muestra su
 * inicial sobre su color.
 */
export function PlataformaLogo({
  nombre,
  color,
  logoUrl,
  tamano = 'sm',
  className,
}: {
  nombre: string
  color?: string | null
  logoUrl?: string | null
  tamano?: keyof typeof TAMANOS
  className?: string
}) {
  const [fallo, setFallo] = useState(false)
  const base = cn(
    'inline-flex shrink-0 items-center justify-center overflow-hidden font-semibold',
    TAMANOS[tamano],
    className
  )

  if (logoUrl && !fallo) {
    return (
      <span className={cn(base, 'border bg-white')}>
        <img
          src={logoUrl}
          alt=''
          loading='lazy'
          className='size-full object-contain p-0.5'
          onError={() => setFallo(true)}
        />
      </span>
    )
  }

  return (
    <span
      aria-hidden
      className={cn(base, 'bg-muted-foreground text-white')}
      style={color ? { backgroundColor: color } : undefined}
    >
      {nombre.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}
