import { createFileRoute, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { supabase } from '@/lib/supabase'
import { Registro } from '@/features/auth/registro'

export const Route = createFileRoute('/(auth)/registro')({
  component: Registro,
  beforeLoad: async () => {
    if (useAuthStore.getState().session) throw redirect({ to: '/' })
    const {
      data: { session },
    } = await supabase.auth.getSession()
    if (session) throw redirect({ to: '/' })
  },
})
