import { useState } from 'react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  AlertCircle,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
} from 'lucide-react'
import { toast } from 'sonner'
import { useNuevaVentaStore } from '@/stores/nueva-venta-store'
import { fechaCorta } from '@/lib/fechas'
import { formatoMoneda } from '@/lib/formato'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { normalizarTelefono } from '@/lib/whatsapp'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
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
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { EmptyState } from '@/components/empty-state'
import { TelegramCliente } from '@/features/avisos/components/telegram-cliente'
import { useVeTodo } from '@/features/suscripcion/api'
import { RENOVABLES, useAccionesVenta } from '@/features/ventas/acciones'
import { EstadoBadge } from '@/features/ventas/components/estado-badge'
import {
  useArchivarCliente,
  useEditarCliente,
  useHistorialCliente,
  type ClienteResumen,
} from '../api'

type Props = {
  cliente: ClienteResumen | null
  onOpenChange: (abierto: boolean) => void
}

export function FichaClienteSheet({ cliente, onOpenChange }: Props) {
  return (
    <Sheet open={cliente !== null} onOpenChange={onOpenChange}>
      <SheetContent
        side='right'
        className='flex w-full flex-col gap-0 p-0 sm:max-w-lg'
      >
        {cliente && (
          <Ficha
            key={cliente.id}
            cliente={cliente}
            onCerrar={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function Ficha({
  cliente,
  onCerrar,
}: {
  cliente: ClienteResumen
  onCerrar: () => void
}) {
  const [editando, setEditando] = useState(false)
  const historial = useHistorialCliente(cliente.id)
  const { abrirRenovacion } = useNuevaVentaStore()
  const { renovar } = useAccionesVenta()
  const numero = normalizarTelefono(cliente.telefono)

  function nuevaVenta() {
    onCerrar()
    abrirRenovacion({
      clienteId: cliente.id,
      clienteNombre: cliente.nombre,
      clienteTelefono: cliente.telefono,
    })
  }

  return (
    <>
      <SheetHeader className='border-b p-6'>
        <div className='flex items-start justify-between gap-3 pe-8'>
          <div className='min-w-0'>
            <SheetTitle className='truncate text-lg font-semibold'>
              {cliente.nombre}
            </SheetTitle>
            <SheetDescription className='truncate text-xs'>
              {[cliente.telefono, cliente.email].filter(Boolean).join(' · ') ||
                'Sin teléfono ni correo'}
            </SheetDescription>
          </div>
          {!editando && (
            <Button
              variant='ghost'
              size='icon'
              onClick={() => setEditando(true)}
              aria-label='Editar datos del cliente'
            >
              <Pencil className='size-4' />
            </Button>
          )}
        </div>
        <div className='mt-3 flex gap-2'>
          {numero && (
            <Button variant='outline' size='sm' asChild className='gap-1.5'>
              <a
                href={`https://wa.me/${numero}`}
                target='_blank'
                rel='noreferrer'
              >
                <MessageCircle className='size-3.5' />
                WhatsApp
              </a>
            </Button>
          )}
          <Button size='sm' onClick={nuevaVenta} className='gap-1.5'>
            <Plus className='size-3.5' />
            Nueva venta
          </Button>
        </div>
      </SheetHeader>

      <div className='flex-1 space-y-6 overflow-y-auto p-6'>
        {!editando && (
          <TelegramCliente
            clienteId={cliente.id}
            nombre={cliente.nombre}
            telefono={cliente.telefono}
            vinculado={cliente.telegramVinculado}
          />
        )}
        {editando ? (
          <EditarCliente
            cliente={cliente}
            onListo={() => setEditando(false)}
            onArchivado={onCerrar}
          />
        ) : (
          <>
            <dl className='grid grid-cols-3 gap-3'>
              {[
                ['Compras', String(cliente.compras)],
                ['Total', formatoMoneda(cliente.total)],
                [
                  'Última',
                  cliente.ultimaVenta ? fechaCorta(cliente.ultimaVenta) : '—',
                ],
              ].map(([etiqueta, valor]) => (
                <div key={etiqueta} className='rounded-lg border p-3'>
                  <dt className='text-xs text-muted-foreground'>{etiqueta}</dt>
                  <dd className='font-heading mt-1 truncate text-base font-semibold tabular-nums'>
                    {valor}
                  </dd>
                </div>
              ))}
            </dl>
            {cliente.notas && (
              <p className='rounded-lg bg-muted/50 p-3 text-sm whitespace-pre-line text-muted-foreground'>
                {cliente.notas}
              </p>
            )}
          </>
        )}

        <section className='space-y-3'>
          <h3 className='text-sm font-medium'>Historial de compras</h3>
          {historial.isLoading ? (
            <div className='space-y-2'>
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className='h-14 w-full' />
              ))}
            </div>
          ) : historial.isError ? (
            <EmptyState
              size='compact'
              icon={AlertCircle}
              title='No se pudo cargar el historial'
              description='Revisa tu conexión e inténtalo otra vez.'
              actions={
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => void historial.refetch()}
                >
                  Reintentar
                </Button>
              }
            />
          ) : historial.data?.length ? (
            <ul className='divide-y rounded-lg border'>
              {historial.data.map((v) => (
                <li
                  key={v.id}
                  className={`flex items-center gap-3 px-4 py-3 ${v.estado === 'anulada' ? 'opacity-60' : ''}`}
                >
                  <div className='min-w-0 flex-1'>
                    <p className='truncate text-sm font-medium'>
                      {v.plataforma_nombre}
                      <span className='font-normal text-muted-foreground'>
                        {' '}
                        · {v.producto_nombre}
                      </span>
                    </p>
                    <p className='text-xs text-muted-foreground tabular-nums'>
                      {v.fecha_inicio ? fechaCorta(v.fecha_inicio) : '—'} al{' '}
                      {v.fecha_fin ? fechaCorta(v.fecha_fin) : '—'} ·{' '}
                      {formatoMoneda(v.precio_venta ?? 0)}
                    </p>
                  </div>
                  <EstadoBadge estado={v.estado} dias={v.dias_restantes} />
                  {RENOVABLES.has(v.estado ?? '') && (
                    <Button
                      variant='ghost'
                      size='icon'
                      onClick={() => {
                        onCerrar()
                        renovar(v)
                      }}
                      aria-label='Renovar esta venta'
                      title='Renovar'
                    >
                      <RefreshCw className='size-4' />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              size='compact'
              icon={Receipt}
              title='Sin compras todavía'
              description='Registra su primera venta con el botón de arriba.'
            />
          )}
        </section>
      </div>
    </>
  )
}

const esquema = z.object({
  nombre: z.string().trim().min(1, 'Escribe el nombre').max(120),
  telefono: z.string().trim().max(30),
  email: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === '' || z.string().email().safeParse(v).success, {
      message: 'Escribe un correo válido',
    }),
  notas: z.string().trim().max(500),
})

function EditarCliente({
  cliente,
  onListo,
  onArchivado,
}: {
  cliente: ClienteResumen
  onArchivado: () => void
  onListo: () => void
}) {
  const editar = useEditarCliente()
  const archivar = useArchivarCliente()
  const veTodo = useVeTodo()
  const form = useForm<z.infer<typeof esquema>>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: cliente.nombre,
      telefono: cliente.telefono ?? '',
      email: cliente.email ?? '',
      notas: cliente.notas ?? '',
    },
  })

  async function guardar(v: z.infer<typeof esquema>) {
    try {
      await editar.mutateAsync({
        id: cliente.id,
        nombre: v.nombre,
        telefono: v.telefono || null,
        email: v.email || null,
        notas: v.notas || null,
      })
      toast.success('Datos del cliente guardados')
      onListo()
    } catch (error) {
      toast.error(extractErrorMessage(error))
    }
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(guardar)}
        className='space-y-4 rounded-lg border p-4'
        noValidate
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
        <div className='grid grid-cols-2 gap-4'>
          <FormField
            control={form.control}
            name='telefono'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Teléfono</FormLabel>
                <FormControl>
                  <Input inputMode='tel' {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='email'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Correo</FormLabel>
                <FormControl>
                  <Input type='email' {...field} />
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
                <Textarea rows={2} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className='flex flex-wrap justify-end gap-2'>
          {veTodo && (
            <Button
              type='button'
              variant='ghost'
              className='me-auto text-destructive'
              disabled={archivar.isPending}
              onClick={() =>
                archivar.mutate(cliente.id, {
                  onSuccess: () => {
                    toast.success(`${cliente.nombre} está en la papelera`, {
                      description:
                        'Puedes restaurarlo en los próximos 30 días.',
                    })
                    onArchivado()
                  },
                })
              }
            >
              Mandar a la papelera
            </Button>
          )}
          <Button type='button' variant='ghost' onClick={onListo}>
            Cancelar
          </Button>
          <Button type='submit' disabled={editar.isPending}>
            {editar.isPending && <Loader2 className='size-4 animate-spin' />}
            Guardar
          </Button>
        </div>
      </form>
    </Form>
  )
}
