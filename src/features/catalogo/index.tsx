import { Package, Plus, Tv } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'

export function Catalogo() {
  return (
    <div className='flex flex-col gap-8'>
      <PageHeader
        title='Catálogo'
        description='Plataformas y productos con su precio, costo y margen.'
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
        </TabsList>

        <TabsContent value='productos'>
          <Card className='gap-0 py-0 shadow-none'>
            <CardHeader className='flex flex-col gap-3 border-b px-6 py-5 sm:flex-row sm:items-center sm:justify-between [.border-b]:pb-5'>
              <div className='space-y-1'>
                <CardTitle className='font-heading text-base'>
                  Productos por plataforma
                </CardTitle>
                <CardDescription>
                  Duración, precio sugerido, costo y margen
                </CardDescription>
              </div>
              <Button size='sm' disabled className='gap-1.5'>
                <Plus className='size-3.5' />
                Nuevo producto
              </Button>
            </CardHeader>
            <CardContent className='px-6'>
              <EmptyState
                icon={Package}
                proximamente
                title='Aún no hay productos'
                description='Aquí configurarás productos como Netflix 1 mes o ChatGPT Plus, con su precio y costo, para registrar ventas más rápido.'
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value='plataformas'>
          <Card className='gap-0 py-0 shadow-none'>
            <CardHeader className='flex flex-col gap-3 border-b px-6 py-5 sm:flex-row sm:items-center sm:justify-between [.border-b]:pb-5'>
              <div className='space-y-1'>
                <CardTitle className='font-heading text-base'>
                  Plataformas
                </CardTitle>
                <CardDescription>
                  Servicios de streaming e IA con su color propio
                </CardDescription>
              </div>
              <Button size='sm' disabled className='gap-1.5'>
                <Plus className='size-3.5' />
                Nueva plataforma
              </Button>
            </CardHeader>
            <CardContent className='px-6'>
              <EmptyState
                icon={Tv}
                proximamente
                title='Aún no hay plataformas'
                description='Aquí agregarás Netflix, Disney+, Spotify, ChatGPT o Claude, cada una con su color para reconocerla de un vistazo.'
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
