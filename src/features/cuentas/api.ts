import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { hoyEnLima } from '@/lib/fechas'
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
  proveedor: { id: number; nombre: string; whatsapp: string | null } | null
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
           proveedores ( id, nombre, whatsapp ),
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
          ? {
              id: c.proveedores.id,
              nombre: c.proveedores.nombre,
              whatsapp: c.proveedores.whatsapp,
            }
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

export type CambioSecreto =
  | { accion: 'mantener' }
  | { accion: 'cambiar'; valor: string }
  | { accion: 'quitar' }

export type EdicionCuenta = {
  id: number
  proveedor_nombre: string
  correo: string | null
  usuario: string | null
  enlace: string | null
  costo: number
  fecha_vencimiento: string | null
  notas: string | null
  activo: boolean
  contrasena: CambioSecreto
  perfiles: {
    id?: number
    nombre: string
    pin: CambioSecreto
    borrar: boolean
  }[]
}

async function aplicarSecreto(
  cambio: CambioSecreto,
  aplicar: (valor: string) => PromiseLike<{ error: unknown }>
) {
  if (cambio.accion === 'mantener') return
  const { error } = await aplicar(
    cambio.accion === 'cambiar' ? cambio.valor : ''
  )
  if (error) throw error
}

/** Busca el proveedor por nombre (sin importar mayúsculas) o lo crea. */
async function idProveedor(nombre: string): Promise<number | null> {
  const limpio = nombre.trim()
  if (!limpio) return null
  const { data, error } = await supabase
    .from('proveedores')
    .select('id, nombre')
  if (error) throw error
  const existente = data?.find(
    (p) => p.nombre.trim().toLowerCase() === limpio.toLowerCase()
  )
  if (existente) return existente.id
  const { data: nuevo, error: errorNuevo } = await supabase
    .from('proveedores')
    .insert({ nombre: limpio })
    .select('id')
    .single()
  if (errorNuevo) throw errorNuevo
  return nuevo.id
}

/**
 * Guarda los cambios de una cuenta: datos, contraseña y perfiles. Los secretos
 * pasan solo por las funciones que los cifran. Un perfil con ventas no se
 * puede borrar: la base lo impide y se avisa.
 */
export function useEditarCuenta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (e: EdicionCuenta) => {
      const proveedor_id = await idProveedor(e.proveedor_nombre)
      const { error } = await supabase
        .from('cuentas')
        .update({
          proveedor_id,
          correo: e.correo,
          usuario: e.usuario,
          enlace: e.enlace,
          costo: e.costo,
          fecha_vencimiento: e.fecha_vencimiento,
          notas: e.notas,
          activo: e.activo,
        })
        .eq('id', e.id)
      if (error) throw error

      await aplicarSecreto(e.contrasena, (valor) =>
        supabase.rpc('cambiar_contrasena_cuenta', {
          p_cuenta_id: e.id,
          p_valor: valor,
        })
      )

      for (const p of e.perfiles.filter((p) => !p.borrar)) {
        let perfilId = p.id
        if (perfilId === undefined) {
          const { data, error: errorPerfil } = await supabase
            .from('cuenta_perfiles')
            .insert({ cuenta_id: e.id, nombre: p.nombre })
            .select('id')
            .single()
          if (errorPerfil) throw errorPerfil
          perfilId = data.id
        } else {
          const { error: errorPerfil } = await supabase
            .from('cuenta_perfiles')
            .update({ nombre: p.nombre })
            .eq('id', perfilId)
          if (errorPerfil) throw errorPerfil
        }
        const id = perfilId
        await aplicarSecreto(p.pin, (valor) =>
          supabase.rpc('cambiar_pin_perfil', {
            p_perfil_id: id,
            p_valor: valor,
          })
        )
      }

      const aBorrar = e.perfiles
        .filter((p) => p.borrar && p.id !== undefined)
        .map((p) => p.id!)
      if (aBorrar.length) {
        const { error: errorBorrar } = await supabase
          .from('cuenta_perfiles')
          .delete()
          .in('id', aBorrar)
        if (errorBorrar) {
          if ((errorBorrar as { code?: string }).code === '23503') {
            throw new Error(
              'Se guardó todo menos el borrado: un perfil tiene ventas y no se puede borrar.'
            )
          }
          throw errorBorrar
        }
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: claves.cuentas })
      void queryClient.invalidateQueries({ queryKey: claves.proveedores })
      void queryClient.invalidateQueries({ queryKey: ['inicio'] })
    },
  })
}

export type OcupacionPerfil = {
  suscripcionId: number
  clienteId: number
  cliente: string
  fechaFin: string
}

/**
 * Quién usa hoy cada perfil: la venta no anulada más larga que sigue vigente
 * o por vencer. Un perfil que no está en el mapa está libre.
 */
export function useOcupacionPerfiles() {
  return useQuery({
    queryKey: ['cuentas', 'ocupacion'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('suscripciones')
        .select('id, cuenta_perfil_id, fecha_fin, clientes ( id, nombre )')
        .eq('anulada', false)
        .gte('fecha_fin', hoyEnLima())
        .not('cuenta_perfil_id', 'is', null)
        .order('fecha_fin', { ascending: false })
        .range(0, 9999)
      if (error) throw error
      const mapa = new Map<number, OcupacionPerfil>()
      for (const s of data ?? []) {
        const perfil = s.cuenta_perfil_id as number
        if (!mapa.has(perfil)) {
          mapa.set(perfil, {
            suscripcionId: s.id,
            clienteId: s.clientes.id,
            cliente: s.clientes.nombre,
            fechaFin: s.fecha_fin,
          })
        }
      }
      return mapa
    },
  })
}

/** Cambia la fecha en que la cuenta vence con el proveedor (y permite deshacer). */
export function useCambiarVencimientoCuenta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, fecha }: { id: number; fecha: string | null }) => {
      const { error } = await supabase
        .from('cuentas')
        .update({ fecha_vencimiento: fecha })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: claves.cuentas })
    },
  })
}

export type UsoCuenta = {
  suscripcionId: number
  clienteId: number
  cliente: string
  telefono: string | null
  perfilId: number | null
  fechaFin: string
}

/**
 * Clientes que hoy usan cada cuenta (ventas no anuladas que no han vencido),
 * uno por cliente y perfil, con su venta que termina más tarde.
 */
export function useUsosDeCuentas() {
  return useQuery({
    queryKey: ['cuentas', 'usos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('suscripciones')
        .select(
          'id, cuenta_id, cuenta_perfil_id, fecha_fin, clientes ( id, nombre, telefono )'
        )
        .eq('anulada', false)
        .gte('fecha_fin', hoyEnLima())
        .not('cuenta_id', 'is', null)
        .order('fecha_fin', { ascending: false })
        .range(0, 9999)
      if (error) throw error
      const porCuenta = new Map<number, UsoCuenta[]>()
      const vistos = new Set<string>()
      for (const s of data ?? []) {
        const cuenta = s.cuenta_id as number
        const clave = `${cuenta}-${s.clientes.id}-${s.cuenta_perfil_id ?? 'x'}`
        if (vistos.has(clave)) continue
        vistos.add(clave)
        const lista = porCuenta.get(cuenta) ?? []
        lista.push({
          suscripcionId: s.id,
          clienteId: s.clientes.id,
          cliente: s.clientes.nombre,
          telefono: s.clientes.telefono,
          perfilId: s.cuenta_perfil_id,
          fechaFin: s.fecha_fin,
        })
        porCuenta.set(cuenta, lista)
      }
      for (const lista of porCuenta.values()) {
        lista.sort((a, b) => a.cliente.localeCompare(b.cliente))
      }
      return porCuenta
    },
  })
}
