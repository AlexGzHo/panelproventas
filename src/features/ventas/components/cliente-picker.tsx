import { useState } from 'react'
import { Check, Search, UserPlus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useBuscarClientes } from '../api'

export type ClienteElegido =
  | { tipo: 'existente'; id: number; nombre: string; telefono: string | null }
  | { tipo: 'nuevo'; nombre: string; telefono: string }

type Props = {
  valor: ClienteElegido | null
  onChange: (valor: ClienteElegido | null) => void
  error?: string
}

/** Busca un cliente por nombre o teléfono, o lo crea sin salir del formulario. */
export function ClientePicker({ valor, onChange, error }: Props) {
  const [busqueda, setBusqueda] = useState('')
  const resultados = useBuscarClientes(busqueda)

  if (valor?.tipo === 'existente') {
    return (
      <div className='flex min-h-11 items-center gap-3 rounded-lg border bg-muted/40 px-3'>
        <Check className='size-4 text-estado-vigente-text' />
        <div className='min-w-0 flex-1'>
          <p className='truncate text-sm font-medium'>{valor.nombre}</p>
          {valor.telefono && (
            <p className='truncate text-xs text-muted-foreground'>
              {valor.telefono}
            </p>
          )}
        </div>
        <Button
          type='button'
          variant='ghost'
          size='icon'
          onClick={() => onChange(null)}
          aria-label='Cambiar cliente'
        >
          <X className='size-4' />
        </Button>
      </div>
    )
  }

  if (valor?.tipo === 'nuevo') {
    return (
      <div className='space-y-3 rounded-lg border p-3'>
        <div className='flex items-center justify-between'>
          <p className='text-sm font-medium'>Cliente nuevo</p>
          <Button
            type='button'
            variant='ghost'
            size='sm'
            onClick={() => onChange(null)}
          >
            Buscar otro
          </Button>
        </div>
        <Input
          aria-label='Nombre del cliente'
          placeholder='Nombre'
          value={valor.nombre}
          onChange={(e) => onChange({ ...valor, nombre: e.target.value })}
        />
        <Input
          aria-label='Teléfono del cliente'
          placeholder='Teléfono (para WhatsApp)'
          inputMode='tel'
          value={valor.telefono}
          onChange={(e) => onChange({ ...valor, telefono: e.target.value })}
        />
        {error && <p className='text-xs text-destructive'>{error}</p>}
      </div>
    )
  }

  const q = busqueda.trim()
  return (
    <div className='space-y-2'>
      <div className='relative'>
        <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
        <Input
          aria-label='Buscar cliente'
          placeholder='Nombre o teléfono'
          className='ps-9'
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          aria-invalid={Boolean(error)}
        />
      </div>
      {q && (
        <ul className='overflow-hidden rounded-lg border'>
          {resultados.data?.map((c) => (
            <li key={c.id}>
              <button
                type='button'
                onClick={() =>
                  onChange({
                    tipo: 'existente',
                    id: c.id,
                    nombre: c.nombre,
                    telefono: c.telefono,
                  })
                }
                className='flex min-h-11 w-full items-center justify-between gap-3 border-b px-3 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none'
              >
                <span className='truncate font-medium'>{c.nombre}</span>
                <span className='shrink-0 text-xs text-muted-foreground'>
                  {c.telefono}
                </span>
              </button>
            </li>
          ))}
          {resultados.isFetching && !resultados.data && (
            <li className='px-3 py-2 text-xs text-muted-foreground'>
              Buscando…
            </li>
          )}
          <li>
            <button
              type='button'
              onClick={() =>
                onChange({
                  tipo: 'nuevo',
                  nombre: /\d/.test(q) ? '' : q,
                  telefono: /\d/.test(q) ? q : '',
                })
              }
              className={cn(
                'flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm font-medium text-primary hover:bg-muted focus-visible:bg-muted focus-visible:outline-none'
              )}
            >
              <UserPlus className='size-4' />
              Crear cliente «{q}»
            </button>
          </li>
        </ul>
      )}
      {error && <p className='text-xs text-destructive'>{error}</p>}
    </div>
  )
}
