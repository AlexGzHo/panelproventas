import { createFileRoute } from '@tanstack/react-router'
import { Papelera } from '@/features/papelera'

export const Route = createFileRoute('/_authenticated/papelera/')({
  component: Papelera,
})
