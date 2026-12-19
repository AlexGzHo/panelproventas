import { AuthLayout } from '../auth-layout'
import { ForgotPasswordForm } from './components/forgot-password-form'

export function ForgotPassword() {
  return (
    <AuthLayout>
      <div className='space-y-2'>
        <h1 className='font-heading text-2xl font-bold tracking-[-0.02em]'>
          ¿Olvidaste tu contraseña?
        </h1>
        <p className='text-sm text-muted-foreground'>
          Escribe tu correo registrado y te enviaremos un enlace para crear una
          nueva.
        </p>
      </div>
      <ForgotPasswordForm />
    </AuthLayout>
  )
}
