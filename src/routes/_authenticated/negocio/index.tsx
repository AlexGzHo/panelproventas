import { createFileRoute } from '@tanstack/react-router'
import { AjustesNegocio } from '@/features/negocio'

export const Route = createFileRoute('/_authenticated/negocio/')({
  component: AjustesNegocio,
})
