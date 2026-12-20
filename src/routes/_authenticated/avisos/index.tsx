import { createFileRoute } from '@tanstack/react-router'
import { MisAvisos } from '@/features/avisos'

export const Route = createFileRoute('/_authenticated/avisos/')({
  component: MisAvisos,
})
