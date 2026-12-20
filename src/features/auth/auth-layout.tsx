import { BrandMark } from '@/components/brand/brand-mark'

type AuthLayoutProps = {
  children: React.ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className='grid min-h-svh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]'>
      {/* Panel de marca: solo en escritorio */}
      <aside className='relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex'>
        <div className='flex items-center gap-3'>
          <BrandMark className='size-10 bg-primary-foreground text-base text-primary shadow-none' />
          <span className='font-heading text-lg font-bold tracking-tight'>
            Proventas
          </span>
        </div>
        <div className='max-w-md space-y-4'>
          <p className='font-heading text-4xl leading-[1.1] font-bold tracking-[-0.02em]'>
            Tus ventas de suscripciones, en orden y al día.
          </p>
          <p className='text-base text-primary-foreground/75'>
            Registra cada venta en segundos y entérate a tiempo de las cuentas
            que vencen.
          </p>
        </div>
        <p className='text-sm text-primary-foreground/60'>
          Tu catálogo, tus costos y tus clientes, solo para ti
        </p>
        <div
          aria-hidden='true'
          className='pointer-events-none absolute -end-24 -bottom-24 size-80 rounded-full border-[40px] border-primary-foreground/[0.06]'
        />
      </aside>

      <main className='flex items-center justify-center px-4 py-10 sm:px-8'>
        <div className='flex w-full max-w-sm flex-col gap-8'>
          <div className='flex items-center gap-2.5 lg:hidden'>
            <BrandMark />
            <span className='font-heading text-lg font-bold tracking-tight'>
              Proventas
            </span>
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
