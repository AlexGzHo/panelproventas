import { useMemo } from 'react'
import { z } from 'zod'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { KeyRound, Loader2, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { Button } from '@/components/ui/button'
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { PasswordInput } from '@/components/password-input'
import { PlataformaLogo } from '@/components/plataforma-logo'
import { useCrearCuenta, usePlataformasActivas, useProveedores } from '../api'
import { ETIQUETA_CAMPO } from '../campos'
import { OrigenCuenta } from './origen-cuenta'

const esquema = z
  .object({
    plataforma_id: z.string().min(1, 'Elige la plataforma'),
    propia: z.boolean(),
    proveedor_nombre: z.string().trim().max(80),
    correo: z.string().trim().max(200),
    usuario: z.string().trim().max(120),
    contrasena: z.string().max(200),
    enlace: z.string().trim().max(500),
    costo: z
      .string()
      .trim()
      .refine((v) => v === '' || (!isNaN(Number(v)) && Number(v) >= 0), {
        message: 'Escribe un monto válido, por ejemplo 35 o 35.50',
      }),
    fecha_vencimiento: z.string(),
    notas: z.string().trim().max(500),
    perfiles: z.array(
      z.object({
        nombre: z
          .string()
          .trim()
          .min(1, 'Escribe el nombre del perfil')
          .max(60),
        pin: z.string().trim().max(12),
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

const vacio: Valores = {
  plataforma_id: '',
  propia: false,
  proveedor_nombre: '',
  correo: '',
  usuario: '',
  contrasena: '',
  enlace: '',
  costo: '',
  fecha_vencimiento: '',
  notas: '',
  perfiles: [],
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function NuevaCuentaSheet({ open, onOpenChange }: Props) {
  const plataformas = usePlataformasActivas()
  const proveedores = useProveedores()
  const crear = useCrearCuenta()

  const form = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: vacio,
  })
  const perfiles = useFieldArray({ control: form.control, name: 'perfiles' })
  const plataformaId = useWatch({
    control: form.control,
    name: 'plataforma_id',
  })

  const plataforma = useMemo(
    () => plataformas.data?.find((p) => String(p.id) === plataformaId),
    [plataformas.data, plataformaId]
  )
  const campos = plataforma?.campos ?? []
  const usa = (c: (typeof campos)[number]) => campos.includes(c)

  function cerrar(abierto: boolean) {
    if (!abierto) form.reset(vacio)
    onOpenChange(abierto)
  }

  async function guardar(v: Valores) {
    // Solo se envían los datos que usa la plataforma elegida
    const datos = {
      plataforma_id: Number(v.plataforma_id),
      proveedor_nombre: v.propia ? undefined : v.proveedor_nombre,
      correo: usa('correo') ? v.correo || undefined : undefined,
      usuario: usa('usuario') ? v.usuario || undefined : undefined,
      contrasena: usa('contrasena') ? v.contrasena || undefined : undefined,
      enlace: usa('enlace') ? v.enlace || undefined : undefined,
      costo: v.costo === '' ? undefined : Number(v.costo),
      fecha_vencimiento: v.fecha_vencimiento || undefined,
      notas: v.notas || undefined,
      perfiles: usa('perfil')
        ? v.perfiles.map((p) => ({
            nombre: p.nombre,
            pin: usa('pin') ? p.pin || undefined : undefined,
          }))
        : [],
    }

    try {
      await crear.mutateAsync(datos)
      toast.success('Cuenta guardada')
      cerrar(false)
    } catch (error) {
      toast.error(extractErrorMessage(error))
    }
  }

  return (
    <Sheet open={open} onOpenChange={cerrar}>
      <SheetContent
        side='right'
        className='flex w-full flex-col gap-0 p-0 sm:max-w-lg'
      >
        <SheetHeader className='border-b p-6'>
          <div className='flex items-center gap-3'>
            <div className='flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground'>
              <KeyRound className='size-4' />
            </div>
            <div>
              <SheetTitle className='font-heading text-lg'>
                Nueva cuenta
              </SheetTitle>
              <SheetDescription className='text-xs'>
                La cuenta que te entrega tu proveedor. Solo verás los datos que
                usa la plataforma.
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(guardar)}
            className='flex min-h-0 flex-1 flex-col'
          >
            <div className='flex-1 space-y-5 overflow-y-auto p-6'>
              <FormField
                control={form.control}
                name='plataforma_id'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Plataforma</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className='w-full'>
                          <SelectValue
                            placeholder={
                              plataformas.isLoading
                                ? 'Cargando plataformas…'
                                : 'Elige la plataforma'
                            }
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {plataformas.data?.map((p) => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            <PlataformaLogo
                              nombre={p.nombre}
                              color={p.color}
                              logoUrl={p.logoUrl}
                              tamano='xs'
                            />
                            {p.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {plataforma && (
                      <FormDescription>
                        Usa:{' '}
                        {campos
                          .map((c) => ETIQUETA_CAMPO[c].toLowerCase())
                          .join(', ')}
                      </FormDescription>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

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
                                list='proveedores-existentes'
                                placeholder='Quién te vendió la cuenta'
                                autoComplete='off'
                                {...field}
                              />
                            </FormControl>
                            <datalist id='proveedores-existentes'>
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

              {plataforma && (
                <fieldset className='space-y-4 rounded-xl border p-4'>
                  <legend className='px-1 text-sm font-medium'>
                    Datos de acceso
                  </legend>
                  {usa('correo') && (
                    <FormField
                      control={form.control}
                      name='correo'
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Correo</FormLabel>
                          <FormControl>
                            <Input type='email' autoComplete='off' {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                  {usa('usuario') && (
                    <FormField
                      control={form.control}
                      name='usuario'
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Usuario</FormLabel>
                          <FormControl>
                            <Input autoComplete='off' {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                  {usa('contrasena') && (
                    <FormField
                      control={form.control}
                      name='contrasena'
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contraseña</FormLabel>
                          <FormControl>
                            <PasswordInput
                              autoComplete='new-password'
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Opcional. Se guarda cifrada.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                  {usa('enlace') && (
                    <FormField
                      control={form.control}
                      name='enlace'
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Enlace de acceso</FormLabel>
                          <FormControl>
                            <Input type='url' autoComplete='off' {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </fieldset>
              )}

              {plataforma && usa('perfil') && (
                <fieldset className='space-y-3 rounded-xl border p-4'>
                  <legend className='px-1 text-sm font-medium'>Perfiles</legend>
                  {perfiles.fields.length === 0 && (
                    <p className='text-sm text-muted-foreground'>
                      Agrega los perfiles que vas a vender de esta cuenta.
                    </p>
                  )}
                  {perfiles.fields.map((f, i) => (
                    <div key={f.id} className='flex items-start gap-2'>
                      <FormField
                        control={form.control}
                        name={`perfiles.${i}.nombre`}
                        render={({ field }) => (
                          <FormItem className='flex-1'>
                            <FormLabel className='sr-only'>
                              Nombre del perfil
                            </FormLabel>
                            <FormControl>
                              <Input
                                placeholder='Nombre del perfil'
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
                              <FormLabel className='sr-only'>PIN</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder='PIN'
                                  inputMode='numeric'
                                  autoComplete='off'
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}
                      <Button
                        type='button'
                        variant='ghost'
                        size='icon'
                        onClick={() => perfiles.remove(i)}
                        aria-label='Quitar perfil'
                      >
                        <X className='size-4' />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    className='gap-1.5'
                    onClick={() =>
                      perfiles.append({
                        nombre: `Perfil ${perfiles.fields.length + 1}`,
                        pin: '',
                      })
                    }
                  >
                    <Plus className='size-3.5' />
                    Agregar perfil
                  </Button>
                </fieldset>
              )}

              <div className='grid grid-cols-2 gap-4'>
                <FormField
                  control={form.control}
                  name='costo'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Costo (S/)</FormLabel>
                      <FormControl>
                        <Input
                          inputMode='decimal'
                          placeholder='0.00'
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='fecha_vencimiento'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Vence con el proveedor</FormLabel>
                      <FormControl>
                        <Input type='date' {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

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
            </div>

            <SheetFooter className='flex-row justify-end gap-2 border-t p-4'>
              <Button
                type='button'
                variant='outline'
                onClick={() => cerrar(false)}
              >
                Cancelar
              </Button>
              <Button
                type='submit'
                disabled={crear.isPending}
                className='gap-2'
              >
                {crear.isPending && <Loader2 className='size-4 animate-spin' />}
                Guardar cuenta
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
