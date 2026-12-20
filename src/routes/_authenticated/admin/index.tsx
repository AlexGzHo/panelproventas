import { createFileRoute } from '@tanstack/react-router'
import { AdminNegocios } from '@/features/admin/negocios'

export const Route = createFileRoute('/_authenticated/admin/')({
  component: AdminNegocios,
})
