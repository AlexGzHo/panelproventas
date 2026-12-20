import { createFileRoute } from '@tanstack/react-router'
import { AdminConfiguracion } from '@/features/admin/configuracion'

export const Route = createFileRoute('/_authenticated/admin/configuracion/')({
  component: AdminConfiguracion,
})
