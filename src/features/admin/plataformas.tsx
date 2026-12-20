import { useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { Panel } from '@/components/panel'
import { PlataformaLogo } from '@/components/plataforma-logo'
import {
  usePlataformasCatalogo,
  type PlataformaCatalogo,
} from '@/features/catalogo/api'
import { PlataformaDialog } from '@/features/catalogo/components/plataforma-dialog'
import { ETIQUETA_CAMPO } from '@/features/cuentas/campos'

export function AdminPlataformas() {
  const { data: plataformas = [], isLoading } = usePlataformasCatalogo({
    soloComunes: true,
  })
  const [editando, setEditando] = useState<{
    abierto: boolean
    fila: PlataformaCatalogo | null
  }>({
    abierto: false,
    fila: null,
  })

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Plataformas comunes'
        description='Las ven todos los vendedores, con su logo. Cada vendedor pone sus propios productos y precios.'
        actions={
          <Button
            className='gap-2'
            onClick={() => setEditando({ abierto: true, fila: null })}
          >
            <Plus className='size-4' />
            Nueva plataforma
          </Button>
        }
      />
      <Panel
        title='Plataformas'
        description={`${plataformas.length} publicadas`}
        className='min-h-0'
      >
        {isLoading ? (
          <p className='p-6 text-sm text-muted-foreground'>Cargando…</p>
        ) : (
          <ul className='grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3'>
            {plataformas.map((p) => (
              <li
                key={p.id}
                className='flex items-center gap-3 bg-card px-5 py-4'
              >
                <PlataformaLogo
                  nombre={p.nombre}
                  color={p.color}
                  logoUrl={p.logoUrl}
                  tamano='md'
                />
                <div className='min-w-0 flex-1'>
                  <p className='truncate text-sm font-medium'>
                    {p.nombre}
                    {!p.activo && (
                      <span className='ms-2 text-xs text-muted-foreground'>
                        inactiva
                      </span>
                    )}
                  </p>
                  <p className='truncate text-xs text-muted-foreground'>
                    {p.logoUrl ? '' : 'Sin logo · '}
                    {p.campos.map((c) => ETIQUETA_CAMPO[c]).join(', ')}
                  </p>
                </div>
                <Button
                  size='icon'
                  variant='ghost'
                  aria-label={`Editar ${p.nombre}`}
                  onClick={() => setEditando({ abierto: true, fila: p })}
                >
                  <Pencil className='size-4' />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <PlataformaDialog
        abierto={editando.abierto}
        plataforma={editando.fila}
        onOpenChange={(a) => !a && setEditando({ abierto: false, fila: null })}
      />
    </div>
  )
}
