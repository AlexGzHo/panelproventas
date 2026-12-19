import { type ReactNode } from 'react'
import { type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

type EmptyStateProps = {
  icon: LucideIcon
  title: string
  description: ReactNode
  actions?: ReactNode
  /** Marca la sección como una función que todavía no está disponible. */
  proximamente?: boolean
  size?: 'default' | 'compact'
  className?: string
}

/** Estado vacío uniforme: explica qué aparecerá aquí y cuál es el siguiente paso. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  actions,
  proximamente,
  size = 'default',
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-4 text-center',
        size === 'default' ? 'py-14' : 'py-8',
        className
      )}
    >
      <div
        className={cn(
          'mb-4 flex items-center justify-center rounded-xl border bg-muted/60 text-muted-foreground',
          size === 'default' ? 'size-12' : 'size-10'
        )}
      >
        <Icon className={size === 'default' ? 'size-5' : 'size-4'} />
      </div>
      <div className='flex flex-wrap items-center justify-center gap-2'>
        <h3
          className={cn(
            'font-heading font-semibold tracking-tight text-foreground',
            size === 'default' ? 'text-base' : 'text-sm'
          )}
        >
          {title}
        </h3>
        {proximamente && (
          <Badge
            variant='secondary'
            className='rounded-full px-2 text-[11px] font-medium'
          >
            Próximamente
          </Badge>
        )}
      </div>
      <p
        className={cn(
          'mt-1.5 max-w-sm text-muted-foreground',
          size === 'default' ? 'text-sm' : 'text-[13px]'
        )}
      >
        {description}
      </p>
      {actions && (
        <div className='mt-6 flex flex-wrap items-center justify-center gap-2.5'>
          {actions}
        </div>
      )}
    </div>
  )
}
