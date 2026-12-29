import { useState } from 'react'
import {
  AlertCircle,
  Copy,
  MailPlus,
  MessageCircle,
  MoreHorizontal,
  UserPlus,
} from 'lucide-react'
import { toast } from 'sonner'
import { fechaCorta } from '@/lib/fechas'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { DialogoAccion } from '@/components/dialogo-accion'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { Panel } from '@/components/panel'
import {
  ROLES,
  usePuedeEscribir,
  useSuscripcion,
} from '@/features/suscripcion/api'
import {
  useCambiarPersona,
  useCancelarInvitacion,
  useEquipo,
  useInvitar,
  type Persona,
  type RolInvitado,
} from './api'

const QUE_VE: Record<RolInvitado, string> = {
  socio:
    'Ve y cambia todo el negocio: ventas de todos, costos y ganancia. No invita ni quita personas, ni paga la suscripción.',
  vendedor:
    'Solo ve sus propias ventas y sus clientes. No ve costos, ganancia ni proveedores, y no cambia el catálogo ni las cuentas.',
}

export function Equipo() {
  const { data: s } = useSuscripcion()
  const equipo = useEquipo()
  const puedeEscribir = usePuedeEscribir()
  const cambiar = useCambiarPersona()
  const cancelar = useCancelarInvitacion()
  const [invitando, setInvitando] = useState(false)
  const [quitar, setQuitar] = useState<Persona | null>(null)

  if (s && !s.es_dueno) {
    return (
      <PageHeader
        title='Equipo'
        description='Solo el dueño del negocio invita y quita personas.'
      />
    )
  }

  const activas = equipo.data?.personas.filter((p) => p.activo) ?? []
  const quitadas = equipo.data?.personas.filter((p) => !p.activo) ?? []
  const invitaciones = equipo.data?.invitaciones ?? []
  const max = equipo.data?.max ?? 0
  const usados = activas.length + invitaciones.length
  const lleno = usados >= max

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Equipo'
        description='Quiénes usan tu panel y qué puede ver cada uno.'
        actions={
          <Button
            className='gap-2'
            onClick={() => setInvitando(true)}
            disabled={!puedeEscribir || !equipo.data || lleno}
          >
            <UserPlus className='size-4' />
            Invitar
          </Button>
        }
      />

      <Panel
        title='Personas'
        description={
          equipo.data
            ? `${usados} de ${max} lugares${lleno ? ' · Para sumar a alguien, quita a una persona o pide más lugares a la plataforma' : ''}`
            : undefined
        }
        className='min-h-0'
      >
        {equipo.isLoading ? (
          <div className='space-y-3 p-6'>
            <Skeleton className='h-11 w-full' />
            <Skeleton className='h-11 w-full' />
          </div>
        ) : equipo.isError ? (
          <EmptyState
            icon={AlertCircle}
            title='No se pudo cargar tu equipo'
            description='Revisa tu conexión e inténtalo otra vez.'
            actions={
              <Button variant='outline' onClick={() => void equipo.refetch()}>
                Reintentar
              </Button>
            }
          />
        ) : (
          <ul className='divide-y'>
            {activas.map((p) => (
              <li
                key={p.id}
                className='flex min-h-16 items-center gap-3 px-4 py-2.5 sm:px-6'
              >
                <Quien titulo={p.nombre} detalle={p.correo} />
                <span className='text-sm text-muted-foreground'>
                  {ROLES[p.rol]}
                </span>
                {p.rol !== 'dueno' && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant='ghost'
                        size='icon'
                        className='size-11'
                        aria-label={`Opciones de ${p.nombre}`}
                      >
                        <MoreHorizontal className='size-4' />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align='end'>
                      <DropdownMenuItem
                        disabled={!puedeEscribir}
                        onSelect={() => {
                          const rol = p.rol === 'socio' ? 'vendedor' : 'socio'
                          cambiar.mutate(
                            { id: p.id, rol },
                            {
                              onSuccess: () =>
                                toast.success(
                                  `${p.nombre} ahora es ${ROLES[rol].toLowerCase()}`,
                                  { description: QUE_VE[rol] }
                                ),
                            }
                          )
                        }}
                      >
                        {p.rol === 'socio'
                          ? 'Cambiar a vendedor'
                          : 'Cambiar a socio'}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant='destructive'
                        disabled={!puedeEscribir}
                        onSelect={() => setQuitar(p)}
                      >
                        Quitar del equipo
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </li>
            ))}
            {invitaciones.map((i) => (
              <li
                key={i.id}
                className='flex min-h-16 items-center gap-3 px-4 py-2.5 sm:px-6'
              >
                <Quien
                  titulo={i.correo}
                  detalle={`Invitación de ${ROLES[i.rol].toLowerCase()} sin aceptar · vence el ${fechaCorta(i.vence_en.slice(0, 10))}`}
                />
                <Button
                  variant='ghost'
                  className='h-11'
                  disabled={cancelar.isPending || !puedeEscribir}
                  onClick={() =>
                    cancelar.mutate(i.id, {
                      onSuccess: () =>
                        toast.success(
                          'Invitación cancelada: el enlace ya no sirve'
                        ),
                    })
                  }
                >
                  Cancelar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {quitadas.length > 0 && (
        <Panel
          title='Ya no están'
          description='No pueden entrar. Sus ventas siguen en tu historial.'
          className='min-h-0'
        >
          <ul className='divide-y'>
            {quitadas.map((p) => (
              <li
                key={p.id}
                className='flex min-h-16 items-center gap-3 px-4 py-2.5 sm:px-6'
              >
                <Quien titulo={p.nombre} detalle={p.correo} />
                <Button
                  variant='outline'
                  className='h-11'
                  disabled={lleno || cambiar.isPending || !puedeEscribir}
                  onClick={() =>
                    cambiar.mutate(
                      { id: p.id, activo: true },
                      {
                        onSuccess: () =>
                          toast.success(`${p.nombre} puede entrar otra vez`),
                      }
                    )
                  }
                >
                  Volver a dar acceso
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {invitando && <InvitarDialog onCerrar={() => setInvitando(false)} />}
      {quitar && (
        <DialogoAccion
          abierto
          onOpenChange={(a) => !a && setQuitar(null)}
          titulo={`¿Quitar a ${quitar.nombre}?`}
          descripcion='Pierde el acceso de inmediato y se libera su lugar. Sus ventas se quedan en tu negocio. Si conoce contraseñas de tus cuentas, cámbialas.'
          confirmar='Quitar del equipo'
          peligro
          pendiente={cambiar.isPending}
          onConfirmar={() =>
            cambiar.mutate(
              { id: quitar.id, activo: false },
              {
                onSuccess: () => {
                  toast.success(`${quitar.nombre} ya no tiene acceso`)
                  setQuitar(null)
                },
              }
            )
          }
        />
      )}
    </div>
  )
}

function Quien({ titulo, detalle }: { titulo: string; detalle: string }) {
  return (
    <div className='min-w-0 flex-1'>
      <p className='truncate text-sm font-medium'>{titulo}</p>
      <p className='text-xs break-words text-muted-foreground'>{detalle}</p>
    </div>
  )
}

function InvitarDialog({ onCerrar }: { onCerrar: () => void }) {
  const invitar = useInvitar()
  const [correo, setCorreo] = useState('')
  const [rol, setRol] = useState<RolInvitado>('vendedor')
  const enlace = invitar.data

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace!)
      toast.success('Enlace copiado')
    } catch {
      toast.error('No se pudo copiar. Selecciona el enlace y cópialo a mano.')
    }
  }

  if (enlace) {
    const mensaje = `Te invito a mi panel de ventas. Entra con ${correo.trim()} en este enlace (vence en 7 días y sirve una sola vez): ${enlace}`
    return (
      <DialogoAccion
        abierto
        onOpenChange={(a) => !a && onCerrar()}
        titulo='Invitación lista'
        descripcion={`Envíale este enlace a ${correo.trim()}. Sirve una sola vez, solo con ese correo, y vence en 7 días. Al cerrar no lo volverás a ver: si se pierde, invita otra vez.`}
        confirmar='Listo'
        sinCancelar
        onConfirmar={onCerrar}
      >
        <Input
          readOnly
          value={enlace}
          aria-label='Enlace de invitación'
          onFocus={(e) => e.target.select()}
        />
        <div className='grid gap-2 sm:grid-cols-2'>
          <Button
            type='button'
            variant='outline'
            className='h-11 gap-2'
            onClick={() => void copiar()}
          >
            <Copy className='size-4' />
            Copiar enlace
          </Button>
          <Button variant='outline' className='h-11 gap-2' asChild>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
              target='_blank'
              rel='noreferrer'
            >
              <MessageCircle className='size-4' />
              Enviar por WhatsApp
            </a>
          </Button>
        </div>
      </DialogoAccion>
    )
  }

  return (
    <DialogoAccion
      abierto
      onOpenChange={(a) => !a && onCerrar()}
      titulo='Invitar a tu equipo'
      descripcion='Creamos un enlace para que se lo envíes por WhatsApp.'
      confirmar='Crear enlace'
      pendiente={invitar.isPending}
      onConfirmar={() => invitar.mutate({ correo, rol })}
    >
      <div className='space-y-1.5'>
        <Label htmlFor='inv-correo'>Correo de la persona</Label>
        <Input
          id='inv-correo'
          type='email'
          required
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          placeholder='nombre@gmail.com'
        />
      </div>
      <div className='space-y-1.5'>
        <Label htmlFor='inv-rol'>Rol</Label>
        <Select value={rol} onValueChange={(v) => setRol(v as RolInvitado)}>
          <SelectTrigger id='inv-rol' className='w-full'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='vendedor'>Vendedor</SelectItem>
            <SelectItem value='socio'>Socio</SelectItem>
          </SelectContent>
        </Select>
        <p className='flex gap-2 text-xs text-muted-foreground'>
          <MailPlus className='mt-0.5 size-3.5 shrink-0' />
          {QUE_VE[rol]}
        </p>
      </div>
    </DialogoAccion>
  )
}
