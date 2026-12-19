import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { camposDePlataforma, type CampoAcceso } from './campos'

export type PerfilCuenta = {
  id: number
  nombre: string
  tienePin: boolean
}

export type Cuenta = {
  id: number
  correo: string | null
  usuario: string | null
  enlace: string | null
  tieneContrasena: boolean
  costo: number
  fechaVencimiento: string | null
  notas: string | null
  activo: boolean
  plataforma: {
    id: number
    nombre: string
    color: string | null
    campos: CampoAcceso[]
  }
  proveedor: { id: number; nombre: string } | null
  perfiles: PerfilCuenta[]
}

export type Plataforma = {
  id: number
  nombre: string
  color: string | null
  campos: CampoAcceso[]
}

const claves = {
  cuentas: ['cuentas'] as const,
  plataformas: ['plataformas', 'activas'] as const,
  proveedores: ['proveedores'] as const,
}

export function useCuentas() {
  return useQuery({
    queryKey: claves.cuentas,
    queryFn: async (): Promise<Cuenta[]> => {
      const { data, error } = await supabase
        .from('cuentas')
        .select(
          `id, correo, usuario, enlace, contrasena_secreto, costo,
           fecha_vencimiento, notas, activo,
           plataformas ( id, nombre, color, campos_acceso ),
           proveedores ( id, nombre ),
           cuenta_perfiles ( id, nombre, pin_secreto )`
        )
        .order('fecha_vencimiento', { ascending: true, nullsFirst: false })
        .order('id', { ascending: false })
        .range(0, 999)

      if (error) throw error

      return (data ?? []).map((c) => ({
        id: c.id,
        correo: c.correo,
        usuario: c.usuario,
        enlace: c.enlace,
        tieneContrasena: c.contrasena_secreto !== null,
        costo: c.costo,
        fechaVencimiento: c.fecha_vencimiento,
        notas: c.notas,
        activo: c.activo,
        plataforma: {
          id: c.plataformas.id,
          nombre: c.plataformas.nombre,
          color: c.plataformas.color,
          campos: camposDePlataforma(c.plataformas.campos_acceso),
        },
        proveedor: c.proveedores
          ? { id: c.proveedores.id, nombre: c.proveedores.nombre }
          : null,
        perfiles: [...c.cuenta_perfiles]
          .sort((a, b) => a.id - b.id)
          .map((p) => ({
            id: p.id,
            nombre: p.nombre,
            tienePin: p.pin_secreto !== null,
          })),
      }))
    },
  })
}

export function usePlataformasActivas() {
  return useQuery({
    queryKey: claves.plataformas,
    queryFn: async (): Promise<Plataforma[]> => {
      const { data, error } = await supabase
        .from('plataformas')
        .select('id, nombre, color, campos_acceso')
        .eq('activo', true)
        .order('nombre')
      if (error) throw error
      return (data ?? []).map((p) => ({
        id: p.id,
        nombre: p.nombre,
        color: p.color,
        campos: camposDePlataforma(p.campos_acceso),
      }))
    },
  })
}

export function useProveedores() {
  return useQuery({
    queryKey: claves.proveedores,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('proveedores')
        .select('id, nombre')
        .eq('activo', true)
        .order('nombre')
      if (error) throw error
      return data ?? []
    },
  })
}

export type NuevaCuentaPayload = {
  plataforma_id: number
  proveedor_nombre?: string
  correo?: string
  usuario?: string
  enlace?: string
  contrasena?: string
  costo?: number
  fecha_vencimiento?: string
  notas?: string
  perfiles?: { nombre: string; pin?: string }[]
}

export function useCrearCuenta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: NuevaCuentaPayload) => {
      const { data, error } = await supabase.rpc('crear_cuenta', {
        p: payload,
      })
      if (error) throw error
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: claves.cuentas })
      void queryClient.invalidateQueries({ queryKey: claves.proveedores })
    },
  })
}

/** Lee contraseña y PIN descifrados. Cada lectura queda registrada. */
export async function verCredenciales(cuentaId: number, perfilId?: number) {
  const { data, error } = await supabase.rpc('ver_credenciales', {
    p_cuenta_id: cuentaId,
    ...(perfilId !== undefined ? { p_perfil_id: perfilId } : {}),
  })
  if (error) throw error
  const fila = data?.[0]
  return { contrasena: fila?.contrasena ?? null, pin: fila?.pin ?? null }
}
