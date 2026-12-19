import { useSearch } from '@tanstack/react-router'
import { AuthLayout } from '../auth-layout'
import { UserAuthForm } from './components/user-auth-form'

export function SignIn() {
  const search = useSearch({ strict: false }) as { redirect?: string }
  const redirect = search.redirect

  return (
    <AuthLayout>
      <div className='space-y-2'>
        <h1 className='font-heading text-2xl font-bold tracking-[-0.02em]'>
          Inicia sesión
        </h1>
        <p className='text-sm text-muted-foreground'>
          Entra con el correo y la contraseña de tu equipo.
        </p>
      </div>
      <UserAuthForm redirectTo={redirect} />
      <p className='text-center text-xs text-muted-foreground lg:hidden'>
        Acceso solo para el equipo de ventas
      </p>
    </AuthLayout>
  )
}
