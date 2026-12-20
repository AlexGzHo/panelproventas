import { useState } from 'react'
import { CheckCircle2, Copy, Loader2, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { normalizarTelefono } from '@/lib/whatsapp'
import { Button } from '@/components/ui/button'
import { SheetFooter } from '@/components/ui/sheet'
import { verCredenciales, type Cuenta } from '@/features/cuentas/api'
import { textoParaCopiar } from '@/features/cuentas/campos'

type Props = {
  cuenta: Cuenta
  perfilId: number | null
  cliente: string
  telefono: string | null
  onListo: () => void
  titulo?: string
}

/**
 * Paso final de una venta con cuenta: copiar los datos de acceso del cliente
 * (solo los que usa la plataforma y solo su perfil) y abrir su chat para
 * pegarlos. La contraseña y el PIN se leen cifrados y la lectura queda
 * registrada.
 */
export function VentaGuardada({
  cuenta,
  perfilId,
  cliente,
  telefono,
  onListo,
  titulo = 'Venta registrada',
}: Props) {
  const [copiando, setCopiando] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const perfil = cuenta.perfiles.find((p) => p.id === perfilId) ?? null
  const numero = normalizarTelefono(telefono)

  async function copiar() {
    setCopiando(true)
    try {
      const necesitaSecretos =
        cuenta.tieneContrasena || Boolean(perfil?.tienePin)
      const secretos = necesitaSecretos
        ? await verCredenciales(cuenta.id, perfil?.id)
        : { contrasena: null, pin: null }
      const texto = textoParaCopiar(cuenta.plataforma.campos, {
        correo: cuenta.correo,
        usuario: cuenta.usuario,
        enlace: cuenta.enlace,
        contrasena: secretos.contrasena,
        perfil: perfil?.nombre ?? null,
        pin: perfil ? secretos.pin : null,
      })
      await navigator.clipboard.writeText(
        `${cuenta.plataforma.nombre}\n${texto}`
      )
      setCopiado(true)
      toast.success('Datos copiados. Pégalos en el chat del cliente.')
    } catch (error) {
      toast.error(extractErrorMessage(error))
    } finally {
      setCopiando(false)
    }
  }

  return (
    <div className='flex min-h-0 flex-1 flex-col'>
      <div className='flex-1 space-y-6 overflow-y-auto p-6'>
        <div className='flex items-start gap-3 rounded-xl bg-estado-vigente-bg p-4 text-estado-vigente-text'>
          <CheckCircle2 className='mt-0.5 size-5 shrink-0' />
          <div>
            <p className='text-sm font-medium'>{titulo}</p>
            <p className='text-sm opacity-90'>
              Ahora entrégale a {cliente} sus datos de{' '}
              {cuenta.plataforma.nombre}
              {perfil ? `, perfil ${perfil.nombre}` : ''}.
            </p>
          </div>
        </div>

        <ol className='space-y-3'>
          <li className='flex items-center gap-3'>
            <span className='font-heading flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold'>
              1
            </span>
            <Button
              className='flex-1 gap-2'
              onClick={() => void copiar()}
              disabled={copiando}
            >
              {copiando ? (
                <Loader2 className='size-4 animate-spin' />
              ) : copiado ? (
                <CheckCircle2 className='size-4' />
              ) : (
                <Copy className='size-4' />
              )}
              {copiado ? 'Copiado' : 'Copiar datos para el cliente'}
            </Button>
          </li>
          <li className='flex items-center gap-3'>
            <span className='font-heading flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold'>
              2
            </span>
            {numero ? (
              <Button variant='outline' className='flex-1 gap-2' asChild>
                <a
                  href={`https://wa.me/${numero}`}
                  target='_blank'
                  rel='noreferrer'
                >
                  <MessageCircle className='size-4' />
                  Abrir WhatsApp de {cliente.split(/\s+/)[0]}
                </a>
              </Button>
            ) : (
              <p className='flex-1 text-sm text-muted-foreground'>
                Este cliente no tiene teléfono: envíale los datos por donde
                prefieras.
              </p>
            )}
          </li>
        </ol>
        <p className='text-xs text-muted-foreground'>
          Solo se copian los datos que usa {cuenta.plataforma.nombre}. Si la
          cuenta no tiene PIN o contraseña, no aparecen.
        </p>
      </div>
      <SheetFooter className='border-t p-6'>
        <Button variant='outline' className='w-full' onClick={onListo}>
          Listo
        </Button>
      </SheetFooter>
    </div>
  )
}
