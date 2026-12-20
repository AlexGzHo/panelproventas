import { type ReactNode } from 'react'
import { Link, Navigate, useLocation } from '@tanstack/react-router'
import { Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSuscripcion } from '../api'

const SIEMPRE_ABIERTAS = ['/mi-suscripcion']

/**
 * Decide qué puede abrir cada quien:
 * - la admin (sin modo soporte) solo ve la administración;
 * - un vendedor no entra a la administración;
 * - un negocio vencido o suspendido solo ve «Mi suscripción».
 */
export function Guardia({ children }: { children: ReactNode }) {
  const { data: s, isLoading } = useSuscripcion()
  const ruta = useLocation({ select: (l) => l.pathname })
  if (isLoading || !s) return children

  const enAdmin = ruta.startsWith('/admin')
  if (s.es_admin && !s.en_soporte && !enAdmin) return <Navigate to='/admin' />
  if (!s.es_admin && enAdmin) return <Navigate to='/' />

  const cerrado = s.estado === 'bloqueado' || s.estado === 'suspendido'
  if (
    cerrado &&
    !s.en_soporte &&
    !SIEMPRE_ABIERTAS.some((r) => ruta.startsWith(r))
  ) {
    return (
      <div className='mx-auto mt-16 flex max-w-md flex-col items-center gap-4 text-center'>
        <span className='flex size-12 items-center justify-center rounded-full bg-muted'>
          <Lock className='size-5' />
        </span>
        <h1 className='font-heading text-2xl font-bold'>
          {s.estado === 'suspendido'
            ? 'Tu negocio está suspendido'
            : 'Tu acceso venció'}
        </h1>
        <p className='text-sm text-muted-foreground'>
          Tus clientes, cuentas y ventas siguen guardados. Renueva tu
          suscripción y el panel vuelve a abrirse con todo como lo dejaste.
        </p>
        <Button asChild>
          <Link to='/mi-suscripcion'>Ir a Mi suscripción</Link>
        </Button>
      </div>
    )
  }
  return children
}
