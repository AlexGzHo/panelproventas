import {
  LayoutDashboard,
  Receipt,
  Users,
  UserPlus,
  Layers,
  BarChart3,
  KeyRound,
  ShieldCheck,
  Siren,
  BellRing,
  Trash2,
  CreditCard,
  Store,
  Building2,
  Wallet,
  Settings2,
  Shapes,
} from 'lucide-react'
import { type NavGroup, type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  user: {
    name: 'Administradora',
    email: 'admin@proventas.pe',
    avatar: '',
  },
  teams: [
    {
      name: 'PANEL PROVENTAS',
      logo: ShieldCheck,
      plan: 'Streaming e IA',
    },
  ],
  navGroups: [
    {
      title: 'Menú',
      items: [
        {
          title: 'Inicio',
          url: '/',
          icon: LayoutDashboard,
        },
        {
          title: 'Ventas',
          url: '/ventas',
          icon: Receipt,
        },
        {
          title: 'Cuentas',
          url: '/cuentas',
          icon: KeyRound,
        },
        {
          title: 'Clientes',
          url: '/clientes',
          icon: Users,
        },
        {
          title: 'Catálogo',
          url: '/catalogo',
          icon: Layers,
        },
        {
          title: 'Reportes',
          url: '/reportes',
          icon: BarChart3,
        },
      ],
    },
    {
      title: 'Mi negocio',
      items: [
        { title: 'Incidencias', url: '/incidencias', icon: Siren },
        { title: 'Mis avisos', url: '/avisos', icon: BellRing },
        { title: 'Papelera', url: '/papelera', icon: Trash2 },
        { title: 'Mi suscripción', url: '/mi-suscripcion', icon: CreditCard },
        { title: 'Equipo', url: '/equipo', icon: UserPlus },
        { title: 'Ajustes', url: '/negocio', icon: Store },
      ],
    },
  ],
}

/** Menú de la cuenta admin de la plataforma (no tiene negocio propio). */
export const navAdmin: NavGroup[] = [
  {
    title: 'Plataforma',
    items: [
      { title: 'Negocios', url: '/admin', icon: Building2 },
      { title: 'Pagos por revisar', url: '/admin/pagos', icon: Wallet },
      { title: 'Plataformas comunes', url: '/admin/plataformas', icon: Shapes },
      { title: 'Configuración', url: '/admin/configuracion', icon: Settings2 },
    ],
  },
]
