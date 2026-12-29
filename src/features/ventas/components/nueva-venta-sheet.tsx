import { useEffect, useMemo, useState } from 'react'
import { z } from 'zod'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, RefreshCw, ShoppingBag } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import {
  useNuevaVentaStore,
  type VentaInicial,
} from '@/stores/nueva-venta-store'
import { hoyEnLima, fechaCorta, sumarMeses } from '@/lib/fechas'
import { formatoMoneda } from '@/lib/formato'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { supabase } from '@/lib/supabase'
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
  SelectGroup,
  SelectItem,
  SelectLabel,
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
import {
  useCuentas,
  useOcupacionPerfiles,
  type Cuenta,
  type OcupacionPerfil,
} from '@/features/cuentas/api'
import {
  METODOS_PAGO,
  type ProductoVenta,
  useCrearVenta,
  useProductosActivos,
  useVendedores,
} from '../api'
import { ClientePicker, type ClienteElegido } from './cliente-picker'
import { VentaGuardada } from './venta-guardada'

const SIN_CUENTA = 'ninguna'

const esquema = z
  .object({
    cliente: z.custom<ClienteElegido | null>(),
    producto_id: z.string().min(1, 'Elige el producto'),
    precio: z
      .string()
      .trim()
      .refine((v) => v !== '' && !isNaN(Number(v)) && Number(v) >= 0, {
        message: 'Escribe un monto válido, por ejemplo 25 o 25.50',
      }),
    fecha_inicio: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha de inicio'),
    metodo_pago: z.string(),
    cuenta_id: z.string(),
    perfil_id: z.string(),
    vendido_por: z.string(),
    notas: z.string().trim().max(500),
  })
  .superRefine((v, ctx) => {
    if (!v.cliente) {
      ctx.addIssue({
        code: 'custom',
        path: ['cliente'],
        message: 'Elige o crea un cliente',
      })
    } else if (v.cliente.tipo === 'nuevo' && !v.cliente.nombre.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['cliente'],
        message: 'Escribe el nombre del cliente',
      })
    }
  })

type Valores = z.infer<typeof esquema>

function valoresIniciales(inicial: VentaInicial | null): Valores {
  return {
    cliente:
      inicial?.clienteId && inicial.clienteNombre
        ? {
            tipo: 'existente',
            id: inicial.clienteId,
            nombre: inicial.clienteNombre,
            telefono: inicial.clienteTelefono ?? null,
          }
        : null,
    producto_id: inicial?.productoId ? String(inicial.productoId) : '',
    precio: '',
    fecha_inicio: inicial?.fechaInicio ?? hoyEnLima(),
    metodo_pago: 'yape',
    cuenta_id: SIN_CUENTA,
    perfil_id: SIN_CUENTA,
    vendido_por: '',
    notas: '',
  }
}

export function NuevaVentaSheet() {
  const { isOpen, setIsOpen, openNuevaVenta, closeNuevaVenta, inicial } =
    useNuevaVentaStore()

  // Atajo de teclado: pulsar 'n' fuera de campos de texto abre el formulario
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() !== 'n' ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return
      const target = event.target as HTMLElement | null
      const isEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable
      if (!isEditable && !useNuevaVentaStore.getState().isOpen) {
        event.preventDefault()
        openNuevaVenta()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [openNuevaVenta])

  const esRenovacion = Boolean(inicial?.renovacionDe)

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent
        side='right'
        className='flex w-full flex-col gap-0 p-0 sm:max-w-md'
      >
        <SheetHeader className='border-b p-6'>
          <div className='flex items-center gap-3'>
            <div className='flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground'>
              {esRenovacion ? (
                <RefreshCw className='size-4' />
              ) : (
                <ShoppingBag className='size-4' />
              )}
            </div>
            <div>
              <SheetTitle className='text-lg font-semibold'>
                {esRenovacion ? 'Renovar venta' : 'Nueva venta'}
              </SheetTitle>
              <SheetDescription className='text-xs'>
                {esRenovacion
                  ? 'Empieza cuando termina la anterior, o hoy si ya venció'
                  : 'Cliente y producto: lo demás ya viene listo'}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>
        {isOpen && (
          <FormularioVenta inicial={inicial} onListo={closeNuevaVenta} />
        )}
      </SheetContent>
    </Sheet>
  )
}

function FormularioVenta({
  inicial,
  onListo,
}: {
  inicial: VentaInicial | null
  onListo: () => void
}) {
  const productos = useProductosActivos()
  const cuentas = useCuentas()
  const ocupacion = useOcupacionPerfiles()
  const crear = useCrearVenta()
  const vendedores = useVendedores()
  const yo = useAuthStore((e) => e.user?.id)
  const [vendedorAnterior, setVendedorAnterior] = useState<string | null>(null)
  // Lo mismo que hace la base si no se elige a nadie
  const vendedorPorDefecto =
    vendedores.activos.find((v) => v.id === vendedorAnterior)?.id ?? yo ?? ''
  const [guardada, setGuardada] = useState<{
    cuenta: Cuenta
    perfilId: number | null
    cliente: string
    telefono: string | null
  } | null>(null)

  const form = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: valoresIniciales(inicial),
  })

  const [productoId, fechaInicio, cuentaId, perfilId, cliente] = useWatch({
    control: form.control,
    name: ['producto_id', 'fecha_inicio', 'cuenta_id', 'perfil_id', 'cliente'],
  })
  const clienteId = cliente?.tipo === 'existente' ? cliente.id : null

  /** Quién usa el perfil, salvo que sea el mismo cliente (renovación). */
  function ocupante(perfil: number): OcupacionPerfil | null {
    const o = ocupacion.data?.get(perfil)
    return o && o.clienteId !== clienteId ? o : null
  }
  function perfilesOrdenados(c: Cuenta) {
    return [...c.perfiles].sort(
      (a, b) =>
        Number(ocupante(a.id) !== null) - Number(ocupante(b.id) !== null)
    )
  }

  const producto = productos.data?.find((p) => String(p.id) === productoId)

  // Al elegir producto, el precio toma el del catálogo (se puede cambiar)
  useEffect(() => {
    if (producto) form.setValue('precio', String(producto.precio))
  }, [producto, form])

  // En una renovación, conserva cuenta, perfil y vendedor de la venta anterior
  useEffect(() => {
    if (!inicial?.renovacionDe) return
    let vigente = true
    void supabase
      .from('suscripciones')
      .select('cuenta_id, cuenta_perfil_id, vendido_por')
      .eq('id', inicial.renovacionDe)
      .maybeSingle()
      .then(({ data }) => {
        if (!vigente || !data) return
        setVendedorAnterior(data.vendido_por)
        if (!data.cuenta_id) return
        form.setValue('cuenta_id', String(data.cuenta_id))
        form.setValue(
          'perfil_id',
          data.cuenta_perfil_id ? String(data.cuenta_perfil_id) : SIN_CUENTA
        )
      })
    return () => {
      vigente = false
    }
  }, [inicial, form])

  const listaProductos = productos.data
  const grupos = useMemo(() => {
    const mapa = new Map<string, ProductoVenta[]>()
    for (const p of listaProductos ?? []) {
      const lista = mapa.get(p.plataforma.nombre) ?? []
      lista.push(p)
      mapa.set(p.plataforma.nombre, lista)
    }
    return [...mapa.entries()]
  }, [listaProductos])

  const cuentasDeLaPlataforma = (cuentas.data ?? []).filter(
    (c) => c.activo && producto && c.plataforma.id === producto.plataforma.id
  )
  const cuenta = cuentasDeLaPlataforma.find((c) => String(c.id) === cuentaId)
  const fechaFin =
    producto && /^\d{4}-\d{2}-\d{2}$/.test(fechaInicio)
      ? sumarMeses(fechaInicio, producto.duracionMeses)
      : null

  async function guardar(v: Valores) {
    if (!v.cliente || !producto) return
    const precio = Number(v.precio)
    try {
      await crear.mutateAsync({
        ...(v.cliente.tipo === 'existente'
          ? { cliente_id: v.cliente.id }
          : {
              nuevo_cliente: {
                nombre: v.cliente.nombre.trim(),
                telefono: v.cliente.telefono.trim(),
              },
            }),
        producto_id: producto.id,
        fecha_inicio: v.fecha_inicio,
        fecha_venta: hoyEnLima(),
        metodo_pago: v.metodo_pago,
        // Solo se envía si cambió: así la base usa el precio del catálogo
        ...(precio !== producto.precio ? { precio_venta: precio } : {}),
        cuenta_id: cuenta ? cuenta.id : null,
        cuenta_perfil_id:
          cuenta && v.perfil_id !== SIN_CUENTA ? Number(v.perfil_id) : null,
        vendido_por: v.vendido_por || null,
        notas: v.notas || null,
        renovacion_de: inicial?.renovacionDe ?? null,
      })
      toast.success(
        inicial?.renovacionDe ? 'Renovación registrada' : 'Venta registrada'
      )
      if (cuenta) {
        setGuardada({
          cuenta,
          perfilId: v.perfil_id !== SIN_CUENTA ? Number(v.perfil_id) : null,
          cliente:
            v.cliente.tipo === 'existente'
              ? v.cliente.nombre
              : v.cliente.nombre.trim(),
          telefono: v.cliente.telefono || null,
        })
      } else {
        onListo()
      }
    } catch (error) {
      toast.error(extractErrorMessage(error))
    }
  }

  if (guardada) {
    return <VentaGuardada {...guardada} onListo={onListo} />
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
            name='cliente'
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>Cliente</FormLabel>
                <ClientePicker
                  valor={field.value}
                  onChange={field.onChange}
                  error={fieldState.error?.message}
                />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name='producto_id'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Producto</FormLabel>
                <Select
                  value={field.value}
                  onValueChange={(valor) => {
                    field.onChange(valor)
                    form.setValue('cuenta_id', SIN_CUENTA)
                    form.setValue('perfil_id', SIN_CUENTA)
                  }}
                >
                  <FormControl>
                    <SelectTrigger className='w-full'>
                      <SelectValue
                        placeholder={
                          productos.isLoading
                            ? 'Cargando…'
                            : 'Elige el producto'
                        }
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {grupos.map(([plataforma, lista]) => (
                      <SelectGroup key={plataforma}>
                        <SelectLabel>{plataforma}</SelectLabel>
                        {lista.map((p) => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            {p.nombre} · {formatoMoneda(p.precio)}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
                {!productos.isLoading && grupos.length === 0 && (
                  <FormDescription>
                    Aún no hay productos activos en el catálogo.
                  </FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />

          <div className='grid grid-cols-2 gap-4'>
            <FormField
              control={form.control}
              name='precio'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Precio (S/)</FormLabel>
                  <FormControl>
                    <Input
                      inputMode='decimal'
                      disabled={!producto}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='metodo_pago'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Pago</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className='w-full'>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {METODOS_PAGO.map((m) => (
                        <SelectItem key={m.valor} value={m.valor}>
                          {m.etiqueta}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name='fecha_inicio'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Empieza el</FormLabel>
                <FormControl>
                  <Input type='date' {...field} />
                </FormControl>
                <FormDescription>
                  {fechaFin
                    ? `Vence el ${fechaCorta(fechaFin)} (${producto?.duracionMeses} ${producto?.duracionMeses === 1 ? 'mes' : 'meses'})`
                    : 'La fecha de vencimiento sale del producto'}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          {producto && (
            <div className='grid grid-cols-2 gap-4'>
              <FormField
                control={form.control}
                name='cuenta_id'
                render={({ field }) => (
                  <FormItem
                    className={cuenta?.perfiles.length ? '' : 'col-span-2'}
                  >
                    <FormLabel>Cuenta</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(valor) => {
                        field.onChange(valor)
                        const elegida = cuentasDeLaPlataforma.find(
                          (c) => String(c.id) === valor
                        )
                        const libre = elegida?.perfiles.find(
                          (p) => ocupante(p.id) === null
                        )
                        form.setValue(
                          'perfil_id',
                          libre ? String(libre.id) : SIN_CUENTA
                        )
                      }}
                    >
                      <FormControl>
                        <SelectTrigger className='w-full'>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={SIN_CUENTA}>Sin asignar</SelectItem>
                        {cuentasDeLaPlataforma.map((c) => {
                          const libres = c.perfiles.filter(
                            (p) => ocupante(p.id) === null
                          ).length
                          return (
                            <SelectItem key={c.id} value={String(c.id)}>
                              {c.correo ?? c.usuario ?? `Cuenta ${c.id}`}
                              {c.perfiles.length > 0 &&
                                ` · ${libres === 0 ? 'sin perfiles libres' : libres === 1 ? '1 libre' : `${libres} libres`}`}
                            </SelectItem>
                          )
                        })}
                      </SelectContent>
                    </Select>
                    {cuentasDeLaPlataforma.length === 0 && (
                      <FormDescription>
                        No tienes cuentas de {producto.plataforma.nombre}{' '}
                        todavía.
                      </FormDescription>
                    )}
                  </FormItem>
                )}
              />
              {cuenta && cuenta.perfiles.length > 0 && (
                <FormField
                  control={form.control}
                  name='perfil_id'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Perfil</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger className='w-full'>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={SIN_CUENTA}>Sin perfil</SelectItem>
                          {perfilesOrdenados(cuenta).map((p) => {
                            const o = ocupante(p.id)
                            return (
                              <SelectItem key={p.id} value={String(p.id)}>
                                {p.nombre} ·{' '}
                                {o
                                  ? `Ocupado por ${o.cliente} hasta ${fechaCorta(o.fechaFin)}`
                                  : 'Libre'}
                              </SelectItem>
                            )
                          })}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
              )}
              {perfilId !== SIN_CUENTA &&
                (() => {
                  const o = ocupante(Number(perfilId))
                  return o ? (
                    <p className='col-span-2 rounded-lg bg-estado-por-vencer-bg px-3 py-2 text-xs text-estado-por-vencer-text'>
                      Este perfil ya lo usa {o.cliente} hasta el{' '}
                      {fechaCorta(o.fechaFin)}. Si lo vendes, dos clientes
                      compartirán el mismo perfil.
                    </p>
                  ) : null
                })()}
            </div>
          )}

          {vendedores.activos.length > 1 && (
            <FormField
              control={form.control}
              name='vendido_por'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Vendido por</FormLabel>
                  <Select
                    value={field.value || vendedorPorDefecto}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className='w-full'>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {vendedores.activos.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.nombre}
                          {v.id === yo ? ' (tú)' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
          )}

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

        <SheetFooter className='border-t p-6'>
          <Button type='submit' className='w-full' disabled={crear.isPending}>
            {crear.isPending && <Loader2 className='size-4 animate-spin' />}
            {inicial?.renovacionDe ? 'Registrar renovación' : 'Registrar venta'}
          </Button>
        </SheetFooter>
      </form>
    </Form>
  )
}
