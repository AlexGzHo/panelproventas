import { create } from 'zustand'

/** Datos para abrir el formulario ya llenado, por ejemplo al renovar. */
export type VentaInicial = {
  clienteId?: number
  clienteNombre?: string
  clienteTelefono?: string | null
  productoId?: number
  cuentaId?: number | null
  cuentaPerfilId?: number | null
  fechaInicio?: string
  renovacionDe?: number
}

interface NuevaVentaStore {
  isOpen: boolean
  inicial: VentaInicial | null
  openNuevaVenta: () => void
  abrirRenovacion: (inicial: VentaInicial) => void
  closeNuevaVenta: () => void
  setIsOpen: (isOpen: boolean) => void
}

export const useNuevaVentaStore = create<NuevaVentaStore>((set) => ({
  isOpen: false,
  inicial: null,
  openNuevaVenta: () => set({ isOpen: true, inicial: null }),
  abrirRenovacion: (inicial) => set({ isOpen: true, inicial }),
  closeNuevaVenta: () => set({ isOpen: false, inicial: null }),
  setIsOpen: (isOpen) =>
    set((s) => ({ isOpen, inicial: isOpen ? s.inicial : null })),
}))
