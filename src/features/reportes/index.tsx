import { BarChart3, Calendar, Download } from 'lucide-react'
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

export function Reportes() {
  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Reportes'
        description='Ingresos, ganancia y ventas por plataforma, mes a mes.'
        actions={
          <>
            <Button variant='outline' size='sm' disabled className='gap-1.5'>
              <Calendar className='size-3.5' />
              Últimos 12 meses
            </Button>
            <Button variant='outline' size='sm' disabled className='gap-1.5'>
              <Download className='size-3.5' />
              Exportar
            </Button>
          </>
        }
      />

      <Card className='gap-0 py-0 shadow-none'>
        <CardHeader className='border-b px-6 py-5 [.border-b]:pb-5'>
          <CardTitle className='font-heading text-base'>
            Comparativa mensual
          </CardTitle>
          <CardDescription>
            Ventas, ingresos y margen de cada mes frente al anterior
          </CardDescription>
        </CardHeader>
        <CardContent className='px-6'>
          <EmptyState
            icon={BarChart3}
            proximamente
            title='Sin datos para reportar'
            description='Cuando tengas ventas de varios meses verás aquí los gráficos, el ranking de plataformas y cuánto subiste o bajaste.'
          />
        </CardContent>
      </Card>
    </div>
  )
}
