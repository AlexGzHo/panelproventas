import { Plus, Search, Users } from 'lucide-react'
import { useNuevaVentaStore } from '@/stores/nueva-venta-store'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'

export function Clientes() {
  const { openNuevaVenta } = useNuevaVentaStore()

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Clientes'
        description='Tus clientes, lo que te compraron y su WhatsApp a un toque.'
      />

      <Card className='gap-0 py-0 shadow-none'>
        <CardHeader className='flex flex-col gap-3 border-b px-6 py-5 sm:flex-row sm:items-center sm:justify-between [.border-b]:pb-5'>
          <div className='space-y-1'>
            <CardTitle className='font-heading text-base'>
              Lista de clientes
            </CardTitle>
            <CardDescription>Busca por nombre o teléfono</CardDescription>
          </div>
          <div className='relative w-full sm:w-72'>
            <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              aria-label='Buscar cliente'
              placeholder='Nombre o teléfono'
              disabled
              className='h-9 ps-9'
            />
          </div>
        </CardHeader>
        <CardContent className='px-6'>
          <EmptyState
            icon={Users}
            title='Todavía no hay clientes'
            description='Los clientes se crean solos al registrar una venta, sin pasos extra.'
            actions={
              <Button onClick={openNuevaVenta} className='gap-2'>
                <Plus className='size-4' />
                Registrar venta
              </Button>
            }
          />
        </CardContent>
      </Card>
    </div>
  )
}
