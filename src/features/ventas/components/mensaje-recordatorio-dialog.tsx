import { useState } from 'react'
import { MessageSquareText } from 'lucide-react'
import { toast } from 'sonner'
import { useRecordatorioStore } from '@/stores/recordatorio-store'
import {
  mensajeRecordatorio,
  PLANTILLA_RECORDATORIO,
  VARIABLES_RECORDATORIO,
} from '@/lib/whatsapp'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

/** Botón y diálogo para ajustar el texto del recordatorio por WhatsApp. */
export function MensajeRecordatorioDialog() {
  const guardado = useRecordatorioStore()
  const [abierto, setAbierto] = useState(false)
  const [plantilla, setPlantilla] = useState('')
  const [pago, setPago] = useState('')

  function abrir(a: boolean) {
    if (a) {
      setPlantilla(guardado.plantilla || PLANTILLA_RECORDATORIO)
      setPago(guardado.pago)
    }
    setAbierto(a)
  }

  const ejemplo = mensajeRecordatorio({
    cliente: 'Ana Torres',
    plataforma: 'Netflix',
    fechaFin: '22/12/2026',
    diasRestantes: 2,
    precio: 'S/ 25.00',
    pago,
    plantilla,
  })

  return (
    <Dialog open={abierto} onOpenChange={abrir}>
      <DialogTrigger asChild>
        <Button variant='ghost' size='sm' className='gap-1.5'>
          <MessageSquareText className='size-3.5' />
          Mensaje
        </Button>
      </DialogTrigger>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Mensaje de recordatorio</DialogTitle>
          <DialogDescription>
            Así se escribe el WhatsApp que mandas a tus clientes. Al abrirse el
            chat todavía puedes cambiarlo antes de enviarlo.
          </DialogDescription>
        </DialogHeader>
        <div className='space-y-4'>
          <div className='space-y-2'>
            <Label htmlFor='pago-recordatorio'>Cómo te pagan</Label>
            <Input
              id='pago-recordatorio'
              placeholder='Yape o Plin al 987 654 321'
              value={pago}
              onChange={(e) => setPago(e.target.value)}
            />
          </div>
          <div className='space-y-2'>
            <Label htmlFor='plantilla-recordatorio'>Mensaje</Label>
            <Textarea
              id='plantilla-recordatorio'
              rows={4}
              value={plantilla}
              onChange={(e) => setPlantilla(e.target.value)}
            />
            <ul className='space-y-0.5 text-xs text-muted-foreground'>
              {VARIABLES_RECORDATORIO.map((v) => (
                <li key={v.clave}>
                  <code className='font-mono text-foreground'>{v.clave}</code>{' '}
                  {v.ayuda}
                </li>
              ))}
            </ul>
          </div>
          <div className='rounded-lg bg-muted/60 p-3 text-sm'>
            <p className='mb-1 text-xs text-muted-foreground'>Así se verá</p>
            {ejemplo}
          </div>
        </div>
        <DialogFooter className='gap-2 sm:justify-between'>
          <Button
            variant='ghost'
            onClick={() => setPlantilla(PLANTILLA_RECORDATORIO)}
          >
            Volver al original
          </Button>
          <Button
            onClick={() => {
              guardado.guardar({
                plantilla:
                  plantilla.trim() === PLANTILLA_RECORDATORIO ? '' : plantilla,
                pago,
              })
              toast.success('Mensaje guardado en este equipo')
              setAbierto(false)
            }}
          >
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
