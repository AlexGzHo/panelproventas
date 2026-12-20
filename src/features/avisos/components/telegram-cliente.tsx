import { useState } from 'react'
import { Copy, Send } from 'lucide-react'
import { toast } from 'sonner'
import { enlaceWhatsApp } from '@/lib/whatsapp'
import { Button } from '@/components/ui/button'
import {
  codigoTelegramCliente,
  enlaceBot,
  useDesvincularCliente,
  usePlataformaInfo,
} from '../api'

/** Vincular a un cliente para que el bot le avise directo por Telegram. */
export function TelegramCliente({
  clienteId,
  nombre,
  telefono,
  vinculado,
}: {
  clienteId: number
  nombre: string
  telefono: string | null
  vinculado: boolean
}) {
  const { data: info } = usePlataformaInfo()
  const desvincular = useDesvincularCliente()
  const [enlace, setEnlace] = useState<string | null>(null)
  if (!info?.telegram_bot) return null

  if (vinculado) {
    return (
      <section className='flex items-center justify-between gap-3 rounded-lg border p-3 text-sm'>
        <span>Recibe sus avisos directo por Telegram ✅</span>
        <Button
          size='sm'
          variant='ghost'
          disabled={desvincular.isPending}
          onClick={() =>
            desvincular.mutate(clienteId, {
              onSuccess: () =>
                toast.success('Ya no le llegarán avisos por Telegram'),
            })
          }
        >
          Quitar
        </Button>
      </section>
    )
  }

  const crear = async () => {
    try {
      const codigo = await codigoTelegramCliente(clienteId)
      setEnlace(enlaceBot(info.telegram_bot, codigo))
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : 'No se pudo crear el enlace.'
      )
    }
  }

  const mensaje = enlace
    ? `Hola ${nombre.split(' ')[0]}, para que te llegue un recordatorio antes de que venza tu suscripción, abre este enlace y toca «Iniciar»: ${enlace}`
    : ''
  const whatsapp = enlace ? enlaceWhatsApp(telefono, mensaje) : null

  return (
    <section className='space-y-2 rounded-lg border p-3 text-sm'>
      <p className='text-muted-foreground'>
        Si el cliente usa Telegram, puede recibir sus recordatorios directo, sin
        que tú los reenvíes.
      </p>
      {!enlace ? (
        <Button
          size='sm'
          variant='outline'
          className='gap-1.5'
          onClick={() => void crear()}
        >
          <Send className='size-3.5' />
          Crear enlace de Telegram
        </Button>
      ) : (
        <div className='flex flex-wrap gap-2'>
          {whatsapp && (
            <Button size='sm' asChild>
              <a href={whatsapp} target='_blank' rel='noreferrer'>
                Enviárselo por WhatsApp
              </a>
            </Button>
          )}
          <Button
            size='sm'
            variant='outline'
            className='gap-1.5'
            onClick={() =>
              navigator.clipboard
                .writeText(mensaje)
                .then(() => toast.success('Mensaje copiado'))
                .catch(() => toast.error('No se pudo copiar'))
            }
          >
            <Copy className='size-3.5' />
            Copiar mensaje
          </Button>
        </div>
      )}
    </section>
  )
}
