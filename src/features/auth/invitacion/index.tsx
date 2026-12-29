import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getRouteApi, Link } from '@tanstack/react-router'
import { Loader2, MailCheck } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/password-input'
import { ROLES } from '@/features/suscripcion/api'
import { AuthLayout } from '../auth-layout'

const ruta = getRouteApi('/(auth)/invitacion')

/** Enlace de invitación: crea la cuenta dentro del equipo o une una que ya existe. */
export function Invitacion() {
  const { t: token } = ruta.useSearch()
  const { user, signOut } = useAuthStore()
  const [nombre, setNombre] = useState('')
  const [clave, setClave] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [yaTieneCuenta, setYaTieneCuenta] = useState(false)
  const [revisaCorreo, setRevisaCorreo] = useState(false)

  const invitacion = useQuery({
    queryKey: ['invitacion', token],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('ver_invitacion', {
        p_token: token,
      })
      if (error) throw error
      return data?.[0] ?? null
    },
    retry: 1,
    refetchOnWindowFocus: false,
  })
  const inv = invitacion.data

  async function intentar(accion: () => Promise<void>) {
    setError(null)
    setEnviando(true)
    try {
      await accion()
    } catch (err) {
      const mensaje = extractErrorMessage(err)
      setError(
        // Supabase tapa el motivo si la base rechaza el registro
        /database error/i.test(mensaje)
          ? 'La invitación ya se usó, venció o el equipo está completo. Pide otra.'
          : /signups? not allowed|disabled/i.test(mensaje)
            ? 'Los registros están cerrados por ahora.'
            : mensaje
      )
    } finally {
      setEnviando(false)
    }
  }

  const registrar = () =>
    intentar(async () => {
      if (clave.length < 8)
        throw new Error('La contraseña debe tener al menos 8 caracteres.')
      const { data, error } = await supabase.auth.signUp({
        email: inv!.correo,
        password: clave,
        options: {
          data: { nombre: nombre.trim(), invitacion: token },
          emailRedirectTo: `${window.location.origin}/`,
        },
      })
      if (
        (error && /registered|already/i.test(error.message)) ||
        data.user?.identities?.length === 0
      )
        return setYaTieneCuenta(true)
      if (error) throw error
      if (data.session) window.location.assign('/')
      else setRevisaCorreo(true)
    })

  const unirse = () =>
    intentar(async () => {
      const { error } = await supabase.rpc('aceptar_invitacion', {
        p_token: token,
      })
      if (error) throw error
      // Recarga completa: el perfil y los datos guardados eran de otro negocio
      window.location.assign('/')
    })

  if (invitacion.isLoading) {
    return (
      <AuthLayout>
        <Loader2 className='mx-auto size-6 animate-spin text-muted-foreground' />
      </AuthLayout>
    )
  }
  if (invitacion.isError) {
    return (
      <Aviso
        titulo='No se pudo abrir la invitación'
        accion={
          <Button onClick={() => void invitacion.refetch()}>Reintentar</Button>
        }
      >
        Revisa tu conexión e inténtalo otra vez.
      </Aviso>
    )
  }
  if (!inv) {
    return (
      <Aviso
        titulo='Este enlace ya no sirve'
        accion={
          <Button asChild variant='outline'>
            <Link to='/login'>Ir a iniciar sesión</Link>
          </Button>
        }
      >
        La invitación venció, se canceló o ya se usó. Pídele otra al dueño del
        negocio. Si ya la aceptaste, solo inicia sesión.
      </Aviso>
    )
  }
  if (revisaCorreo) {
    return (
      <Aviso
        titulo='Revisa tu correo'
        icono={<MailCheck className='size-8 text-primary' />}
      >
        Te enviamos un enlace a {inv.correo}. Ábrelo para activar tu cuenta y
        entrar a «{inv.negocio}».
      </Aviso>
    )
  }

  const titulo = `Únete a ${inv.negocio}`
  const rol = (ROLES[inv.rol] ?? inv.rol).toLowerCase()

  if (user && user.email?.toLowerCase() !== inv.correo) {
    return (
      <Aviso
        titulo={titulo}
        accion={
          <Button onClick={() => void signOut()}>
            Cerrar sesión y continuar
          </Button>
        }
      >
        La invitación es para {inv.correo}, pero entraste como {user.email}.
      </Aviso>
    )
  }
  if (user) {
    return (
      <Aviso
        titulo={titulo}
        error={error}
        accion={
          <Button disabled={enviando} onClick={() => void unirse()}>
            {enviando && <Loader2 className='size-4 animate-spin' />}
            Unirme como {rol}
          </Button>
        }
      >
        Entrarás como {rol} con {inv.correo}. Tu panel propio, que debe estar
        vacío, se cierra: una persona está en un solo negocio.
      </Aviso>
    )
  }
  if (yaTieneCuenta) {
    return (
      <Aviso
        titulo='Ya tienes una cuenta'
        accion={
          <Button asChild>
            <Link to='/login' search={{ redirect: `/invitacion?t=${token}` }}>
              Iniciar sesión
            </Link>
          </Button>
        }
      >
        Inicia sesión con {inv.correo} y volverás aquí para unirte a «
        {inv.negocio}».
      </Aviso>
    )
  }

  return (
    <AuthLayout>
      <div className='space-y-2'>
        <h1 className='font-heading text-2xl font-bold tracking-[-0.02em]'>
          {titulo}
        </h1>
        <p className='text-sm text-muted-foreground'>
          Entrarás como {rol}. Crea tu acceso con {inv.correo}.
        </p>
      </div>
      <form
        className='flex flex-col gap-4'
        onSubmit={(e) => {
          e.preventDefault()
          void registrar()
        }}
      >
        <div className='space-y-1.5'>
          <Label htmlFor='inv-nombre'>Tu nombre</Label>
          <Input
            id='inv-nombre'
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
            maxLength={60}
            autoComplete='name'
          />
        </div>
        <div className='space-y-1.5'>
          <Label htmlFor='inv-clave'>Contraseña</Label>
          <PasswordInput
            id='inv-clave'
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            required
            autoComplete='new-password'
          />
          <p className='text-xs text-muted-foreground'>Mínimo 8 caracteres.</p>
        </div>
        {error && (
          <p role='alert' className='text-sm text-destructive'>
            {error}
          </p>
        )}
        <Button type='submit' disabled={enviando} className='gap-2'>
          {enviando && <Loader2 className='size-4 animate-spin' />}
          Crear mi acceso
        </Button>
        <Button
          type='button'
          variant='ghost'
          onClick={() => setYaTieneCuenta(true)}
        >
          Ya tengo cuenta con este correo
        </Button>
      </form>
    </AuthLayout>
  )
}

function Aviso({
  titulo,
  icono,
  children,
  accion,
  error,
}: {
  titulo: string
  icono?: ReactNode
  children: ReactNode
  accion?: ReactNode
  error?: string | null
}) {
  return (
    <AuthLayout>
      <div className='space-y-3'>
        {icono}
        <h1 className='font-heading text-2xl font-bold tracking-[-0.02em]'>
          {titulo}
        </h1>
        <p className='text-sm text-muted-foreground'>{children}</p>
      </div>
      {error && (
        <p role='alert' className='text-sm text-destructive'>
          {error}
        </p>
      )}
      {accion}
    </AuthLayout>
  )
}
