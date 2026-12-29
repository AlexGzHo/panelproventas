import { useSuscripcion, useVeTodo } from '@/features/suscripcion/api'
import { navAdmin, sidebarData } from './data/sidebar-data'

const SOLO_DUENO = ['/equipo', '/negocio']
const SOLO_GESTORES = [...SOLO_DUENO, '/avisos', '/papelera', '/mi-suscripcion']

/** Menú según quién entra: la admin ve la administración; el resto, su negocio. */
export function useMenu() {
  const { data } = useSuscripcion()
  const veTodo = useVeTodo()
  if (data?.es_admin && !data.en_soporte) return navAdmin
  const ocultos = !veTodo ? SOLO_GESTORES : data?.es_dueno ? [] : SOLO_DUENO
  return sidebarData.navGroups.map((g) => ({
    ...g,
    items: g.items.filter((i) => !ocultos.includes(String(i.url))),
  }))
}
