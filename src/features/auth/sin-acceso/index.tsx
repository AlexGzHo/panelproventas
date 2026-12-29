import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Loader2, LogOut } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button'
import { AuthLayout } from '../auth-layout'

/** Pantalla para quien inició sesión pero aún no fue activado como miembro. */
export function SinAcceso() {
  const navigate = useNavigate()
  const { user, signOut } = useAuthStore()
  const [saliendo, setSaliendo] = useState(false)

  async function salir() {
    setSaliendo(true)
    await signOut()
    await navigate({ to: '/login', replace: true })
  }

  return (
    <AuthLayout>
      <div className='space-y-2'>
        <h1 className='font-heading text-2xl font-bold tracking-[-0.02em]'>
          Tu usuario no tiene acceso
        </h1>
        <p className='text-sm text-muted-foreground'>
          Entraste como{' '}
          <span className='font-medium text-foreground'>
            {user?.email ?? 'este usuario'}
          </span>
          , pero este usuario ya no está activo en ningún negocio. Habla con el
          dueño del negocio, o abre el enlace de invitación que te envíen.
        </p>
      </div>
      <Button
        variant='outline'
        className='w-full gap-2'
        onClick={salir}
        disabled={saliendo}
      >
        {saliendo ? (
          <Loader2 className='size-4 animate-spin' />
        ) : (
          <LogOut className='size-4' />
        )}
        Cerrar sesión
      </Button>
    </AuthLayout>
  )
}
