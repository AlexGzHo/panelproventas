import { useRef, useState } from 'react'
import { BellRing, Check, Loader2, Send, Unplug } from 'lucide-react'
import { toast } from 'sonner'
import { hoyEnLima } from '@/lib/fechas'
import {
  CAMPOS_AVISO,
  PLANTILLA_FABRICA,
  renderizarAviso,
} from '@/lib/plantilla-aviso'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { PageHeader } from '@/components/page-header'
import { Panel } from '@/components/panel'
import { usePuedeEscribir, useSuscripcion } from '@/features/suscripcion/api'
import {
  codigoTelegramVendedor,
  enlaceBot,
  useAjustesAvisos,
  useAvisosRecientes,
  useDesconectarTelegram,
  useEnviarPrueba,
  useGuardarAjustesAvisos,
  usePlantillaAvisos,
  usePlataformaInfo,
} from './api'

const EMOJIS = [
  '👋',
  '⏳',
  '🎬',
  '📺',
  '🎵',
  '🤖',
  '✅',
  '🔔',
  '💳',
  '🙌',
  '🔥',
  '💜',
]
const DIAS = [7, 5, 3, 2, 1, 0]

export function MisAvisos() {
  const { data: ajustes, isLoading } = useAjustesAvisos()
  if (isLoading) {
    return (
      <Loader2 className='mx-auto mt-20 size-6 animate-spin text-muted-foreground' />
    )
  }
  if (!ajustes)
    return (
      <PageHeader
        title='Mis avisos'
        description='No encontré los ajustes de tu negocio.'
      />
    )
  return <Editor key={ajustes.actualizado_en} />
}

function Editor() {
  const { data: ajustes } = useAjustesAvisos()
  const inicial = usePlantillaAvisos()
  const guardar = useGuardarAjustesAvisos()
  const puedeEscribir = usePuedeEscribir()
  const { data: suscripcion } = useSuscripcion()
  const area = useRef<HTMLTextAreaElement>(null)

  const [plantilla, setPlantilla] = useState(inicial.plantilla)
  const [pago, setPago] = useState(ajustes?.pago_texto || inicial.pago)
  const [vendedor, setVendedor] = useState(ajustes?.nombre_visible ?? '')
  const [dias, setDias] = useState<number[]>(ajustes?.dias_aviso ?? [3, 1, 0])
  const [activos, setActivos] = useState(ajustes?.avisos_activos ?? true)
  const [avisarClientes, setAvisarClientes] = useState(
    ajustes?.avisar_clientes ?? true
  )

  const insertar = (texto: string) => {
    const el = area.current
    if (!el) return setPlantilla((p) => p + texto)
    const inicio = el.selectionStart ?? plantilla.length
    const fin = el.selectionEnd ?? plantilla.length
    const nuevo = plantilla.slice(0, inicio) + texto + plantilla.slice(fin)
    setPlantilla(nuevo)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(inicio + texto.length, inicio + texto.length)
    })
  }

  const alternarDia = (d: number) =>
    setDias((actual) =>
      actual.includes(d)
        ? actual.filter((x) => x !== d)
        : [...actual, d].sort((a, b) => b - a).slice(0, 6)
    )

  const hoy = hoyEnLima()
  const ejemplo = (d: number) =>
    renderizarAviso(plantilla, {
      cliente: 'Carla Ruiz',
      plataforma: 'Netflix',
      fechaFin: new Date(Date.parse(`${hoy}T12:00:00Z`) + d * 86_400_000)
        .toISOString()
        .slice(0, 10),
      dias: d,
      precio: 15,
      pago,
      vendedor: vendedor.trim() || suscripcion?.negocio_nombre || '',
    })

  const guardarTodo = () => {
    if (!dias.length) return toast.error('Elige al menos un día para avisar.')
    guardar.mutate(
      {
        plantilla_aviso: plantilla.trim() || PLANTILLA_FABRICA,
        pago_texto: pago.trim(),
        nombre_visible: vendedor.trim() || null,
        dias_aviso: dias,
        avisos_activos: activos,
        avisar_clientes: avisarClientes,
      },
      { onSuccess: () => toast.success('Avisos guardados') }
    )
  }

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Mis avisos'
        description='El mensaje que reciben tus clientes antes de que venza su suscripción. Se usa en WhatsApp y en Telegram.'
        actions={
          <Button
            onClick={guardarTodo}
            disabled={guardar.isPending || !puedeEscribir}
            className='gap-2'
          >
            {guardar.isPending ? (
              <Loader2 className='size-4 animate-spin' />
            ) : (
              <Check className='size-4' />
            )}
            Guardar
          </Button>
        }
      />

      <div className='grid gap-6 lg:grid-cols-[1fr_22rem]'>
        <Panel
          title='Plantilla'
          description='Escribe a tu estilo; las palabras entre llaves se cambian solas'
        >
          <div className='flex flex-col gap-5 p-6'>
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label htmlFor='firma'>Firma ({'{vendedor}'})</Label>
                <Input
                  id='firma'
                  value={vendedor}
                  onChange={(e) => setVendedor(e.target.value)}
                  placeholder={
                    suscripcion?.negocio_nombre ??
                    'Tu nombre o el de tu negocio'
                  }
                  maxLength={60}
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='pago'>Cómo te pagan ({'{pago}'})</Label>
                <Input
                  id='pago'
                  value={pago}
                  onChange={(e) => setPago(e.target.value)}
                  placeholder='Yape o Plin al 987 654 321'
                  maxLength={200}
                />
              </div>
            </div>

            <div className='space-y-2'>
              <Label htmlFor='plantilla'>Mensaje</Label>
              <Textarea
                id='plantilla'
                ref={area}
                rows={6}
                value={plantilla}
                onChange={(e) => setPlantilla(e.target.value)}
                maxLength={1000}
                className='font-mono text-sm'
              />
              <div className='flex flex-wrap gap-1.5'>
                {CAMPOS_AVISO.map((c) => (
                  <button
                    key={c.clave}
                    type='button'
                    title={c.ayuda}
                    onClick={() => insertar(c.clave)}
                    className='rounded-md border bg-muted/40 px-2 py-1 font-mono text-xs hover:bg-muted'
                  >
                    {c.clave}
                  </button>
                ))}
              </div>
              <div className='flex flex-wrap gap-1'>
                {EMOJIS.map((e) => (
                  <button
                    key={e}
                    type='button'
                    onClick={() => insertar(e)}
                    aria-label={`Insertar ${e}`}
                    className='size-8 rounded-md text-lg hover:bg-muted'
                  >
                    {e}
                  </button>
                ))}
              </div>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                className='px-0 text-muted-foreground'
                onClick={() => setPlantilla(PLANTILLA_FABRICA)}
              >
                Volver al aviso automático de fábrica
              </Button>
            </div>

            <div className='space-y-2'>
              <Label>¿Cuándo avisar?</Label>
              <div className='flex flex-wrap gap-2'>
                {DIAS.map((d) => (
                  <button
                    key={d}
                    type='button'
                    onClick={() => alternarDia(d)}
                    aria-pressed={dias.includes(d)}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-sm',
                      dias.includes(d)
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'hover:bg-muted'
                    )}
                  >
                    {d === 0
                      ? 'El mismo día'
                      : d === 1
                        ? '1 día antes'
                        : `${d} días antes`}
                  </button>
                ))}
              </div>
            </div>

            <div className='grid gap-3 sm:grid-cols-2'>
              <label className='flex items-start justify-between gap-3 rounded-lg border p-3 text-sm'>
                <span>
                  <span className='font-medium'>Avisos automáticos</span>
                  <span className='block text-xs text-muted-foreground'>
                    Cada mañana por Telegram
                  </span>
                </span>
                <Switch checked={activos} onCheckedChange={setActivos} />
              </label>
              <label className='flex items-start justify-between gap-3 rounded-lg border p-3 text-sm'>
                <span>
                  <span className='font-medium'>Avisar directo a clientes</span>
                  <span className='block text-xs text-muted-foreground'>
                    Solo a los que vincularon su Telegram
                  </span>
                </span>
                <Switch
                  checked={avisarClientes}
                  onCheckedChange={setAvisarClientes}
                />
              </label>
            </div>
          </div>
        </Panel>

        <div className='flex flex-col gap-6'>
          <Panel
            title='Así se verá'
            description={`Ejemplo con ${dias[0] ?? 3} días`}
            className='min-h-0'
          >
            <div className='bg-[#e7ddd3] p-4 dark:bg-[#0b141a]'>
              <p className='ms-auto max-w-[85%] rounded-lg rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-sm whitespace-pre-line text-[#111b21] shadow-sm dark:bg-[#005c4b] dark:text-[#e9edef]'>
                {ejemplo(dias[0] ?? 3)}
              </p>
            </div>
          </Panel>
          <ConexionTelegram />
        </div>
      </div>

      <AvisosRecientes />
    </div>
  )
}

function ConexionTelegram() {
  const [esperando, setEsperando] = useState(false)
  const { data: ajustes } = useAjustesAvisos({ esperandoTelegram: esperando })
  const { data: info } = usePlataformaInfo()
  const desconectar = useDesconectarTelegram()
  const prueba = useEnviarPrueba()
  const [enlace, setEnlace] = useState<string | null>(null)
  const conectado = Boolean(ajustes?.telegram_chat_id)

  const conectar = async () => {
    try {
      const codigo = await codigoTelegramVendedor()
      const url = enlaceBot(info?.telegram_bot, codigo)
      if (!url) return
      setEnlace(url)
      setEsperando(true)
      window.open(url, '_blank', 'noopener,noreferrer')
      setTimeout(() => setEsperando(false), 3 * 60_000)
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : 'No se pudo crear el enlace.'
      )
    }
  }

  return (
    <Panel
      title='Telegram'
      description='Recibe cada mañana los avisos listos para reenviar'
      className='min-h-0'
    >
      <div className='flex flex-col gap-3 p-6 text-sm'>
        {!info?.telegram_bot ? (
          <p className='text-muted-foreground'>
            La plataforma todavía no activó su bot de Telegram. Mientras tanto
            puedes avisar con el botón de WhatsApp en Inicio y Ventas.
          </p>
        ) : conectado ? (
          <>
            <p className='flex items-center gap-2'>
              <span className='size-2 rounded-full bg-estado-vigente-text' />
              Conectado
              {ajustes?.telegram_nombre
                ? ` como ${ajustes.telegram_nombre}`
                : ''}
            </p>
            <div className='flex flex-wrap gap-2'>
              <Button
                size='sm'
                variant='outline'
                className='gap-1.5'
                disabled={prueba.isPending}
                onClick={() =>
                  prueba.mutate(undefined, {
                    onSuccess: () =>
                      toast.success('Te envié un ejemplo por Telegram'),
                    onError: (e) => toast.error(e.message),
                  })
                }
              >
                <Send className='size-3.5' />
                Enviar prueba
              </Button>
              <Button
                size='sm'
                variant='ghost'
                className='gap-1.5'
                onClick={() =>
                  desconectar.mutate(undefined, {
                    onSuccess: () => toast.success('Telegram desconectado'),
                  })
                }
              >
                <Unplug className='size-3.5' />
                Desconectar
              </Button>
            </div>
            <p className='text-xs text-muted-foreground'>
              La prueba usa la plantilla guardada: guarda tus cambios antes de
              probar.
            </p>
          </>
        ) : (
          <>
            <p className='text-muted-foreground'>
              Pulsa el botón, se abrirá Telegram y toca «Iniciar». Listo: cada
              mañana te llegarán los avisos del día, uno por cliente, con su
              botón de WhatsApp.
            </p>
            <Button className='gap-2' onClick={() => void conectar()}>
              <BellRing className='size-4' />
              Conectar Telegram
            </Button>
            {enlace && (
              <p className='text-xs text-muted-foreground'>
                {esperando
                  ? 'Esperando que toques «Iniciar» en Telegram… '
                  : ''}
                ¿No se abrió?{' '}
                <a
                  className='underline'
                  href={enlace}
                  target='_blank'
                  rel='noreferrer'
                >
                  Abrir el bot
                </a>
              </p>
            )}
          </>
        )}
      </div>
    </Panel>
  )
}

function AvisosRecientes() {
  const { data: avisos = [] } = useAvisosRecientes()
  if (!avisos.length) return null
  const DESTINO = {
    vendedor: 'a ti',
    cliente: 'al cliente',
    correo: 'por correo',
  } as const
  return (
    <Panel title='Últimos avisos' className='min-h-0'>
      <ul className='divide-y text-sm'>
        {avisos.map((a) => (
          <li
            key={a.id}
            className='flex items-center justify-between gap-3 px-6 py-2.5'
          >
            <span className='min-w-0 truncate'>
              {a.suscripciones?.clientes?.nombre ?? 'Cliente'} ·{' '}
              {a.dias === 0 ? 'vencía ese día' : `faltaban ${a.dias} días`} ·{' '}
              {DESTINO[a.destino as keyof typeof DESTINO] ?? a.destino}
            </span>
            <span
              className={cn(
                'text-xs',
                a.estado === 'error'
                  ? 'text-estado-vencida-text'
                  : 'text-muted-foreground'
              )}
            >
              {a.estado === 'enviado'
                ? new Date(a.enviado_en ?? a.reclamado_en).toLocaleString(
                    'es-PE',
                    {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    }
                  )
                : a.estado === 'error'
                  ? `falló (${a.intentos} ${a.intentos === 1 ? 'intento' : 'intentos'})`
                  : 'enviando'}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
