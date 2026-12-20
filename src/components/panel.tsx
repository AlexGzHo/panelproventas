import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Reglas de diseño del panel (ver docs/DISENO.md):
 * - Panel: tarjeta con encabezado fijo y alto mínimo común, para que los
 *   paneles de una misma fila midan lo mismo.
 * - MetricCard: cifra con etiqueta, de alto fijo.
 * - Las cuadrículas usan `gap-6` (24 px) y las secciones `gap-8` (32 px).
 */
type PanelProps = {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  contentClassName?: string
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
}: PanelProps) {
  return (
    <section
      className={cn(
        'flex h-full min-h-80 flex-col rounded-xl border bg-card',
        className
      )}
    >
      <header className='flex min-h-16 items-center justify-between gap-3 border-b px-6 py-4'>
        <div className='min-w-0'>
          <h2 className='font-heading truncate text-base font-semibold tracking-tight'>
            {title}
          </h2>
          {description && (
            <p className='truncate text-xs text-muted-foreground'>
              {description}
            </p>
          )}
        </div>
        {action && <div className='shrink-0'>{action}</div>}
      </header>
      <div className={cn('flex flex-1 flex-col', contentClassName)}>
        {children}
      </div>
    </section>
  )
}

type MetricCardProps = {
  label: string
  value: string
  detail?: string
  tone?: 'default' | 'alerta'
  icon?: ReactNode
}

export function MetricCard({
  label,
  value,
  detail,
  tone = 'default',
  icon,
}: MetricCardProps) {
  return (
    <div className='flex h-32 flex-col justify-between rounded-xl border bg-card p-5'>
      <div className='flex items-center gap-2 text-sm text-muted-foreground'>
        {icon && (
          <span
            className={cn(
              'flex size-7 items-center justify-center rounded-md',
              tone === 'alerta'
                ? 'bg-estado-por-vencer-bg text-estado-por-vencer'
                : 'bg-muted text-muted-foreground'
            )}
          >
            {icon}
          </span>
        )}
        <span className='truncate'>{label}</span>
      </div>
      <div>
        <p className='font-heading text-3xl leading-none font-bold tracking-tight text-foreground tabular-nums'>
          {value}
        </p>
        {detail && (
          <p
            className={cn(
              'mt-1.5 truncate text-xs',
              tone === 'alerta'
                ? 'font-medium text-estado-por-vencer-text'
                : 'text-muted-foreground'
            )}
          >
            {detail}
          </p>
        )}
      </div>
    </div>
  )
}
