import { useState } from 'react'
import { toast } from 'sonner'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { DialogoAccion } from '@/components/dialogo-accion'
import { useCuentas } from '@/features/cuentas/api'
import { TIPOS_INCIDENCIA, useCrearIncidencia } from '../api'

/** Anotar un problema con una cuenta (caída, cambio de clave…). */
export function NuevaIncidenciaDialog({
  abierto,
  onOpenChange,
  cuentaId,
}: {
  abierto: boolean
  onOpenChange: (abierto: boolean) => void
  cuentaId?: number
}) {
  const cuentas = useCuentas()
  const crear = useCrearIncidencia()
  const [cuenta, setCuenta] = useState(cuentaId ? String(cuentaId) : '')
  const [tipo, setTipo] = useState('caida')
  const [descripcion, setDescripcion] = useState('')

  return (
    <DialogoAccion
      abierto={abierto}
      onOpenChange={onOpenChange}
      titulo='Reportar un problema'
      descripcion='Queda anotado. Al resolverlo puedes dar días extra a los clientes afectados.'
      confirmar='Anotar'
      pendiente={crear.isPending}
      deshabilitado={!descripcion.trim()}
      onConfirmar={() =>
        crear.mutate(
          {
            cuenta_id: cuenta ? Number(cuenta) : null,
            tipo,
            descripcion: descripcion.trim(),
          },
          {
            onSuccess: () => {
              toast.success('Problema anotado en Incidencias')
              setDescripcion('')
              onOpenChange(false)
            },
          }
        )
      }
    >
      {!cuentaId && (
        <div className='space-y-1.5'>
          <Label>Cuenta</Label>
          <Select value={cuenta} onValueChange={setCuenta}>
            <SelectTrigger className='w-full'>
              <SelectValue placeholder='Elige la cuenta (opcional)' />
            </SelectTrigger>
            <SelectContent>
              {cuentas.data?.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.plataforma.nombre} ·{' '}
                  {c.correo ?? c.usuario ?? `cuenta ${c.id}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className='space-y-1.5'>
        <Label>Qué pasó</Label>
        <Select value={tipo} onValueChange={setTipo}>
          <SelectTrigger className='w-full'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TIPOS_INCIDENCIA.map((t) => (
              <SelectItem key={t.valor} value={t.valor}>
                {t.etiqueta}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className='space-y-1.5'>
        <Label htmlFor='incidencia-detalle'>Detalle</Label>
        <Textarea
          id='incidencia-detalle'
          rows={3}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder='Netflix pidió verificar el correo; los clientes no pueden entrar desde ayer…'
        />
      </div>
    </DialogoAccion>
  )
}
