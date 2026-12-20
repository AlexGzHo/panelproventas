import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { PageHeader } from '@/components/page-header'
import { Panel } from '@/components/panel'
import {
  useConfiguracion,
  useGuardarConfiguracion,
  type Configuracion,
} from './api'

export function AdminConfiguracion() {
  const { data } = useConfiguracion()
  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Configuración'
        description='Precio, prueba gratis y datos de pago que ven los vendedores.'
      />
      {data && <Formulario key={data.actualizado_en} actual={data} />}
    </div>
  )
}

const NUMEROS = [
  {
    campo: 'precio_mensual',
    etiqueta: 'Precio (S/)',
    ayuda: 'Lo que paga cada vendedor',
    paso: '0.01',
  },
  {
    campo: 'dias_por_pago',
    etiqueta: 'Días por pago',
    ayuda: 'Cuánto suma cada pago aprobado',
  },
  {
    campo: 'dias_prueba',
    etiqueta: 'Días de prueba',
    ayuda: 'Para cuentas nuevas',
  },
  {
    campo: 'ventas_prueba',
    etiqueta: 'Ventas de prueba',
    ayuda: 'La prueba acaba al llegar a esta cantidad',
  },
  {
    campo: 'dias_solo_lectura',
    etiqueta: 'Días de solo lectura',
    ayuda: 'Después de vencer, antes de bloquear',
  },
  {
    campo: 'dias_aviso_pago',
    etiqueta: 'Avisar antes (días)',
    ayuda: 'Aviso de que su suscripción vence',
  },
] as const

function Formulario({ actual }: { actual: Configuracion }) {
  const guardar = useGuardarConfiguracion()
  const [valores, setValores] = useState({
    precio_mensual: String(actual.precio_mensual),
    dias_por_pago: String(actual.dias_por_pago),
    dias_prueba: String(actual.dias_prueba),
    ventas_prueba: String(actual.ventas_prueba),
    dias_solo_lectura: String(actual.dias_solo_lectura),
    dias_aviso_pago: String(actual.dias_aviso_pago),
  })
  const [datosPago, setDatosPago] = useState(actual.datos_pago)
  const [bot, setBot] = useState(actual.telegram_bot ?? '')
  const [nombre, setNombre] = useState(actual.nombre_plataforma)

  return (
    <form
      className='grid gap-6 lg:grid-cols-2'
      onSubmit={(e) => {
        e.preventDefault()
        guardar.mutate(
          {
            nombre_plataforma: nombre.trim() || 'PRO VENTAS GC',
            precio_mensual: Number(valores.precio_mensual),
            dias_por_pago: Number(valores.dias_por_pago),
            dias_prueba: Number(valores.dias_prueba),
            ventas_prueba: Number(valores.ventas_prueba),
            dias_solo_lectura: Number(valores.dias_solo_lectura),
            dias_aviso_pago: Number(valores.dias_aviso_pago),
            datos_pago: datosPago,
            telegram_bot: bot.replace(/^@/, '').trim() || null,
          },
          { onSuccess: () => toast.success('Configuración guardada') }
        )
      }}
    >
      <Panel title='Suscripción' className='min-h-0'>
        <div className='grid grid-cols-2 gap-4 p-6'>
          {NUMEROS.map((n) => (
            <div key={n.campo} className='space-y-1.5'>
              <Label htmlFor={n.campo}>{n.etiqueta}</Label>
              <Input
                id={n.campo}
                type='number'
                min='0'
                step={'paso' in n ? n.paso : '1'}
                value={valores[n.campo]}
                onChange={(e) =>
                  setValores({ ...valores, [n.campo]: e.target.value })
                }
                required
              />
              <p className='text-xs text-muted-foreground'>{n.ayuda}</p>
            </div>
          ))}
        </div>
      </Panel>
      <Panel title='Cobro y bot' className='min-h-0'>
        <div className='flex flex-col gap-4 p-6'>
          <div className='space-y-1.5'>
            <Label htmlFor='nombre-plataforma'>Nombre de la plataforma</Label>
            <Input
              id='nombre-plataforma'
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='datos-pago'>Cómo te pagan</Label>
            <Textarea
              id='datos-pago'
              rows={3}
              value={datosPago}
              onChange={(e) => setDatosPago(e.target.value)}
              placeholder={'Yape o Plin al 9XX XXX XXX\nA nombre de …'}
            />
            <p className='text-xs text-muted-foreground'>
              Lo ven los vendedores en «Mi suscripción».
            </p>
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='bot'>Usuario del bot de Telegram</Label>
            <Input
              id='bot'
              value={bot}
              onChange={(e) => setBot(e.target.value)}
              placeholder='ProVentasAvisosBot'
            />
            <p className='text-xs text-muted-foreground'>
              El que creaste en BotFather, sin @. Sirve para los botones
              «Conectar Telegram».
            </p>
          </div>
          <Button
            type='submit'
            className='mt-2 self-start'
            disabled={guardar.isPending}
          >
            Guardar cambios
          </Button>
        </div>
      </Panel>
    </form>
  )
}
