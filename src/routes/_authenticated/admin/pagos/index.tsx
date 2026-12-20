import { createFileRoute } from '@tanstack/react-router'
import { AdminPagos } from '@/features/admin/pagos'

export const Route = createFileRoute('/_authenticated/admin/pagos/')({
  component: AdminPagos,
})
