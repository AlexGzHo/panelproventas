import { createFileRoute } from '@tanstack/react-router'
import { AdminPlataformas } from '@/features/admin/plataformas'

export const Route = createFileRoute('/_authenticated/admin/plataformas/')({
  component: AdminPlataformas,
})
