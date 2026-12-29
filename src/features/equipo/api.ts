import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export type RolInvitado = 'socio' | 'vendedor'

export type Persona = {
  id: string
  nombre: string
  correo: string
  rol: 'dueno' | RolInvitado
  activo: boolean
}

export type Invitacion = {
  id: number
  correo: string
  rol: RolInvitado
  vence_en: string
}

/** Solo el dueño recibe datos; para los demás la base devuelve null. */
export function useEquipo() {
  return useQuery({
    queryKey: ['equipo'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('mi_equipo')
      if (error) throw error
      return data as {
        max: number
        personas: Persona[]
        invitaciones: Invitacion[]
      } | null
    },
  })
}

function useInvalidarEquipo() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: ['equipo'] })
    void qc.invalidateQueries({ queryKey: ['vendedores'] })
  }
}

/** Crea la invitación y devuelve el enlace. La base no lo vuelve a mostrar. */
export function useInvitar() {
  return useMutation({
    mutationFn: async (v: { correo: string; rol: RolInvitado }) => {
      const { data, error } = await supabase.rpc('invitar_persona', {
        p_correo: v.correo,
        p_rol: v.rol,
      })
      if (error) throw error
      return `${window.location.origin}/invitacion?t=${data}`
    },
    onSuccess: useInvalidarEquipo(),
  })
}

export function useCancelarInvitacion() {
  return useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.rpc('cancelar_invitacion', { p_id: id })
      if (error) throw error
    },
    onSuccess: useInvalidarEquipo(),
  })
}

export function useCambiarPersona() {
  return useMutation({
    mutationFn: async (v: {
      id: string
      rol?: RolInvitado
      activo?: boolean
    }) => {
      const { error } = await supabase.rpc('cambiar_persona', {
        p_persona: v.id,
        p_rol: v.rol,
        p_activo: v.activo,
      })
      if (error) throw error
    },
    onSuccess: useInvalidarEquipo(),
  })
}
