import { Link } from '@tanstack/react-router'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { BrandMark } from '@/components/brand/brand-mark'
import { useSuscripcion } from '@/features/suscripcion/api'

export function AppTitle() {
  const { setOpenMobile } = useSidebar()
  const { data: s } = useSuscripcion()
  const subtitulo =
    s?.es_admin && !s.en_soporte
      ? 'Administración'
      : (s?.negocio_nombre ?? 'Panel de suscripciones')

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size='lg'
          className='gap-2.5 py-2 hover:bg-sidebar-accent active:bg-sidebar-accent'
          asChild
        >
          <Link to='/' onClick={() => setOpenMobile(false)}>
            <BrandMark />
            <div className='grid flex-1 text-start leading-tight'>
              <span className='font-heading truncate text-[15px] font-bold tracking-[-0.01em] text-foreground'>
                Proventas
              </span>
              <span className='truncate text-xs text-muted-foreground'>
                {subtitulo}
              </span>
            </div>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
