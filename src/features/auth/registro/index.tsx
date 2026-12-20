import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Loader2, MailCheck } from 'lucide-react'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/password-input'
import { AuthLayout } from '../auth-layout'

/** Registro de un vendedor nuevo: crea su cuenta y su negocio con prueba gratis. */
export function Registro() {
  const navigate = useNavigate()
  const [datos, setDatos] = useState({
    nombre: '',
    negocio: '',
    correo: '',
    clave: '',
  })
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [revisaCorreo, setRevisaCorreo] = useState(false)

  const cambiar =
    (campo: keyof typeof datos) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setDatos({ ...datos, [campo]: e.target.value })

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (datos.clave.length < 8)
      return setError('La contraseña debe tener al menos 8 caracteres.')
    setEnviando(true)
    try {
      const { data, error: fallo } = await supabase.auth.signUp({
        email: datos.correo.trim(),
        password: datos.clave,
        options: {
          data: { nombre: datos.nombre.trim(), negocio: datos.negocio.trim() },
          emailRedirectTo: `${window.location.origin}/`,
        },
      })
      if (fallo) throw fallo
      if (data.session) {
        await navigate({ to: '/', replace: true })
      } else {
        setRevisaCorreo(true)
      }
    } catch (err) {
      const mensaje = extractErrorMessage(err)
      setError(
        /registered|already/i.test(mensaje)
          ? 'Ese correo ya tiene una cuenta. Inicia sesión o recupera tu contraseña.'
          : /signups? not allowed|disabled/i.test(mensaje)
            ? 'Los registros están cerrados por ahora.'
            : mensaje
      )
    } finally {
      setEnviando(false)
    }
  }

  if (revisaCorreo) {
    return (
      <AuthLayout>
        <div className='space-y-3'>
          <MailCheck className='size-8 text-primary' />
          <h1 className='font-heading text-2xl font-bold tracking-[-0.02em]'>
            Revisa tu correo
          </h1>
          <p className='text-sm text-muted-foreground'>
            Te enviamos un enlace a{' '}
            <span className='font-medium text-foreground'>{datos.correo}</span>.
            Ábrelo para activar tu cuenta y empezar tu prueba gratis.
          </p>
        </div>
        <Button asChild variant='outline'>
          <Link to='/login'>Ir a iniciar sesión</Link>
        </Button>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <div className='space-y-2'>
        <h1 className='font-heading text-2xl font-bold tracking-[-0.02em]'>
          Crea tu panel
        </h1>
        <p className='text-sm text-muted-foreground'>
          Ordena tus ventas de suscripciones. Pruébalo gratis 7 días o 10
          ventas, sin tarjeta.
        </p>
      </div>
      <form onSubmit={enviar} className='flex flex-col gap-4'>
        <div className='space-y-1.5'>
          <Label htmlFor='reg-nombre'>Tu nombre</Label>
          <Input
            id='reg-nombre'
            value={datos.nombre}
            onChange={cambiar('nombre')}
            required
            maxLength={60}
            autoComplete='name'
          />
        </div>
        <div className='space-y-1.5'>
          <Label htmlFor='reg-negocio'>Nombre de tu negocio</Label>
          <Input
            id='reg-negocio'
            value={datos.negocio}
            onChange={cambiar('negocio')}
            required
            maxLength={80}
            placeholder='Streaming Vero'
          />
        </div>
        <div className='space-y-1.5'>
          <Label htmlFor='reg-correo'>Correo</Label>
          <Input
            id='reg-correo'
            type='email'
            value={datos.correo}
            onChange={cambiar('correo')}
            required
            autoComplete='email'
          />
        </div>
        <div className='space-y-1.5'>
          <Label htmlFor='reg-clave'>Contraseña</Label>
          <PasswordInput
            id='reg-clave'
            value={datos.clave}
            onChange={cambiar('clave')}
            required
            autoComplete='new-password'
          />
          <p className='text-xs text-muted-foreground'>Mínimo 8 caracteres.</p>
        </div>
        {error && <p className='text-sm text-destructive'>{error}</p>}
        <Button type='submit' disabled={enviando} className='gap-2'>
          {enviando && <Loader2 className='size-4 animate-spin' />}
          Crear mi cuenta
        </Button>
      </form>
      <p className='text-center text-sm text-muted-foreground'>
        ¿Ya tienes cuenta?{' '}
        <Link
          to='/login'
          className='font-medium text-foreground underline-offset-4 hover:underline'
        >
          Inicia sesión
        </Link>
      </p>
    </AuthLayout>
  )
}
