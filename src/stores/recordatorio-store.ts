import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Cómo se redacta el recordatorio por WhatsApp. Se guarda en este navegador:
 * en otro equipo hay que escribirlo de nuevo.
 */
type RecordatorioStore = {
  plantilla: string
  pago: string
  guardar: (datos: { plantilla: string; pago: string }) => void
}

export const useRecordatorioStore = create<RecordatorioStore>()(
  persist(
    (set) => ({
      plantilla: '',
      pago: '',
      guardar: ({ plantilla, pago }) => set({ plantilla, pago }),
    }),
    { name: 'proventas-recordatorio' }
  )
)
