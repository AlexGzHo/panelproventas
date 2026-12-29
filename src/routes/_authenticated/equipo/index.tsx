import { createFileRoute } from '@tanstack/react-router'
import { Equipo } from '@/features/equipo'

export const Route = createFileRoute('/_authenticated/equipo/')({
  component: Equipo,
})
