import { useState } from 'react'
import {
  Siren,
  ChevronDown,
  ArrowLeftRight,
  Copy,
  MessageCircle,
  Users,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { diasHasta, fechaCorta } from '@/lib/fechas'
import { formatoMoneda } from '@/lib/formato'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { cn } from '@/lib/utils'
import { normalizarTelefono } from '@/lib/whatsapp'
import { Button } from '@/components/ui/button'
import { PlataformaLogo } from '@/components/plataforma-logo'
import { NuevaIncidenciaDialog } from '@/features/incidencias/components/nueva-incidencia-dialog'
import { type Cuenta, type UsoCuenta, verCredenciales } from '../api'
import {
  CAMPO_SECRETO,
  ETIQUETA_CAMPO,
  textoParaCopiar,
  type CampoAcceso,
  type ValoresAcceso,
} from '../campos'

type Secretos = {
  contrasena?: string | null
  pines: Record<number, string | null>
}

async function copiar(texto: string) {
  await navigator.clipboard.writeText(texto)
  toast.success('Copiado')
}

function Vencimiento({ fecha }: { fecha: string | null }) {
  if (!fecha) {
    return (
      <span className='text-xs text-muted-foreground'>
        Sin fecha con el proveedor
      </span>
    )
  }
  const dias = diasHasta(fecha)
  const estado = dias < 0 ? 'vencida' : dias <= 3 ? 'por-vencer' : 'vigente'
  const texto =
    dias < 0
      ? `Venció hace ${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'día' : 'días'}`
      : dias === 0
        ? 'Vence hoy'
        : `Vence en ${dias} ${dias === 1 ? 'día' : 'días'}`

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
        estado === 'vencida' && 'bg-estado-vencida-bg text-estado-vencida-text',
        estado === 'por-vencer' &&
          'bg-estado-por-vencer-bg text-estado-por-vencer-text',
        estado === 'vigente' && 'bg-estado-vigente-bg text-estado-vigente-text'
      )}
    >
      {texto}
      <span className='font-normal opacity-80'>· {fechaCorta(fecha)}</span>
    </span>
  )
}

type FilaProps = {
  campo: CampoAcceso
  valor: string | null | undefined
  /** El dato existe pero aún no se ha leído (secreto oculto). */
  oculto?: boolean
  cargando?: boolean
  onVer?: () => void
  onCopiar: () => void
}

function FilaDato({
  campo,
  valor,
  oculto,
  cargando,
  onVer,
  onCopiar,
}: FilaProps) {
  const vacio = !oculto && !valor
  return (
    <div className='flex min-h-11 items-center gap-3 border-t py-1.5 first:border-t-0'>
      <dt className='w-28 shrink-0 text-xs text-muted-foreground'>
        {ETIQUETA_CAMPO[campo]}
      </dt>
      <dd
        className={cn(
          'min-w-0 flex-1 truncate text-sm',
          vacio
            ? 'text-muted-foreground italic'
            : 'font-medium text-foreground',
          CAMPO_SECRETO[campo] && !vacio && 'font-mono tracking-wide'
        )}
      >
        {vacio ? 'No tiene' : oculto ? '••••••••' : valor}
      </dd>
      {!vacio && (
        <div className='flex shrink-0 items-center'>
          {onVer && (
            <Button
              variant='ghost'
              size='icon'
              className='size-9'
              onClick={onVer}
              disabled={cargando}
              aria-label={
                oculto
                  ? `Ver ${ETIQUETA_CAMPO[campo].toLowerCase()}`
                  : `Ocultar ${ETIQUETA_CAMPO[campo].toLowerCase()}`
              }
            >
              {cargando ? (
                <Loader2 className='size-4 animate-spin' />
              ) : oculto ? (
                <Eye className='size-4' />
              ) : (
                <EyeOff className='size-4' />
              )}
            </Button>
          )}
          <Button
            variant='ghost'
            size='icon'
            className='size-9'
            onClick={onCopiar}
            disabled={cargando}
            aria-label={`Copiar ${ETIQUETA_CAMPO[campo].toLowerCase()}`}
          >
            <Copy className='size-4' />
          </Button>
        </div>
      )}
    </div>
  )
}

export function FichaCuenta({
  cuenta,
  usos,
  onEditar,
  onCambiar,
}: {
  cuenta: Cuenta
  /** Clientes que hoy usan esta cuenta. */
  usos: UsoCuenta[]
  /** Sin esto, la ficha es de solo lectura (vendedor). */
  onEditar?: () => void
  onCambiar: (uso: UsoCuenta) => void
}) {
  const [verUsos, setVerUsos] = useState(false)
  const [reportando, setReportando] = useState(false)
  const campos = cuenta.plataforma.campos
  const camposCuenta = campos.filter((c) => c !== 'perfil' && c !== 'pin')
  const usaPerfiles = campos.includes('perfil')
  const usaPin = campos.includes('pin')

  const [secretos, setSecretos] = useState<Secretos>({ pines: {} })
  const [visibles, setVisibles] = useState<Record<string, boolean>>({})
  const [cargando, setCargando] = useState<string | null>(null)
  const [verPerfiles, setVerPerfiles] = useState(false)

  /** Lee los secretos de la cuenta (y del perfil, si se indica) una sola vez. */
  async function obtener(perfilId?: number): Promise<Secretos> {
    const yaTieneCuenta = 'contrasena' in secretos
    const yaTienePerfil = perfilId === undefined || perfilId in secretos.pines
    if (yaTieneCuenta && yaTienePerfil) return secretos

    const leido = await verCredenciales(cuenta.id, perfilId)
    const nuevo: Secretos = {
      contrasena: leido.contrasena,
      pines:
        perfilId === undefined
          ? secretos.pines
          : { ...secretos.pines, [perfilId]: leido.pin },
    }
    setSecretos(nuevo)
    return nuevo
  }

  async function conSecretos<T>(clave: string, accion: () => Promise<T>) {
    setCargando(clave)
    try {
      return await accion()
    } catch (error) {
      toast.error(extractErrorMessage(error))
    } finally {
      setCargando(null)
    }
  }

  function valoresBase(s: Secretos): ValoresAcceso {
    return {
      correo: cuenta.correo,
      usuario: cuenta.usuario,
      enlace: cuenta.enlace,
      contrasena: s.contrasena ?? null,
    }
  }

  function alternar(clave: string, perfilId?: number) {
    if (visibles[clave]) {
      setVisibles((v) => ({ ...v, [clave]: false }))
      return
    }
    void conSecretos(clave, async () => {
      await obtener(perfilId)
      setVisibles((v) => ({ ...v, [clave]: true }))
    })
  }

  function copiarCampo(campo: CampoAcceso, clave: string, perfilId?: number) {
    void conSecretos(clave, async () => {
      const s = CAMPO_SECRETO[campo] ? await obtener(perfilId) : secretos
      const valor =
        campo === 'pin' && perfilId !== undefined
          ? s.pines[perfilId]
          : valoresBase(s)[campo]
      if (valor) await copiar(valor)
    })
  }

  function copiarTodo(
    perfil?: { id: number; nombre: string },
    claveCarga?: string
  ) {
    const clave = claveCarga ?? (perfil ? `todo-${perfil.id}` : 'todo')
    void conSecretos(clave, async () => {
      const necesitaSecretos =
        cuenta.tieneContrasena ||
        (perfil !== undefined &&
          cuenta.perfiles.some((p) => p.id === perfil.id && p.tienePin))
      const s = necesitaSecretos ? await obtener(perfil?.id) : secretos
      const texto = textoParaCopiar(campos, {
        ...valoresBase(s),
        perfil: perfil?.nombre ?? null,
        pin: perfil ? (s.pines[perfil.id] ?? null) : null,
      })
      await copiar(texto)
    })
  }

  return (
    <article
      className={cn(
        'flex h-full min-w-0 flex-col rounded-xl border bg-card',
        !cuenta.activo && 'opacity-70'
      )}
    >
      <header className='flex flex-wrap items-start justify-between gap-3 p-5 pb-4'>
        <div className='flex min-w-0 items-center gap-3'>
          <PlataformaLogo
            nombre={cuenta.plataforma.nombre}
            color={cuenta.plataforma.color}
            logoUrl={cuenta.plataforma.logoUrl}
            tamano='md'
          />
          <div className='min-w-0'>
            <h3 className='font-heading truncate text-base font-semibold tracking-tight'>
              {cuenta.plataforma.nombre}
            </h3>
            {cuenta.costo !== null && (
              <p className='truncate text-xs text-muted-foreground'>
                {cuenta.proveedor ? cuenta.proveedor.nombre : 'Cuenta propia'} ·
                costo {formatoMoneda(cuenta.costo)}
              </p>
            )}
          </div>
        </div>
        <div className='flex items-center gap-1'>
          {cuenta.activo ? (
            <Vencimiento fecha={cuenta.fechaVencimiento} />
          ) : (
            <span className='rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground'>
              Inactiva
            </span>
          )}
          <Button
            variant='ghost'
            size='icon'
            className='size-9'
            onClick={() => setReportando(true)}
            aria-label={`Reportar un problema con la cuenta de ${cuenta.plataforma.nombre}`}
            title='Reportar un problema'
          >
            <Siren className='size-4' />
          </Button>
          {onEditar && (
            <Button
              variant='ghost'
              size='icon'
              className='size-9'
              onClick={onEditar}
              aria-label={`Editar la cuenta de ${cuenta.plataforma.nombre}`}
            >
              <Pencil className='size-4' />
            </Button>
          )}
          {reportando && (
            <NuevaIncidenciaDialog
              abierto
              cuentaId={cuenta.id}
              onOpenChange={(abierto) => !abierto && setReportando(false)}
            />
          )}
        </div>
      </header>

      <dl className='px-5'>
        {camposCuenta.map((campo) => {
          const secreto = CAMPO_SECRETO[campo]
          const existe = secreto ? cuenta.tieneContrasena : true
          const valor = secreto
            ? existe
              ? (secretos.contrasena ?? null)
              : null
            : valoresBase(secretos)[campo]
          return (
            <FilaDato
              key={campo}
              campo={campo}
              valor={valor}
              oculto={secreto && existe && !visibles[campo]}
              cargando={cargando === campo || cargando === `copiar-${campo}`}
              onVer={secreto ? () => alternar(campo) : undefined}
              onCopiar={() => copiarCampo(campo, `copiar-${campo}`)}
            />
          )
        })}
      </dl>

      {cuenta.notas && (
        <p
          className='mx-5 mt-2 truncate text-xs text-muted-foreground'
          title={cuenta.notas}
        >
          {cuenta.notas}
        </p>
      )}

      <div className='mt-auto'>
        <section className='border-t px-5 py-3'>
          <button
            type='button'
            onClick={() => setVerUsos((v) => !v)}
            aria-expanded={verUsos}
            disabled={usos.length === 0}
            className='flex min-h-11 w-full items-center justify-between gap-3 rounded-md text-sm font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:text-muted-foreground'
          >
            <span className='flex items-center gap-2'>
              <Users className='size-4 text-muted-foreground' />
              {usos.length === 0
                ? 'Nadie la usa ahora'
                : `Quién la usa (${usos.length})`}
            </span>
            {usos.length > 0 && (
              <ChevronDown
                className={cn(
                  'size-4 text-muted-foreground transition-transform',
                  verUsos && 'rotate-180'
                )}
              />
            )}
          </button>
          {verUsos && usos.length > 0 && (
            <ul className='mt-2 space-y-2'>
              {usos.map((u) => {
                const perfil = cuenta.perfiles.find((p) => p.id === u.perfilId)
                const numero = normalizarTelefono(u.telefono)
                const clave = `todo-${perfil?.id ?? 'cuenta'}-${u.clienteId}`
                return (
                  <li
                    key={`${u.clienteId}-${u.perfilId}`}
                    className='rounded-lg border px-3 py-2'
                  >
                    <p className='truncate text-sm font-medium first-letter:uppercase'>
                      {u.cliente}
                    </p>
                    <p className='truncate text-xs text-muted-foreground'>
                      {perfil ? `Perfil ${perfil.nombre} · ` : ''}hasta{' '}
                      {fechaCorta(u.fechaFin)}
                    </p>
                    {u.suscripcionId !== null && (
                      <div className='mt-2 flex flex-wrap gap-1.5'>
                        <Button
                          variant='outline'
                          size='sm'
                          className='h-8 gap-1.5'
                          disabled={cargando === clave}
                          onClick={() => copiarTodo(perfil, clave)}
                        >
                          {cargando === clave ? (
                            <Loader2 className='size-3.5 animate-spin' />
                          ) : (
                            <Copy className='size-3.5' />
                          )}
                          Copiar datos
                        </Button>
                        {numero && (
                          <Button
                            variant='outline'
                            size='sm'
                            className='h-8 gap-1.5'
                            asChild
                          >
                            <a
                              href={`https://wa.me/${numero}`}
                              target='_blank'
                              rel='noreferrer'
                            >
                              <MessageCircle className='size-3.5' />
                              WhatsApp
                            </a>
                          </Button>
                        )}
                        <Button
                          variant='ghost'
                          size='sm'
                          className='h-8 gap-1.5'
                          onClick={() => onCambiar(u)}
                        >
                          <ArrowLeftRight className='size-3.5' />
                          Cambiar cuenta
                        </Button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
        {usaPerfiles ? (
          <section className='border-t bg-muted/30 px-5 py-3'>
            <button
              type='button'
              onClick={() => setVerPerfiles((v) => !v)}
              aria-expanded={verPerfiles}
              className='flex min-h-11 w-full items-center justify-between gap-3 rounded-md text-sm font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
            >
              <span>
                {cuenta.perfiles.length === 0
                  ? 'Sin perfiles'
                  : `Ver perfiles (${cuenta.perfiles.length})`}
              </span>
              <ChevronDown
                className={cn(
                  'size-4 text-muted-foreground transition-transform',
                  verPerfiles && 'rotate-180'
                )}
              />
            </button>
            {verPerfiles && cuenta.perfiles.length > 0 && (
              <ul className='mt-2 space-y-2'>
                {cuenta.perfiles.map((perfil) => {
                  const clavePin = `pin-${perfil.id}`
                  const pin = secretos.pines[perfil.id]
                  return (
                    <li
                      key={perfil.id}
                      className='rounded-lg border bg-card px-3 py-1'
                    >
                      <div className='flex min-h-11 items-center gap-3'>
                        <UserRound className='size-4 shrink-0 text-muted-foreground' />
                        <span className='min-w-0 flex-1 truncate text-sm font-medium'>
                          {perfil.nombre}
                        </span>
                        <Button
                          variant='outline'
                          size='sm'
                          className='h-9 gap-1.5'
                          disabled={cargando === `todo-${perfil.id}`}
                          onClick={() => copiarTodo(perfil)}
                        >
                          {cargando === `todo-${perfil.id}` ? (
                            <Loader2 className='size-3.5 animate-spin' />
                          ) : (
                            <Copy className='size-3.5' />
                          )}
                          Copiar datos
                        </Button>
                      </div>
                      {usaPin && (
                        <dl>
                          <FilaDato
                            campo='pin'
                            valor={perfil.tienePin ? (pin ?? null) : null}
                            oculto={perfil.tienePin && !visibles[clavePin]}
                            cargando={
                              cargando === clavePin ||
                              cargando === `copiar-${clavePin}`
                            }
                            onVer={() => alternar(clavePin, perfil.id)}
                            onCopiar={() =>
                              copiarCampo(
                                'pin',
                                `copiar-${clavePin}`,
                                perfil.id
                              )
                            }
                          />
                        </dl>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        ) : (
          <footer className='border-t px-5 py-3'>
            <Button
              variant='outline'
              className='w-full gap-2 sm:w-auto'
              disabled={cargando === 'todo'}
              onClick={() => copiarTodo()}
            >
              {cargando === 'todo' ? (
                <Loader2 className='size-4 animate-spin' />
              ) : (
                <Copy className='size-4' />
              )}
              Copiar todo
            </Button>
          </footer>
        )}
      </div>
    </article>
  )
}
