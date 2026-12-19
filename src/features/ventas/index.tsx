import { Download, Plus, Receipt, SlidersHorizontal } from 'lucide-react'
import { useNuevaVentaStore } from '@/stores/nueva-venta-store'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'

export function Ventas() {
  const { openNuevaVenta } = useNuevaVentaStore()

  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Ventas'
        description='Consulta, filtra y exporta las suscripciones que registraste.'
        actions={
          <Button variant='outline' size='sm' disabled className='gap-1.5'>
            <Download className='size-3.5' />
            Exportar
          </Button>
        }
      />

      <Card className='gap-0 py-0 shadow-none'>
        <CardHeader className='flex flex-col gap-3 border-b px-6 py-5 sm:flex-row sm:items-center sm:justify-between [.border-b]:pb-5'>
          <div className='space-y-1'>
            <CardTitle className='font-heading text-base'>
              Historial de ventas
            </CardTitle>
            <CardDescription>
              Filtra por periodo, plataforma, estado o cliente
            </CardDescription>
          </div>
          <Button variant='outline' size='sm' disabled className='gap-1.5'>
            <SlidersHorizontal className='size-3.5' />
            Filtros
          </Button>
        </CardHeader>
        <CardContent className='px-6'>
          <EmptyState
            icon={Receipt}
            title='Todavía no hay ventas'
            description='Cada suscripción que registres aparecerá aquí con su estado: vigente, por vencer, vencida o renovada.'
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
