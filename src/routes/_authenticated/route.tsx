import { createFileRoute, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { supabase } from '@/lib/supabase'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'

// Con sesión pero sin perfil activo: RLS no le mostraría nada, así que se
// le explica en vez de dejarlo ante pantallas vacías.
function exigirMiembroActivo() {
  const { perfil } = useAuthStore.getState()
  if (!perfil?.activo) {
    throw redirect({ to: '/sin-acceso' })
  }
}

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ location }) => {
    const store = useAuthStore.getState()

    // Si ya tenemos sesión cargada en memoria, continuamos
    if (store.session) {
      if (store.session.user && !store.perfil) {
        await store.fetchPerfil(store.session.user.id)
      }
      exigirMiembroActivo()
      return
    }

    // Consultamos la sesión activa en Supabase
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      throw redirect({
        to: '/login',
        search: {
          redirect: location.href,
        },
      })
    }

    store.setSession(session)
    if (session.user && !store.perfil) {
      await store.fetchPerfil(session.user.id)
    }
    exigirMiembroActivo()
  },
  component: AuthenticatedLayout,
})
