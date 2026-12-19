import { createFileRoute } from '@tanstack/react-router'
import { SinAcceso } from '@/features/auth/sin-acceso'

export const Route = createFileRoute('/(auth)/sin-acceso')({
  component: SinAcceso,
})
