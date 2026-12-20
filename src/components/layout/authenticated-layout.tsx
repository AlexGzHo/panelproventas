import { Outlet } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useNuevaVentaStore } from '@/stores/nueva-venta-store'
import { getCookie } from '@/lib/cookies'
import { cn } from '@/lib/utils'
import { LayoutProvider } from '@/context/layout-provider'
import { SearchProvider } from '@/context/search-provider'
import { Button } from '@/components/ui/button'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { BottomNav } from '@/components/layout/bottom-nav'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { SkipToMain } from '@/components/skip-to-main'
import { ThemeSwitch } from '@/components/theme-switch'
import { useSuscripcion } from '@/features/suscripcion/api'
import { AvisoSuscripcion } from '@/features/suscripcion/components/aviso-suscripcion'
import { Guardia } from '@/features/suscripcion/components/guardia'
import { NuevaVentaSheet } from '@/features/ventas/components/nueva-venta-sheet'

type AuthenticatedLayoutProps = {
  children?: React.ReactNode
}

export function AuthenticatedLayout({ children }: AuthenticatedLayoutProps) {
  const defaultOpen = getCookie('sidebar_state') !== 'false'
  const { openNuevaVenta } = useNuevaVentaStore()
  const { data: suscripcion } = useSuscripcion()
  const esVendedor = !suscripcion?.es_admin
  const puedeVender = suscripcion ? suscripcion.puede_escribir : true

  return (
    <SearchProvider>
      <LayoutProvider>
        <SidebarProvider defaultOpen={defaultOpen}>
          <SkipToMain />
          <AppSidebar />
          <SidebarInset
            className={cn(
              '@container/content',
              'has-data-[layout=fixed]:h-svh',
              'peer-data-[variant=inset]:has-data-[layout=fixed]:h-[calc(100svh-(var(--spacing)*4))]'
            )}
          >
            <Header
              fixed
              className='border-b bg-background/80 backdrop-blur-md'
            >
              <Search className='me-auto' />
              <div className='flex items-center gap-2'>
                {esVendedor && (
                  <Button
                    onClick={openNuevaVenta}
                    disabled={!puedeVender}
                    size='sm'
                    className='hidden gap-1.5 font-medium sm:inline-flex'
                    title='Nueva venta (tecla N)'
                  >
                    <Plus className='size-4' />
                    <span>Nueva venta</span>
                    <kbd className='ms-1 inline-flex h-5 items-center rounded border border-primary-foreground/25 bg-primary-foreground/15 px-1.5 text-[10px] font-medium text-primary-foreground'>
                      N
                    </kbd>
                  </Button>
                )}
                <ThemeSwitch />
                <ProfileDropdown />
              </div>
            </Header>

            <Main className='flex-1 pt-8 pb-28 md:px-8 md:pb-10'>
              <AvisoSuscripcion />
              <Guardia>{children ?? <Outlet />}</Guardia>
            </Main>

            {esVendedor && <BottomNav />}
            {esVendedor && puedeVender && <NuevaVentaSheet />}
          </SidebarInset>
        </SidebarProvider>
      </LayoutProvider>
    </SearchProvider>
  )
}
