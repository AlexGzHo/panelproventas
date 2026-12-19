import { createFileRoute } from '@tanstack/react-router'
import { Cuentas } from '@/features/cuentas'

export const Route = createFileRoute('/_authenticated/cuentas/')({
  component: Cuentas,
})
