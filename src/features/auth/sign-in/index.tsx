import { Link, useSearch } from '@tanstack/react-router'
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
          Entra con tu correo y tu contraseña.
        </p>
      </div>
      <UserAuthForm redirectTo={redirect} />
      <p className='text-center text-sm text-muted-foreground'>
        ¿Vendes suscripciones?{' '}
        <Link
          to='/registro'
          className='font-medium text-foreground underline-offset-4 hover:underline'
        >
          Crea tu panel gratis
        </Link>
      </p>
    </AuthLayout>
  )
}
