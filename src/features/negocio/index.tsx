import { useState } from 'react'
import { History, KeyRound, LifeBuoy } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { Panel } from '@/components/panel'
import { useSuscripcion } from '@/features/suscripcion/api'
import { useVendedores } from '@/features/ventas/api'
import {
  POR_PAGINA_HISTORIAL,
  useDarSoporte,
  useHistorial,
  useLecturas,
  useQuitarSoporte,
  useSoporte,
} from './api'
import { describirCambio, TABLAS_HISTORIAL } from './historial'

const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

export function AjustesNegocio() {
  const { data: s } = useSuscripcion()
  if (s && !s.es_dueno) {
    return (
      <PageHeader
        title='Ajustes'
        description='Solo el dueño del negocio ve el historial, el registro de contraseñas y el acceso de soporte.'
      />
    )
  }
  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Ajustes'
        description='Soporte, historial de cambios y quién vio contraseñas en tu negocio.'
      />
      <Tabs defaultValue='historial'>
        <TabsList>
          <TabsTrigger value='historial' className='gap-2'>
            <History className='size-4' />
            Historial
          </TabsTrigger>
          <TabsTrigger value='lecturas' className='gap-2'>
            <KeyRound className='size-4' />
            Contraseñas vistas
          </TabsTrigger>
          <TabsTrigger value='soporte' className='gap-2'>
            <LifeBuoy className='size-4' />
            Soporte
          </TabsTrigger>
        </TabsList>
        <TabsContent value='historial'>
          <Historial />
        </TabsContent>
        <TabsContent value='lecturas'>
          <Lecturas />
        </TabsContent>
        <TabsContent value='soporte'>
          <Soporte />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function useQuien() {
  const yo = useAuthStore((e) => e.user?.id)
  const { todos } = useVendedores()
  return (id: string | null) =>
    !id
      ? 'El sistema'
      : id === yo
        ? 'Tú'
        : (todos.find((v) => v.id === id)?.nombre ??
          'Otra persona de tu negocio')
}

function Historial() {
  const [tabla, setTabla] = useState('todas')
  const [pagina, setPagina] = useState(0)
  const { data, isLoading } = useHistorial(tabla, pagina)
  const quien = useQuien()
  const { nombreDe } = useVendedores()
  const total = data?.total ?? 0

  return (
    <Panel
      title='Historial de cambios'
      description='Se guarda 180 días. Las contraseñas y PIN nunca se guardan: solo se anota que cambiaron.'
      action={
        <Select
          value={tabla}
          onValueChange={(v) => {
            setTabla(v)
            setPagina(0)
          }}
        >
          <SelectTrigger className='h-8 w-40'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='todas'>Todo</SelectItem>
            {Object.entries(TABLAS_HISTORIAL).map(([valor, etiqueta]) => (
              <SelectItem key={valor} value={valor}>
                {etiqueta}s
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
      className='min-h-0'
    >
      {isLoading ? (
        <p className='p-6 text-sm text-muted-foreground'>Cargando…</p>
      ) : !data?.filas.length ? (
        <EmptyState
          icon={History}
          size='compact'
          title='Sin cambios todavía'
          description='Aquí aparecerá cada cambio que hagas.'
        />
      ) : (
        <>
          <ul className='divide-y'>
            {data.filas.map((f) => {
              const { titulo, detalle } = describirCambio(f, nombreDe)
              return (
                <li key={f.id} className='px-6 py-3 text-sm'>
                  <p>
                    <span className='font-medium'>{quien(f.hecho_por)}</span>{' '}
                    {titulo}
                  </p>
                  <p className='text-xs text-muted-foreground'>
                    {fechaHora(f.hecho_en)}
                    {detalle && ` · ${detalle}`}
                  </p>
                </li>
              )
            })}
          </ul>
          {total > POR_PAGINA_HISTORIAL && (
            <div className='flex items-center justify-between border-t px-6 py-3 text-sm'>
              <span className='text-muted-foreground'>
                {pagina * POR_PAGINA_HISTORIAL + 1}–
                {Math.min(total, (pagina + 1) * POR_PAGINA_HISTORIAL)} de{' '}
                {total}
              </span>
              <div className='flex gap-2'>
                <Button
                  size='sm'
                  variant='outline'
                  disabled={pagina === 0}
                  onClick={() => setPagina(pagina - 1)}
                >
                  Anteriores
                </Button>
                <Button
                  size='sm'
                  variant='outline'
                  disabled={(pagina + 1) * POR_PAGINA_HISTORIAL >= total}
                  onClick={() => setPagina(pagina + 1)}
                >
                  Más antiguos
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </Panel>
  )
}

function Lecturas() {
  const { data: lecturas = [], isLoading } = useLecturas()
  const quien = useQuien()
  return (
    <Panel
      title='Quién vio contraseñas'
      description='Cada vez que alguien muestra o copia una contraseña o un PIN queda anotado aquí.'
      className='min-h-0'
    >
      {isLoading ? (
        <p className='p-6 text-sm text-muted-foreground'>Cargando…</p>
      ) : !lecturas.length ? (
        <EmptyState
          icon={KeyRound}
          size='compact'
          title='Nadie ha visto contraseñas todavía'
          description=''
        />
      ) : (
        <ul className='divide-y text-sm'>
          {lecturas.map((l) => (
            <li
              key={l.id}
              className='flex flex-wrap items-center justify-between gap-2 px-6 py-2.5'
            >
              <span>
                <span className='font-medium'>{quien(l.leido_por)}</span> vio{' '}
                {l.cuenta_perfiles
                  ? `el PIN de «${l.cuenta_perfiles.nombre}» en `
                  : 'la contraseña de '}
                {l.cuentas.plataformas.nombre}{' '}
                {l.cuentas.correo ?? l.cuentas.usuario ?? ''}
              </span>
              <span className='text-xs text-muted-foreground'>
                {fechaHora(l.leido_en)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function Soporte() {
  const { data } = useSoporte()
  const dar = useDarSoporte()
  const quitar = useQuitarSoporte()
  const [horas, setHoras] = useState('24')
  const [motivo, setMotivo] = useState('')
  const vigente = data?.vigente

  return (
    <div className='grid gap-6 lg:grid-cols-2'>
      <Panel
        title='Acceso de soporte'
        description='Si algo no funciona, deja que la administración revise tu panel por unas horas.'
        className='min-h-0'
      >
        <div className='flex flex-col gap-4 p-6 text-sm'>
          <p className='text-muted-foreground'>
            Podrá ver tus ventas, clientes y cuentas, pero nunca contraseñas ni
            PIN, y no podrá cambiar nada. Cada vez que entre quedará anotado
            aquí. Puedes quitar el acceso cuando quieras.
          </p>
          {vigente ? (
            <>
              <p className='rounded-lg bg-muted/60 p-3'>
                Acceso abierto hasta el{' '}
                <span className='font-medium'>{fechaHora(vigente.hasta)}</span>
                {vigente.motivo ? ` · ${vigente.motivo}` : ''}
              </p>
              <Button
                variant='outline'
                disabled={quitar.isPending}
                onClick={() =>
                  quitar.mutate(undefined, {
                    onSuccess: () => toast.success('Acceso de soporte cerrado'),
                  })
                }
              >
                Quitar acceso ahora
              </Button>
            </>
          ) : (
            <form
              className='flex flex-col gap-3'
              onSubmit={(e) => {
                e.preventDefault()
                dar.mutate(
                  { horas: Number(horas), motivo },
                  {
                    onSuccess: () =>
                      toast.success('Listo: soporte puede revisar tu panel'),
                  }
                )
              }}
            >
              <div className='grid grid-cols-[7rem_1fr] gap-3'>
                <div className='space-y-1.5'>
                  <Label htmlFor='horas'>Horas</Label>
                  <Input
                    id='horas'
                    type='number'
                    min={1}
                    max={72}
                    value={horas}
                    onChange={(e) => setHoras(e.target.value)}
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='motivo-soporte'>¿Qué pasa? (opcional)</Label>
                  <Input
                    id='motivo-soporte'
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    placeholder='No me cuadran los reportes de diciembre'
                  />
                </div>
              </div>
              <Button type='submit' disabled={dar.isPending}>
                Dar acceso de soporte
              </Button>
            </form>
          )}
        </div>
      </Panel>
      <Panel
        title='Entradas de soporte'
        description='Cuándo revisó tu panel la administración'
        className='min-h-0'
      >
        {!data?.visitas.length ? (
          <p className='p-6 text-sm text-muted-foreground'>
            Nadie de soporte ha entrado a tu panel.
          </p>
        ) : (
          <ul className='divide-y text-sm'>
            {data.visitas.map((v) => (
              <li key={v.id} className='px-6 py-2.5'>
                Entró el {fechaHora(v.entrado_en)}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
