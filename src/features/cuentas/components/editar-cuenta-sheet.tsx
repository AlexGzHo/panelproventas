import { z } from 'zod'
import { useFieldArray, useForm, useWatch, type Control } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Plus, Trash2, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { PasswordInput } from '@/components/password-input'
import {
  useArchivarCuenta,
  useEditarCuenta,
  useProveedores,
  type CambioSecreto,
  type Cuenta,
} from '../api'
import { OrigenCuenta } from './origen-cuenta'

const esquema = z
  .object({
    propia: z.boolean(),
    proveedor_nombre: z.string().trim().max(80),
    correo: z.string().trim().max(200),
    usuario: z.string().trim().max(120),
    enlace: z.string().trim().max(500),
    contrasena: z.string().max(200),
    quitar_contrasena: z.boolean(),
    costo: z
      .string()
      .trim()
      .refine((v) => v === '' || (!isNaN(Number(v)) && Number(v) >= 0), {
        message: 'Escribe un monto válido, por ejemplo 35 o 35.50',
      }),
    fecha_vencimiento: z.string(),
    notas: z.string().trim().max(500),
    activo: z.boolean(),
    perfiles: z.array(
      z.object({
        id: z.number().optional(),
        nombre: z
          .string()
          .trim()
          .min(1, 'Escribe el nombre del perfil')
          .max(60),
        tiene_pin: z.boolean(),
        pin: z.string().trim().max(12),
        quitar_pin: z.boolean(),
        borrar: z.boolean(),
      })
    ),
  })
  .superRefine((v, ctx) => {
    if (!v.propia && !v.proveedor_nombre) {
      ctx.addIssue({
        code: 'custom',
        path: ['proveedor_nombre'],
        message: 'Escribe el proveedor, o marca que la cuenta es tuya',
      })
    }
  })

type Valores = z.infer<typeof esquema>

function desdeCuenta(c: Cuenta): Valores {
  return {
    propia: c.proveedor === null,
    proveedor_nombre: c.proveedor?.nombre ?? '',
    correo: c.correo ?? '',
    usuario: c.usuario ?? '',
    enlace: c.enlace ?? '',
    contrasena: '',
    quitar_contrasena: false,
    costo: String(c.costo ?? 0),
    fecha_vencimiento: c.fechaVencimiento ?? '',
    notas: c.notas ?? '',
    activo: c.activo,
    perfiles: c.perfiles.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      tiene_pin: p.tienePin,
      pin: '',
      quitar_pin: false,
      borrar: false,
    })),
  }
}

function cambio(valor: string, quitar: boolean): CambioSecreto {
  if (quitar) return { accion: 'quitar' }
  return valor ? { accion: 'cambiar', valor } : { accion: 'mantener' }
}

type Props = {
  cuenta: Cuenta | null
  onOpenChange: (abierto: boolean) => void
  /** Clientes que hoy usan la cuenta, para recordar avisarles. */
  clientesQueLaUsan?: number
}

export function EditarCuentaSheet({
  cuenta,
  onOpenChange,
  clientesQueLaUsan = 0,
}: Props) {
  return (
    <Sheet open={cuenta !== null} onOpenChange={onOpenChange}>
      <SheetContent
        side='right'
        className='flex w-full flex-col gap-0 p-0 sm:max-w-lg'
      >
        <SheetHeader className='border-b p-6'>
          <SheetTitle className='text-lg font-semibold'>
            Editar cuenta{cuenta ? ` de ${cuenta.plataforma.nombre}` : ''}
          </SheetTitle>
          <SheetDescription className='text-xs'>
            Las contraseñas y los PIN se guardan cifrados. Si dejas esos campos
            vacíos, no cambian.
          </SheetDescription>
        </SheetHeader>
        {cuenta && (
          <Formulario
            key={cuenta.id}
            cuenta={cuenta}
            clientesQueLaUsan={clientesQueLaUsan}
            onListo={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function Formulario({
  cuenta,
  clientesQueLaUsan,
  onListo,
}: {
  cuenta: Cuenta
  clientesQueLaUsan: number
  onListo: () => void
}) {
  const proveedores = useProveedores()
  const editar = useEditarCuenta()
  const archivar = useArchivarCuenta()
  const form = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: desdeCuenta(cuenta),
  })
  const perfiles = useFieldArray({ control: form.control, name: 'perfiles' })
  const quitarContrasena = useWatch({
    control: form.control,
    name: 'quitar_contrasena',
  })
  const estadoPerfiles = useWatch({ control: form.control, name: 'perfiles' })
  const campos = cuenta.plataforma.campos
  const usa = (c: (typeof campos)[number]) => campos.includes(c)

  async function guardar(v: Valores) {
    try {
      await editar.mutateAsync({
        id: cuenta.id,
        proveedor_nombre: v.propia ? '' : v.proveedor_nombre,
        correo: v.correo || null,
        usuario: v.usuario || null,
        enlace: v.enlace || null,
        costo: v.costo === '' ? 0 : Number(v.costo),
        fecha_vencimiento: v.fecha_vencimiento || null,
        notas: v.notas || null,
        activo: v.activo,
        contrasena: cambio(v.contrasena, v.quitar_contrasena),
        perfiles: v.perfiles.map((p) => ({
          id: p.id,
          nombre: p.nombre,
          pin: cambio(p.pin, p.quitar_pin),
          borrar: p.borrar,
        })),
      })
      const cambioAcceso =
        v.correo !== (cuenta.correo ?? '') ||
        v.usuario !== (cuenta.usuario ?? '') ||
        v.enlace !== (cuenta.enlace ?? '') ||
        v.contrasena !== '' ||
        v.quitar_contrasena ||
        v.perfiles.some((p) => p.pin !== '' || p.quitar_pin)
      toast.success(
        'Cuenta actualizada',
        cambioAcceso && clientesQueLaUsan > 0
          ? {
              description: `${clientesQueLaUsan === 1 ? 'Un cliente usa' : `${clientesQueLaUsan} clientes usan`} esta cuenta: mándales los datos nuevos desde «Quién la usa».`,
              duration: 10000,
            }
          : undefined
      )
      onListo()
    } catch (error) {
      toast.error(extractErrorMessage(error))
    }
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(guardar)}
        className='flex min-h-0 flex-1 flex-col'
        noValidate
      >
        <div className='flex-1 space-y-5 overflow-y-auto p-6'>
          <FormField
            control={form.control}
            name='propia'
            render={({ field: campoPropia }) => (
              <FormItem>
                <FormLabel>¿De dónde viene la cuenta?</FormLabel>
                <OrigenCuenta
                  propia={campoPropia.value}
                  onChange={campoPropia.onChange}
                >
                  <FormField
                    control={form.control}
                    name='proveedor_nombre'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Proveedor</FormLabel>
                        <FormControl>
                          <Input
                            list='proveedores-editar'
                            autoComplete='off'
                            {...field}
                          />
                        </FormControl>
                        <datalist id='proveedores-editar'>
                          {proveedores.data?.map((p) => (
                            <option key={p.id} value={p.nombre} />
                          ))}
                        </datalist>
                        <FormDescription>
                          Si es nuevo, se crea al guardar.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </OrigenCuenta>
              </FormItem>
            )}
          />

          <fieldset className='space-y-4 rounded-xl border p-4'>
            <legend className='px-1 text-sm font-medium'>
              Datos de acceso
            </legend>
            {usa('correo') && (
              <Campo
                control={form.control}
                name='correo'
                etiqueta='Correo'
                tipo='email'
              />
            )}
            {usa('usuario') && (
              <Campo control={form.control} name='usuario' etiqueta='Usuario' />
            )}
            {usa('contrasena') && (
              <div className='space-y-2'>
                <FormField
                  control={form.control}
                  name='contrasena'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {cuenta.tieneContrasena
                          ? 'Nueva contraseña'
                          : 'Contraseña'}
                      </FormLabel>
                      <FormControl>
                        <PasswordInput
                          autoComplete='new-password'
                          placeholder={
                            cuenta.tieneContrasena
                              ? 'Vacío para dejar la actual'
                              : 'Opcional'
                          }
                          disabled={quitarContrasena}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {cuenta.tieneContrasena && (
                  <FormField
                    control={form.control}
                    name='quitar_contrasena'
                    render={({ field }) => (
                      <FormItem className='flex items-center gap-2'>
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={(v) => field.onChange(v === true)}
                          />
                        </FormControl>
                        <FormLabel className='font-normal'>
                          Esta cuenta ya no usa contraseña
                        </FormLabel>
                      </FormItem>
                    )}
                  />
                )}
              </div>
            )}
            {usa('enlace') && (
              <Campo
                control={form.control}
                name='enlace'
                etiqueta='Enlace de acceso'
              />
            )}
          </fieldset>

          {usa('perfil') && (
            <fieldset className='space-y-3 rounded-xl border p-4'>
              <legend className='px-1 text-sm font-medium'>Perfiles</legend>
              {perfiles.fields.map((f, i) => {
                const borrar = estadoPerfiles?.[i]?.borrar ?? false
                return (
                  <div
                    key={f.id}
                    className={cn(
                      'space-y-2 rounded-lg border p-3',
                      borrar && 'bg-muted/50 opacity-70'
                    )}
                  >
                    <div className='flex items-start gap-2'>
                      <FormField
                        control={form.control}
                        name={`perfiles.${i}.nombre`}
                        render={({ field }) => (
                          <FormItem className='flex-1'>
                            <FormControl>
                              <Input
                                aria-label={`Nombre del perfil ${i + 1}`}
                                placeholder='Nombre del perfil'
                                disabled={borrar}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      {usa('pin') && (
                        <FormField
                          control={form.control}
                          name={`perfiles.${i}.pin`}
                          render={({ field }) => (
                            <FormItem className='w-28'>
                              <FormControl>
                                <Input
                                  aria-label={`PIN del perfil ${i + 1}`}
                                  inputMode='numeric'
                                  autoComplete='off'
                                  placeholder={
                                    f.tiene_pin ? 'PIN nuevo' : 'PIN'
                                  }
                                  disabled={
                                    borrar ||
                                    (estadoPerfiles?.[i]?.quitar_pin ?? false)
                                  }
                                  {...field}
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      )}
                      <Button
                        type='button'
                        variant='ghost'
                        size='icon'
                        aria-label={
                          borrar
                            ? `No borrar el perfil ${i + 1}`
                            : `Borrar el perfil ${i + 1}`
                        }
                        onClick={() =>
                          f.id === undefined
                            ? perfiles.remove(i)
                            : form.setValue(`perfiles.${i}.borrar`, !borrar)
                        }
                      >
                        {borrar ? (
                          <Undo2 className='size-4' />
                        ) : (
                          <Trash2 className='size-4' />
                        )}
                      </Button>
                    </div>
                    {borrar ? (
                      <p className='text-xs text-muted-foreground'>
                        Se borrará al guardar. Si tiene ventas, no se podrá
                        borrar.
                      </p>
                    ) : (
                      usa('pin') &&
                      f.tiene_pin && (
                        <FormField
                          control={form.control}
                          name={`perfiles.${i}.quitar_pin`}
                          render={({ field }) => (
                            <FormItem className='flex items-center gap-2'>
                              <FormControl>
                                <Checkbox
                                  checked={field.value}
                                  onCheckedChange={(v) =>
                                    field.onChange(v === true)
                                  }
                                />
                              </FormControl>
                              <FormLabel className='text-xs font-normal'>
                                Quitar el PIN de este perfil
                              </FormLabel>
                            </FormItem>
                          )}
                        />
                      )
                    )}
                  </div>
                )
              })}
              <Button
                type='button'
                variant='outline'
                size='sm'
                className='gap-1.5'
                onClick={() =>
                  perfiles.append({
                    nombre: '',
                    tiene_pin: false,
                    pin: '',
                    quitar_pin: false,
                    borrar: false,
                  })
                }
              >
                <Plus className='size-3.5' />
                Agregar perfil
              </Button>
            </fieldset>
          )}

          <div className='grid grid-cols-2 gap-4'>
            <Campo control={form.control} name='costo' etiqueta='Costo (S/)' />
            <Campo
              control={form.control}
              name='fecha_vencimiento'
              etiqueta='Vence con el proveedor'
              tipo='date'
            />
          </div>

          <FormField
            control={form.control}
            name='notas'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Notas</FormLabel>
                <FormControl>
                  <Textarea rows={2} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name='activo'
            render={({ field }) => (
              <FormItem className='flex items-center justify-between gap-4 rounded-xl border p-4'>
                <div>
                  <FormLabel>Cuenta activa</FormLabel>
                  <FormDescription>
                    Apágala si ya no la usas: no se ofrecerá al vender ni
                    avisará de su vencimiento.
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
        </div>

        <SheetFooter className='border-t p-6'>
          <Button type='submit' className='w-full' disabled={editar.isPending}>
            {editar.isPending && <Loader2 className='size-4 animate-spin' />}
            Guardar cambios
          </Button>
          <Button
            type='button'
            variant='ghost'
            className='w-full text-destructive'
            disabled={archivar.isPending}
            onClick={() =>
              archivar.mutate(cuenta.id, {
                onSuccess: () => {
                  toast.success('La cuenta está en la papelera', {
                    description:
                      clientesQueLaUsan > 0
                        ? `Sus ${clientesQueLaUsan} clientes siguen con sus ventas. Puedes restaurarla en 30 días.`
                        : 'Puedes restaurarla en los próximos 30 días.',
                  })
                  onListo()
                },
              })
            }
          >
            Mandar cuenta a la papelera
          </Button>
        </SheetFooter>
      </form>
    </Form>
  )
}

type NombreTexto =
  | 'correo'
  | 'usuario'
  | 'enlace'
  | 'costo'
  | 'fecha_vencimiento'

function Campo({
  control,
  name,
  etiqueta,
  tipo,
}: {
  control: Control<Valores>
  name: NombreTexto
  etiqueta: string
  tipo?: 'email' | 'date'
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{etiqueta}</FormLabel>
          <FormControl>
            <Input
              type={tipo}
              inputMode={name === 'costo' ? 'decimal' : undefined}
              autoComplete='off'
              {...field}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
