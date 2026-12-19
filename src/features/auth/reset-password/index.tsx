import { AuthLayout } from '../auth-layout'
import { ResetPasswordForm } from './components/reset-password-form'

export function ResetPassword() {
  return (
    <AuthLayout>
      <div className='space-y-2'>
        <h1 className='font-heading text-2xl font-bold tracking-[-0.02em]'>
          Crea una nueva contraseña
        </h1>
        <p className='text-sm text-muted-foreground'>
          Escríbela dos veces para confirmarla y vuelve a entrar al panel.
        </p>
      </div>
      <ResetPasswordForm />
    </AuthLayout>
  )
}
