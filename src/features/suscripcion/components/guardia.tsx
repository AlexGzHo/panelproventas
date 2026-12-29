import { type ReactNode } from 'react'
import { Link, Navigate, useLocation } from '@tanstack/react-router'
import { Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSuscripcion, useVeTodo } from '../api'

const SIEMPRE_ABIERTAS = ['/mi-suscripcion']
const SOLO_GESTORES = ['/avisos', '/papelera', '/mi-suscripcion', '/negocio']

/**
 * Decide qué puede abrir cada quien:
 * - la admin (sin modo soporte) solo ve la administración;
 * - quien no es admin no entra a la administración;
 * - un vendedor no abre lo que es del dueño y sus socios;
 * - a quien quitaron del equipo se le explica;
 * - un negocio vencido o suspendido solo ve «Mi suscripción».
 */
export function Guardia({ children }: { children: ReactNode }) {
  const { data: s, isLoading } = useSuscripcion()
  const ruta = useLocation({ select: (l) => l.pathname })
  const veTodo = useVeTodo()
  if (isLoading) return children
  if (s === null) return <Navigate to='/sin-acceso' />
  if (!s) return children

  const enAdmin = ruta.startsWith('/admin')
  if (s.es_admin && !s.en_soporte && !enAdmin) return <Navigate to='/admin' />
  if (!s.es_admin && enAdmin) return <Navigate to='/' />

  const cerrado = s.estado === 'bloqueado' || s.estado === 'suspendido'
  if (
    cerrado &&
    !s.en_soporte &&
    !(veTodo && SIEMPRE_ABIERTAS.some((r) => ruta.startsWith(r)))
  ) {
    return (
      <div className='mx-auto mt-16 flex max-w-md flex-col items-center gap-4 text-center'>
        <span className='flex size-12 items-center justify-center rounded-full bg-muted'>
          <Lock className='size-5' />
        </span>
        <h1 className='font-heading text-2xl font-bold'>
          {s.estado === 'suspendido'
            ? 'Tu negocio está suspendido'
            : s.es_dueno
              ? 'Tu acceso venció'
              : 'El panel de tu negocio venció'}
        </h1>
        <p className='text-sm text-muted-foreground'>
          Tus clientes, cuentas y ventas siguen guardados.{' '}
          {s.es_dueno
            ? 'Renueva tu suscripción y el panel vuelve a abrirse con todo como lo dejaste.'
            : 'El dueño del negocio debe renovar la suscripción para volver a abrirlo.'}
        </p>
        {s.es_dueno && (
          <Button asChild>
            <Link to='/mi-suscripcion'>Ir a Mi suscripción</Link>
          </Button>
        )}
      </div>
    )
  }
  if (!veTodo && SOLO_GESTORES.some((r) => ruta.startsWith(r)))
    return <Navigate to='/' />
  return children
}
