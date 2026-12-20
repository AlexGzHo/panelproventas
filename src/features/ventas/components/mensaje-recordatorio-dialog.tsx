import { Link } from '@tanstack/react-router'
import { MessageSquareText } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** El mensaje de recordatorio ahora se edita en «Mis avisos» y vale en cualquier equipo. */
export function MensajeRecordatorioDialog() {
  return (
    <Button variant='ghost' size='sm' className='gap-1.5' asChild>
      <Link to='/avisos'>
        <MessageSquareText className='size-3.5' />
        Mensaje
      </Link>
    </Button>
  )
}
