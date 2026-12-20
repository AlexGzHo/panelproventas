import { z } from 'zod'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { formatoMoneda } from '@/lib/formato'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  TIPOS_CUENTA,
  useGuardarProducto,
  type PlataformaCatalogo,
  type ProductoCatalogo,
} from '../api'
import { DialogoCatalogo } from './dialogo-catalogo'

const monto = z
  .string()
  .trim()
  .refine((v) => v !== '' && !isNaN(Number(v)) && Number(v) >= 0, {
    message: 'Escribe un monto, por ejemplo 25 o 25.50',
  })

const esquema = z.object({
  plataforma_id: z.string().min(1, 'Elige la plataforma'),
  nombre: z.string().trim().min(1, 'Escribe el nombre').max(80),
  tipo_cuenta: z.string(),
  duracion_meses: z
    .string()
    .refine(
      (v) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 24,
      {
        message: 'Entre 1 y 24 meses',
      }
    ),
  precio: monto,
  costo: monto,
  activo: z.boolean(),
})

type Valores = z.infer<typeof esquema>

export function ProductoDialog({
  producto,
  abierto,
  onOpenChange,
  plataformas,
}: {
  producto: ProductoCatalogo | null
  abierto: boolean
  onOpenChange: (abierto: boolean) => void
  plataformas: PlataformaCatalogo[]
}) {
  if (!abierto) return null
  return (
    <Formulario
      key={producto?.id ?? 'nuevo'}
      producto={producto}
      onOpenChange={onOpenChange}
      plataformas={plataformas}
    />
  )
}

function Formulario({
  producto,
  onOpenChange,
  plataformas,
}: {
  producto: ProductoCatalogo | null
  onOpenChange: (abierto: boolean) => void
  plataformas: PlataformaCatalogo[]
}) {
  const guardar = useGuardarProducto()
  const form = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: {
      plataforma_id: producto ? String(producto.plataformaId) : '',
      nombre: producto?.nombre ?? '',
      tipo_cuenta: producto?.tipoCuenta ?? 'perfil',
      duracion_meses: String(producto?.duracionMeses ?? 1),
      precio: producto ? String(producto.precio) : '',
      costo: producto ? String(producto.costo) : '0',
      activo: producto?.activo ?? true,
    },
  })
  const [precio, costo] = useWatch({
    control: form.control,
    name: ['precio', 'costo'],
  })
  const margen = Number(precio) - Number(costo)

  const enviar = form.handleSubmit(async (v) => {
    try {
      await guardar.mutateAsync({
        id: producto?.id,
        plataforma_id: Number(v.plataforma_id),
        nombre: v.nombre,
        tipo_cuenta: v.tipo_cuenta,
        duracion_meses: Number(v.duracion_meses),
        precio_venta: Number(v.precio),
        costo: Number(v.costo),
        activo: v.activo,
      })
      toast.success(producto ? 'Producto actualizado' : 'Producto creado')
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
        titulo={producto ? 'Editar producto' : 'Nuevo producto'}
        descripcion='Lo que vendes: al registrar una venta, el precio, el costo y la duración salen de aquí.'
        guardando={guardar.isPending}
        onSubmit={() => void enviar()}
      >
        <FormField
          control={form.control}
          name='plataforma_id'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Plataforma</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className='w-full'>
                    <SelectValue placeholder='Elige la plataforma' />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {plataformas
                    .filter((p) => p.activo || String(p.id) === field.value)
                    .map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.nombre}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='nombre'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre</FormLabel>
              <FormControl>
                <Input placeholder='Por ejemplo: 1 perfil, 1 mes' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className='grid grid-cols-2 gap-4'>
          <FormField
            control={form.control}
            name='tipo_cuenta'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tipo</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className='w-full'>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {TIPOS_CUENTA.map((t) => (
                      <SelectItem key={t.valor} value={t.valor}>
                        {t.etiqueta}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='duracion_meses'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Duración (meses)</FormLabel>
                <FormControl>
                  <Input inputMode='numeric' {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='precio'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Precio (S/)</FormLabel>
                <FormControl>
                  <Input inputMode='decimal' {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='costo'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Costo (S/)</FormLabel>
                <FormControl>
                  <Input inputMode='decimal' {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        {!isNaN(margen) && precio !== '' && (
          <p className='text-sm text-muted-foreground'>
            Ganas{' '}
            <span
              className={
                margen < 0
                  ? 'font-medium text-estado-vencida-text'
                  : 'font-medium text-foreground'
              }
            >
              {formatoMoneda(margen)}
            </span>{' '}
            por cada venta.
          </p>
        )}
        <FormField
          control={form.control}
          name='activo'
          render={({ field }) => (
            <FormItem className='flex items-center justify-between gap-4 rounded-lg border p-3'>
              <div>
                <FormLabel>Se vende</FormLabel>
                <FormDescription>
                  Apágalo para dejar de ofrecerlo sin perder su historial.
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
