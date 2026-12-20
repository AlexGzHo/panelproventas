import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/lib/handle-server-error'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useGuardarProveedor, type ProveedorCatalogo } from '../api'
import { DialogoCatalogo } from './dialogo-catalogo'

const esquema = z.object({
  nombre: z.string().trim().min(1, 'Escribe el nombre').max(80),
  whatsapp: z.string().trim().max(30),
  notas: z.string().trim().max(500),
  activo: z.boolean(),
})

type Valores = z.infer<typeof esquema>

export function ProveedorDialog({
  proveedor,
  abierto,
  onOpenChange,
}: {
  proveedor: ProveedorCatalogo | null
  abierto: boolean
  onOpenChange: (abierto: boolean) => void
}) {
  if (!abierto) return null
  return (
    <Formulario
      key={proveedor?.id ?? 'nuevo'}
      proveedor={proveedor}
      onOpenChange={onOpenChange}
    />
  )
}

function Formulario({
  proveedor,
  onOpenChange,
}: {
  proveedor: ProveedorCatalogo | null
  onOpenChange: (abierto: boolean) => void
}) {
  const guardar = useGuardarProveedor()
  const form = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: proveedor?.nombre ?? '',
      whatsapp: proveedor?.whatsapp ?? '',
      notas: proveedor?.notas ?? '',
      activo: proveedor?.activo ?? true,
    },
  })

  const enviar = form.handleSubmit(async (v) => {
    try {
      await guardar.mutateAsync({
        id: proveedor?.id,
        nombre: v.nombre,
        whatsapp: v.whatsapp || null,
        notas: v.notas || null,
        activo: v.activo,
      })
      toast.success(proveedor ? 'Proveedor actualizado' : 'Proveedor creado')
      onOpenChange(false)
    } catch (error) {
      toast.error(extractErrorMessage(error))
    }
  })

  return (
    <Form {...form}>
      <DialogoCatalogo
        abierto
        onOpenChange={onOpenChange}
        titulo={proveedor ? 'Editar proveedor' : 'Nuevo proveedor'}
        descripcion='Quien te entrega las cuentas. Su WhatsApp te sirve para pedir renovaciones.'
        guardando={guardar.isPending}
        onSubmit={() => void enviar()}
      >
        <FormField
          control={form.control}
          name='nombre'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='whatsapp'
          render={({ field }) => (
            <FormItem>
              <FormLabel>WhatsApp</FormLabel>
              <FormControl>
                <Input inputMode='tel' placeholder='Opcional' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='notas'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notas</FormLabel>
              <FormControl>
                <Textarea rows={2} placeholder='Opcional' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='activo'
          render={({ field }) => (
            <FormItem className='flex items-center justify-between gap-4 rounded-lg border p-3'>
              <div>
                <FormLabel>Activo</FormLabel>
                <FormDescription>
                  Apágalo si ya no le compras. Sus cuentas se conservan.
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />
      </DialogoCatalogo>
    </Form>
  )
}
