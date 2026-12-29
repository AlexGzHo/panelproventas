import { useState, type ReactNode } from 'react'
import {
  AlertCircle,
  MessageCircle,
  Package,
  Pencil,
  Plus,
  Truck,
  Tv,
} from 'lucide-react'
import { formatoMoneda } from '@/lib/formato'
import { cn } from '@/lib/utils'
import { normalizarTelefono } from '@/lib/whatsapp'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { PlataformaLogo } from '@/components/plataforma-logo'
import { ETIQUETA_CAMPO } from '@/features/cuentas/campos'
import { useVeTodo } from '@/features/suscripcion/api'
import {
  TIPOS_CUENTA,
  usePlataformasCatalogo,
  useProductosCatalogo,
  useProveedoresCatalogo,
  type PlataformaCatalogo,
  type ProductoCatalogo,
  type ProveedorCatalogo,
} from './api'
import { PlataformaDialog } from './components/plataforma-dialog'
import { ProductoDialog } from './components/producto-dialog'
import { ProveedorDialog } from './components/proveedor-dialog'

type Editando<T> = { abierto: boolean; fila: T | null }
const cerrado = { abierto: false, fila: null }

export function Catalogo() {
  const plataformas = usePlataformasCatalogo()
  const productos = useProductosCatalogo()
  const proveedores = useProveedoresCatalogo()
  const veTodo = useVeTodo()
  const [producto, setProducto] = useState<Editando<ProductoCatalogo>>(cerrado)
  const [plataforma, setPlataforma] =
    useState<Editando<PlataformaCatalogo>>(cerrado)
  const [proveedor, setProveedor] =
    useState<Editando<ProveedorCatalogo>>(cerrado)

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Catálogo'
        description={
          veTodo
            ? 'Lo que vendes, en qué plataformas y a quién le compras.'
            : 'Lo que puedes vender y a qué precio.'
        }
      />

      <Tabs defaultValue='productos' className='w-full gap-4'>
        <TabsList className='w-full sm:w-auto'>
          <TabsTrigger value='productos' className='gap-2'>
            <Package className='size-4' />
            Productos
          </TabsTrigger>
          <TabsTrigger value='plataformas' className='gap-2'>
            <Tv className='size-4' />
            Plataformas
          </TabsTrigger>
          {veTodo && (
            <TabsTrigger value='proveedores' className='gap-2'>
              <Truck className='size-4' />
              Proveedores
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value='productos'>
          <Seccion
            titulo='Productos'
            descripcion={
              veTodo
                ? 'Precio, costo y lo que ganas en cada venta'
                : 'Precio de venta y duración'
            }
            boton='Nuevo producto'
            onNuevo={
              veTodo
                ? () => setProducto({ abierto: true, fila: null })
                : undefined
            }
            consulta={productos}
            vacio={{
              icono: Package,
              titulo: 'Aún no hay productos',
              texto:
                'Crea productos como Netflix 1 perfil 1 mes, con su precio y costo, para vender más rápido.',
            }}
          >
            <ul className='divide-y'>
              {productos.data?.map((p) => (
                <Fila
                  key={p.id}
                  color={p.color}
                  inactivo={!p.activo}
                  titulo={`${p.plataforma} · ${p.nombre}`}
                  detalle={`${TIPOS_CUENTA.find((t) => t.valor === p.tipoCuenta)?.etiqueta ?? p.tipoCuenta} · ${p.duracionMeses} ${p.duracionMeses === 1 ? 'mes' : 'meses'}`}
                  derecha={
                    <span className='text-right'>
                      <span className='block text-sm font-medium tabular-nums'>
                        {formatoMoneda(p.precio)}
                      </span>
                      {p.costo !== null && (
                        <span
                          className={cn(
                            'block text-xs tabular-nums',
                            p.precio - p.costo < 0
                              ? 'text-estado-vencida-text'
                              : 'text-muted-foreground'
                          )}
                        >
                          ganas {formatoMoneda(p.precio - p.costo)}
                        </span>
                      )}
                    </span>
                  }
                  onEditar={
                    veTodo
                      ? () => setProducto({ abierto: true, fila: p })
                      : undefined
                  }
                />
              ))}
            </ul>
          </Seccion>
        </TabsContent>

        <TabsContent value='plataformas'>
          <Seccion
            titulo='Plataformas'
            descripcion='Las comunes las publica la plataforma con su logo; también puedes crear las tuyas'
            boton='Nueva plataforma'
            onNuevo={
              veTodo
                ? () => setPlataforma({ abierto: true, fila: null })
                : undefined
            }
            consulta={plataformas}
            vacio={{
              icono: Tv,
              titulo: 'Aún no hay plataformas',
              texto:
                'Agrega Netflix, Disney+, ChatGPT o la que vendas, con su color.',
            }}
          >
            <ul className='divide-y'>
              {plataformas.data?.map((p) => (
                <Fila
                  key={p.id}
                  marca={
                    <PlataformaLogo
                      nombre={p.nombre}
                      color={p.color}
                      logoUrl={p.logoUrl}
                    />
                  }
                  comun={p.comun}
                  inactivo={!p.activo}
                  titulo={p.nombre}
                  etiquetaInactivo='Inactiva'
                  detalle={
                    (p.comun ? 'Común · ' : 'Propia · ') +
                    p.campos.map((c) => ETIQUETA_CAMPO[c]).join(', ')
                  }
                  onEditar={
                    p.comun || !veTodo
                      ? undefined
                      : () => setPlataforma({ abierto: true, fila: p })
                  }
                />
              ))}
            </ul>
          </Seccion>
        </TabsContent>

        <TabsContent value='proveedores'>
          <Seccion
            titulo='Proveedores'
            descripcion='Quienes te entregan las cuentas'
            boton='Nuevo proveedor'
            onNuevo={() => setProveedor({ abierto: true, fila: null })}
            consulta={proveedores}
            vacio={{
              icono: Truck,
              titulo: 'Aún no hay proveedores',
              texto:
                'También se crean solos cuando escribes uno nuevo al registrar una cuenta.',
            }}
          >
            <ul className='divide-y'>
              {proveedores.data?.map((p) => {
                const numero = normalizarTelefono(p.whatsapp)
                return (
                  <Fila
                    key={p.id}
                    inactivo={!p.activo}
                    titulo={p.nombre}
                    detalle={`${p.cuentas} ${p.cuentas === 1 ? 'cuenta' : 'cuentas'}${p.whatsapp ? ` · ${p.whatsapp}` : ''}`}
                    derecha={
                      numero ? (
                        <Button variant='ghost' size='icon' asChild>
                          <a
                            href={`https://wa.me/${numero}`}
                            target='_blank'
                            rel='noreferrer'
                            aria-label={`Escribir a ${p.nombre} por WhatsApp`}
                          >
                            <MessageCircle className='size-4' />
                          </a>
                        </Button>
                      ) : undefined
                    }
                    onEditar={() => setProveedor({ abierto: true, fila: p })}
                  />
                )
              })}
            </ul>
          </Seccion>
        </TabsContent>
      </Tabs>

      <ProductoDialog
        abierto={producto.abierto}
        producto={producto.fila}
        plataformas={plataformas.data ?? []}
        onOpenChange={(a) => !a && setProducto(cerrado)}
      />
      <PlataformaDialog
        abierto={plataforma.abierto}
        plataforma={plataforma.fila}
        onOpenChange={(a) => !a && setPlataforma(cerrado)}
      />
      <ProveedorDialog
        abierto={proveedor.abierto}
        proveedor={proveedor.fila}
        onOpenChange={(a) => !a && setProveedor(cerrado)}
      />
    </div>
  )
}

function Seccion({
  titulo,
  descripcion,
  boton,
  onNuevo,
  consulta,
  vacio,
  children,
}: {
  titulo: string
  descripcion: string
  boton: string
  onNuevo?: () => void
  consulta: {
    isLoading: boolean
    isError: boolean
    data?: unknown[]
    refetch: () => unknown
  }
  vacio: { icono: typeof Package; titulo: string; texto: string }
  children: ReactNode
}) {
  return (
    <section className='rounded-xl border bg-card'>
      <header className='flex min-h-16 items-center justify-between gap-3 border-b px-4 py-4 sm:px-6'>
        <div className='min-w-0'>
          <h2 className='font-heading text-base font-semibold tracking-tight'>
            {titulo}
          </h2>
          <p className='truncate text-xs text-muted-foreground'>
            {descripcion}
          </p>
        </div>
        {onNuevo && (
          <Button size='sm' onClick={onNuevo} className='shrink-0 gap-1.5'>
            <Plus className='size-3.5' />
            {boton}
          </Button>
        )}
      </header>
      {consulta.isLoading ? (
        <div className='space-y-3 p-6'>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className='h-11 w-full' />
          ))}
        </div>
      ) : consulta.isError ? (
        <EmptyState
          icon={AlertCircle}
          title='No se pudo cargar'
          description='Revisa tu conexión e inténtalo otra vez.'
          actions={
            <Button variant='outline' onClick={() => void consulta.refetch()}>
              Reintentar
            </Button>
          }
        />
      ) : !consulta.data?.length ? (
        <EmptyState
          icon={vacio.icono}
          title={vacio.titulo}
          description={vacio.texto}
        />
      ) : (
        children
      )}
    </section>
  )
}

function Fila({
  color,
  marca,
  comun,
  inactivo,
  etiquetaInactivo = 'Inactivo',
  titulo,
  detalle,
  derecha,
  onEditar,
}: {
  color?: string | null
  marca?: ReactNode
  comun?: boolean
  inactivo: boolean
  etiquetaInactivo?: string
  titulo: string
  detalle: string
  derecha?: ReactNode
  onEditar?: () => void
}) {
  return (
    <li
      className={cn(
        'flex min-h-14 items-center gap-3 px-4 py-2.5 sm:px-6',
        inactivo && 'opacity-60'
      )}
    >
      {marca}
      {color !== undefined && (
        <span
          aria-hidden
          className='size-2.5 shrink-0 rounded-full bg-muted-foreground'
          style={color ? { backgroundColor: color } : undefined}
        />
      )}
      <div className='min-w-0 flex-1'>
        <p className='truncate text-sm font-medium'>
          {titulo}
          {inactivo && (
            <span className='ms-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground'>
              {etiquetaInactivo}
            </span>
          )}
        </p>
        <p className='truncate text-xs text-muted-foreground'>{detalle}</p>
      </div>
      {derecha}
      {onEditar ? (
        <Button
          variant='ghost'
          size='icon'
          onClick={onEditar}
          aria-label={`Editar ${titulo}`}
        >
          <Pencil className='size-4' />
        </Button>
      ) : (
        comun && (
          <span className='rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground'>
            Común
          </span>
        )
      )}
    </li>
  )
}
