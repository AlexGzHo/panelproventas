import { useState } from 'react'
import { z } from 'zod'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/lib/handle-server-error'
import { subirLogo, TIPOS_LOGO } from '@/lib/logos'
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
import { Switch } from '@/components/ui/switch'
import { PlataformaLogo } from '@/components/plataforma-logo'
import {
  CAMPOS_ACCESO,
  ETIQUETA_CAMPO,
  type CampoAcceso,
} from '@/features/cuentas/campos'
import { useSuscripcion } from '@/features/suscripcion/api'
import { useGuardarPlataforma, type PlataformaCatalogo } from '../api'
import { DialogoCatalogo } from './dialogo-catalogo'

const esquema = z.object({
  nombre: z.string().trim().min(1, 'Escribe el nombre').max(60),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Elige un color'),
  campos: z.array(z.enum(CAMPOS_ACCESO)).min(1, 'Marca al menos un dato'),
  activo: z.boolean(),
})

type Valores = z.infer<typeof esquema>

const AYUDA: Partial<Record<CampoAcceso, string>> = {
  perfil: 'La cuenta se reparte en perfiles',
  pin: 'Cada perfil tiene su PIN',
  enlace: 'Se entra por un enlace o invitación',
}

export function PlataformaDialog({
  plataforma,
  abierto,
  onOpenChange,
}: {
  plataforma: PlataformaCatalogo | null
  abierto: boolean
  onOpenChange: (abierto: boolean) => void
}) {
  if (!abierto) return null
  return (
    <Formulario
      key={plataforma?.id ?? 'nueva'}
      plataforma={plataforma}
      onOpenChange={onOpenChange}
    />
  )
}

function Formulario({
  plataforma,
  onOpenChange,
}: {
  plataforma: PlataformaCatalogo | null
  onOpenChange: (abierto: boolean) => void
}) {
  const guardar = useGuardarPlataforma()
  const { data: suscripcion } = useSuscripcion()
  const [logo, setLogo] = useState<string | null>(plataforma?.logoUrl ?? null)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null)
  const [subiendo, setSubiendo] = useState(false)
  const carpeta = suscripcion?.es_admin
    ? 'comunes'
    : String(suscripcion?.negocio_id ?? '')
  const form = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: plataforma?.nombre ?? '',
      color: plataforma?.color ?? '#6366F1',
      campos: plataforma?.campos ?? ['correo', 'contrasena'],
      activo: plataforma?.activo ?? true,
    },
  })

  const nombreActual = useWatch({ control: form.control, name: 'nombre' })
  const colorActual = useWatch({ control: form.control, name: 'color' })

  const enviar = form.handleSubmit(async (v) => {
    try {
      let logoUrl = logo
      if (archivo) {
        setSubiendo(true)
        logoUrl = await subirLogo(archivo, carpeta).finally(() =>
          setSubiendo(false)
        )
      }
      await guardar.mutateAsync({
        id: plataforma?.id,
        logo_url: logoUrl,
        nombre: v.nombre,
        color: v.color.toUpperCase(),
        campos_acceso: CAMPOS_ACCESO.filter((c) => v.campos.includes(c)),
        activo: v.activo,
      })
      toast.success(plataforma ? 'Plataforma actualizada' : 'Plataforma creada')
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
        titulo={plataforma ? 'Editar plataforma' : 'Nueva plataforma'}
        descripcion='Los datos que marques son los únicos que se piden y se muestran en sus cuentas.'
        guardando={guardar.isPending || subiendo}
        onSubmit={() => void enviar()}
      >
        <div className='flex items-start gap-3'>
          <FormField
            control={form.control}
            name='nombre'
            render={({ field }) => (
              <FormItem className='flex-1'>
                <FormLabel>Nombre</FormLabel>
                <FormControl>
                  <Input placeholder='Netflix, ChatGPT…' {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='color'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Color</FormLabel>
                <FormControl>
                  <Input
                    type='color'
                    className='h-9 w-14 cursor-pointer p-1'
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />
        </div>
        <div className='flex items-center gap-3 rounded-lg border p-3'>
          <PlataformaLogo
            nombre={nombreActual || '?'}
            color={colorActual}
            logoUrl={vistaPrevia ?? logo}
            tamano='lg'
          />
          <div className='min-w-0 flex-1 space-y-1'>
            <p className='text-sm font-medium'>Logo</p>
            <p className='text-xs text-muted-foreground'>
              PNG, JPG, WEBP o SVG de hasta 1 MB. Sin logo se muestra la inicial
              con su color.
            </p>
            <div className='flex flex-wrap gap-2'>
              <Button asChild size='sm' variant='outline'>
                <label className='cursor-pointer'>
                  {logo || archivo ? 'Cambiar' : 'Subir logo'}
                  <input
                    type='file'
                    accept={TIPOS_LOGO.join(',')}
                    className='sr-only'
                    onChange={(e) => {
                      const elegido = e.target.files?.[0] ?? null
                      setArchivo(elegido)
                      setVistaPrevia(
                        elegido ? URL.createObjectURL(elegido) : null
                      )
                    }}
                  />
                </label>
              </Button>
              {(logo || archivo) && (
                <Button
                  size='sm'
                  variant='ghost'
                  type='button'
                  onClick={() => {
                    setLogo(null)
                    setArchivo(null)
                    setVistaPrevia(null)
                  }}
                >
                  Quitar
                </Button>
              )}
            </div>
          </div>
        </div>
        <FormField
          control={form.control}
          name='campos'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Datos de acceso</FormLabel>
              <div className='grid grid-cols-2 gap-2'>
                {CAMPOS_ACCESO.map((c) => (
                  <label
                    key={c}
                    className='flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm'
                  >
                    <Checkbox
                      className='mt-0.5'
                      checked={field.value.includes(c)}
                      onCheckedChange={(marcado) =>
                        field.onChange(
                          marcado
                            ? [...field.value, c]
                            : field.value.filter((x) => x !== c)
                        )
                      }
                    />
                    <span>
                      {ETIQUETA_CAMPO[c]}
                      {AYUDA[c] && (
                        <span className='block text-xs text-muted-foreground'>
                          {AYUDA[c]}
                        </span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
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
                <FormLabel>Activa</FormLabel>
                <FormDescription>
                  Si la apagas, sus productos dejan de ofrecerse al vender.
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
