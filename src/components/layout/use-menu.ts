import { useSuscripcion } from '@/features/suscripcion/api'
import { navAdmin, sidebarData } from './data/sidebar-data'

/** Menú según quién entra: la admin ve la administración; el vendedor, su negocio. */
export function useMenu() {
  const { data } = useSuscripcion()
  return data?.es_admin && !data.en_soporte ? navAdmin : sidebarData.navGroups
}
