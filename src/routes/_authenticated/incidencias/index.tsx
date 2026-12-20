import { createFileRoute } from '@tanstack/react-router'
import { Incidencias } from '@/features/incidencias'

export const Route = createFileRoute('/_authenticated/incidencias/')({
  component: Incidencias,
})
