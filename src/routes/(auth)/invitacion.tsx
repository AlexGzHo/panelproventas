import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { Invitacion } from '@/features/auth/invitacion'

export const Route = createFileRoute('/(auth)/invitacion')({
  validateSearch: z.object({ t: z.string().catch('') }),
  // Con o sin sesión: la pantalla cambia según haya alguien dentro
  beforeLoad: () => useAuthStore.getState().initialize(),
  component: Invitacion,
})
