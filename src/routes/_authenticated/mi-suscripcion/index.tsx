import { createFileRoute } from '@tanstack/react-router'
import { MiSuscripcionPagina } from '@/features/suscripcion'

export const Route = createFileRoute('/_authenticated/mi-suscripcion/')({
  component: MiSuscripcionPagina,
})
